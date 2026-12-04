const fs = require('fs/promises');
const path = require('path');

const pool = require('../config/db');
const renderPage = require('../utils/renderPage');
const { policyTypeIcon, companyTileInitial } = require('../utils/icons');
const { formatAmd, formatCoverage, formatDurationRange, formatDate, formatRating } = require('../utils/format');
const { avatarUrl } = require('../utils/avatar');
const { basePriceTerm } = require('../shared/pricing');
const {
    canReviewCompany,
    REVIEW_COMMENT_MAX,
    REVIEW_LIST_LIMIT,
} = require('../utils/companyRating');

// storage/uploads/companies/ — outside public/, matches the same "never public/, served
// only via an authorised route" rule claims documents already follow (CLAUDE.md), even
// though a company logo is itself public content: the file is one of <id>.<ext>, never
// a client-supplied name. Shared with controllers/adminController.js, which writes here;
// this file only ever reads.
const LOGO_UPLOAD_ROOT = path.join(__dirname, '..', 'storage', 'uploads', 'companies');

// A subset of what utils/fileSignature.js's detectFileType() can recognize — a logo
// upload only ever accepts an image, never a PDF/Word/audio/video even though the
// detector can tell those apart too. Shared with adminController.js (which validates an
// upload against it) and serveCompanyLogo below (which probes these as candidate
// extensions) — one list, so the two can't drift apart.
const ALLOWED_LOGO_EXTENSIONS = ['jpg', 'png', 'gif', 'webp', 'bmp'];

// ---------------------------------------------------------------------------
// Shared view-model builders
// ---------------------------------------------------------------------------

// Every string a template prints is built here, so the EJS stays free of
// arithmetic and locale handling. `localize` and `t` come from res.locals
// (middleware/i18n.js) and are passed in rather than re-resolved.
function toPolicyCard(row, { localize, t, locale, company }) {
    const card = {
        id: row.id,
        policyTypeId: row.policy_type_id,
        title: localize(row, 'title'),
        typeIcon: policyTypeIcon(row.policy_type_id),
        typeName: localize(row, 'type_name'),
        maxCoverage: formatCoverage(row.max_coverage_amount, locale, t),
        durationRange: formatDurationRange(row.min_duration_days, row.max_duration_days, locale, t),
        // base_price is monthly for every type except Travel, where it's the price of the
        // minimum trip (shared/pricing.js) — same distinction the policy-detail page's
        // basePriceLabel already makes, so a card never implies "X ֏" is the whole cost
        // when it's really billed every month. See docs/BUILD_PLAN.md's Task 6 amendment.
        priceFrom: basePriceTerm(row.policy_type_id).unit === 'days'
            ? t('policy.priceFrom', { amount: formatAmd(row.base_price, locale) })
            : t('policy.priceFromMonthly', { amount: formatAmd(row.base_price, locale) }),
    };

    // Optional so a caller can drop the company line, though every page currently
    // shows it — the cards read identically on company detail, home and browse.
    if (company) {
        card.companyId = company.id;
        card.companyName = company.name;
        card.companyRating = company.rating;
        card.companyLogoUrl = company.logoUrl;
        card.companyInitial = company.initial;
    }

    return card;
}

function toCompanyTile(row, localize) {
    const name = localize(row, 'name');
    return {
        id: row.id,
        name,
        // Every "★ x.x" on the site is built from this tile (company cards, policy cards,
        // checkout, my-policies, claims, admin) — so this one call is where a company with
        // no reviews yet (rating NULL, Task 15) becomes "—" everywhere at once.
        rating: formatRating(row.rating),
        // logo_url is NULL for every seeded company; the initial tile is the real
        // rendering path today, not a rare fallback (decision D1).
        logoUrl: row.logo_url,
        initial: companyTileInitial(name),
    };
}

// Coverage-type tags for a set of companies, keyed by company_id. Fetched as whole
// policy_type rows rather than a GROUP_CONCAT string, because localize() needs the
// per-locale columns. Shared with the home page, which renders the same card.
async function coverageTagsByCompany(companyIds, localize) {
    if (companyIds.length === 0) {
        return new Map();
    }

    const [typeRows] = await pool.query(
        `SELECT DISTINCT p.company_id, pt.id, pt.name_am, pt.name_en, pt.name_ru
         FROM policy p
         JOIN policy_type pt ON pt.id = p.policy_type_id
         WHERE p.is_active = TRUE AND p.company_id IN (?)
         ORDER BY pt.id`,
        [companyIds]
    );

    return typeRows.reduce((map, row) => {
        const tags = map.get(row.company_id) || [];
        tags.push(localize(row, 'name'));
        return map.set(row.company_id, tags);
    }, new Map());
}

// ---------------------------------------------------------------------------
// GET /companies
// ---------------------------------------------------------------------------

async function listCompanies(req, res, next) {
    // no `locale` here: this handler formats no amounts, it only localizes names
    const { localize, t } = res.locals;

    try {
        const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
        // A non-numeric ?type= is treated as "no filter" rather than an error — a junk
        // query string should show the full list, not a 500.
        const typeId = Number.parseInt(req.query.type, 10);
        const activeTypeId = Number.isInteger(typeId) && typeId > 0 ? typeId : null;

        // Optional filters: only fixed SQL fragments are concatenated. Every value
        // still travels as a `?` parameter — no user input ever reaches the string.
        const conditions = [];
        const params = [];

        if (search) {
            // Matches all three name columns, not just the active locale's: someone
            // typing "Ararat" should find the company whatever language the page is in.
            conditions.push('(c.name_am LIKE ? OR c.name_en LIKE ? OR c.name_ru LIKE ?)');
            params.push(`%${search}%`, `%${search}%`, `%${search}%`);
        }

        if (activeTypeId) {
            conditions.push(`EXISTS (
                SELECT 1 FROM policy p2
                WHERE p2.company_id = c.id AND p2.policy_type_id = ? AND p2.is_active = TRUE
            )`);
            params.push(activeTypeId);
        }

        const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

        // LEFT JOIN, so a company with no active policies still appears (with a count of
        // zero) instead of silently vanishing from the directory.
        //
        // The count is of this company's OWN policy rows — a catalog stat. It is NOT a
        // count of purchased_policy rows; those are two different numbers.
        const [companyRows] = await pool.query(
            `SELECT c.id, c.name_am, c.name_en, c.name_ru, c.rating, c.logo_url,
                    COUNT(p.id) AS active_policy_count
             FROM insurance_company c
             LEFT JOIN policy p ON p.company_id = c.id AND p.is_active = TRUE
             ${where}
             GROUP BY c.id, c.name_am, c.name_en, c.name_ru, c.rating, c.logo_url
             ORDER BY c.rating DESC, c.name_am`,
            params
        );

        const typesByCompany = await coverageTagsByCompany(
            companyRows.map((row) => row.id),
            localize
        );

        // Drives the filter chip row.
        const [policyTypes] = await pool.query(
            'SELECT id, name_am, name_en, name_ru FROM policy_type ORDER BY id'
        );

        renderPage(res, next, 'company-list', {
            title: t('companies.title'),
            activeNav: 'Companies',
            search,
            activeTypeId,
            policyTypes: policyTypes.map((row) => ({
                id: row.id,
                name: localize(row, 'name'),
                icon: policyTypeIcon(row.id),
            })),
            companies: companyRows.map((row) => ({
                ...toCompanyTile(row, localize),
                activePolicyCount: row.active_policy_count,
                tags: typesByCompany.get(row.id) || [],
            })),
        });
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// GET /companies/:id
// ---------------------------------------------------------------------------

// "Արամ Պ." — a reviewer's first name and last initial. Enough to read as a real person,
// without publishing a customer's full name to every visitor.
function reviewAuthorName(row) {
    const initial = row.last_name ? `${row.last_name.charAt(0)}.` : '';
    return `${row.first_name} ${initial}`.trim();
}

// Everything the company page renders, as one view model. Split out of companyDetail so
// reviewController.js's saveReview can re-render the SAME page with field errors (and the
// customer's submitted stars/comment kept) instead of a bare 400 — same idea as the admin
// company form re-rendering on a failed save. Returns null when the company doesn't exist.
//
// reviewForm overrides what the form is prefilled with (the rejected submission);
// reviewErrors is { stars?, comment? }.
async function loadCompanyDetail(req, res, id, { reviewForm = null, reviewErrors = {} } = {}) {
    const { localize, t, locale } = res.locals;

    const [companyRows] = await pool.query(
        `SELECT id, name_am, name_en, name_ru, rating, rating_count, site_url, email, phone, logo_url
         FROM insurance_company
         WHERE id = ?`,
        [id]
    );

    if (companyRows.length === 0) {
        return null;
    }

    const [policyRows] = await pool.query(
        `SELECT p.id, p.policy_type_id, p.title_am, p.title_en, p.title_ru,
                p.max_coverage_amount, p.min_duration_days, p.max_duration_days, p.base_price,
                pt.name_am AS type_name_am, pt.name_en AS type_name_en, pt.name_ru AS type_name_ru
         FROM policy p
         JOIN policy_type pt ON pt.id = p.policy_type_id
         WHERE p.company_id = ? AND p.is_active = TRUE
         ORDER BY pt.id, p.title_am`,
        [id]
    );

    const viewer = req.session.user || null;
    // The viewer's own review is shown in their own card (with Edit / Delete), never in
    // the list below it. 0 matches no user, so a guest excludes nobody.
    const viewerId = viewer ? viewer.id : 0;

    // The list shows WRITTEN reviews only: a stars-only card (name, date, ★★★★★) tells a
    // visitor nothing the average doesn't. Stars-only reviews still count in the rating.
    // Visible reviews only — a hidden one is out of the average, so it's out of the list
    // too. Newest first; an edit keeps its place by created_at. comment is never ''
    // (reviewController.js stores an empty one as NULL).
    const [reviewRows] = await pool.query(
        `SELECT r.id, r.user_id, r.stars, r.comment, r.created_at, u.first_name, u.last_name,
                UNIX_TIMESTAMP(u.avatar_uploaded_at) AS avatar_version
         FROM company_review r
         JOIN \`user\` u ON u.id = r.user_id
         WHERE r.company_id = ? AND r.is_hidden = FALSE AND r.comment IS NOT NULL
           AND r.user_id <> ?
         ORDER BY r.created_at DESC, r.id DESC
         LIMIT ?`,
        [id, viewerId, REVIEW_LIST_LIMIT]
    );
    // Visible reviews per star value, for the Google-Play-style summary (one bar per star,
    // 5 -> 1). Company-wide — stars-only reviews and the viewer's own included — so the
    // bars add up to rating_count, the "Reviews: N" in the hero.
    const [starRows] = await pool.query(
        `SELECT stars, COUNT(*) AS total
         FROM company_review
         WHERE company_id = ? AND is_hidden = FALSE
         GROUP BY stars`,
        [id]
    );
    const perStar = new Map(starRows.map((row) => [row.stars, Number(row.total)]));
    const reviewTotal = starRows.reduce((sum, row) => sum + Number(row.total), 0);

    // Which form card the viewer gets. A guest is asked to log in; an admin moderates from
    // the admin panel instead of reviewing; a customer only gets the form if they've bought
    // from this company — the same check reviewController.js repeats inside its transaction.
    let reviewState = 'guest';
    let myReview = null;
    if (viewer && viewer.role === 'admin') {
        reviewState = 'admin';
    } else if (viewer) {
        // The customer's own review, hidden or not: they should still see what they wrote
        // and that a moderator hid it, rather than it silently vanishing.
        const [mine] = await pool.query(
            `SELECT stars, comment, is_hidden, created_at
             FROM company_review
             WHERE company_id = ? AND user_id = ?`,
            [id, viewer.id]
        );
        if (mine.length > 0) {
            myReview = {
                stars: mine[0].stars,
                comment: mine[0].comment || '',
                date: formatDate(mine[0].created_at, locale),
                isHidden: Boolean(mine[0].is_hidden),
            };
        }
        // An existing review proves they were eligible when they wrote it, and eligibility
        // never goes away (any purchase status counts) — so skip the second query.
        reviewState = myReview || await canReviewCompany(pool, viewer.id, id)
            ? 'eligible'
            : 'notEligible';
    }

    const company = toCompanyTile(companyRows[0], localize);

    // Both the tag row and the "At a glance" box read the same list; policyRows is
    // already ordered by type, so no extra query is needed for either.
    const coverageTypes = [...new Map(
        policyRows.map((row) => [row.policy_type_id, localize(row, 'type_name')])
    ).values()];

    return {
        title: company.name,
        activeNav: 'Companies',
        company: {
            ...company,
            reviewCount: companyRows[0].rating_count,
            siteUrl: companyRows[0].site_url,
            // the wireframe shows the bare host, not the full URL
            siteLabel: companyRows[0].site_url
                ? companyRows[0].site_url.replace(/^https?:\/\//, '').replace(/\/$/, '')
                : null,
            email: companyRows[0].email,
            phone: companyRows[0].phone,
            // tel: links must not contain spaces
            phoneHref: companyRows[0].phone
                ? companyRows[0].phone.replace(/[^+0-9]/g, '')
                : null,
            activePolicyCount: policyRows.length,
            coverageTypes,
        },
        // Same company on every card here, but the cards still carry the logo and
        // company · rating line so they read identically to home and browse.
        policies: policyRows.map((row) => toPolicyCard(row, { localize, t, locale, company })),
        // null with no visible reviews — the page shows "No reviews yet." instead.
        ratingSummary: reviewTotal === 0 ? null : {
            // The big number is the rating itself (average stars, 0–5), same as the hero
            // badge and every card; the stars under it are filled to that exact fraction —
            // 4.3 -> 86% of five stars.
            rating: company.rating,
            starsOutOf5: Number(companyRows[0].rating),
            starsFillPercent: Math.round((Number(companyRows[0].rating) / 5) * 1000) / 10,
            total: reviewTotal,
            bars: [5, 4, 3, 2, 1].map((stars) => {
                const count = perStar.get(stars) || 0;
                return { stars, count, percent: Math.round((count / reviewTotal) * 1000) / 10 };
            }),
        },
        reviews: reviewRows.map((row) => ({
            id: row.id,
            author: reviewAuthorName(row),
            initial: (row.first_name || '?').charAt(0).toUpperCase(),
            // The reviewer's profile picture (Task 16) in place of the initial, if they have one.
            avatarUrl: avatarUrl(row.user_id, row.avatar_version),
            stars: row.stars,
            date: formatDate(row.created_at, locale),
            comment: row.comment,
        })),
        reviewState,
        myReview,
        // An existing review is shown read-only with an Edit button; the form starts open
        // only when there's nothing to show yet, or a submit came back with errors.
        reviewFormOpen: !myReview || Object.keys(reviewErrors).length > 0,
        reviewForm: reviewForm || {
            stars: myReview ? myReview.stars : null,
            comment: myReview ? myReview.comment : '',
        },
        reviewErrors,
        reviewCommentMax: REVIEW_COMMENT_MAX,
    };
}

async function companyDetail(req, res, next) {
    try {
        const id = Number.parseInt(req.params.id, 10);
        // '/companies/abc' and '/companies/0' are not errors, they are addresses that
        // don't exist — hand them to the 404 handler rather than querying with NaN.
        if (!Number.isInteger(id) || id <= 0) {
            return next();
        }

        const view = await loadCompanyDetail(req, res, id);
        if (!view) {
            return next();
        }

        renderPage(res, next, 'company-detail', view);
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// GET /companies/:id/logo — public, no auth: a logo is marketing content shown to every
// visitor on /companies and /companies/:id, not personal data. Still never served
// straight out of public/ (CLAUDE.md) — this route is the one authorised way to reach
// it, so the file's real on-disk name (and the directory it lives in) stays app-controlled.
// ---------------------------------------------------------------------------

async function serveCompanyLogo(req, res, next) {
    try {
        const id = Number.parseInt(req.params.id, 10);
        if (!Number.isInteger(id) || id <= 0) {
            return next();
        }

        const [rows] = await pool.query('SELECT logo_url FROM insurance_company WHERE id = ?', [id]);
        if (rows.length === 0 || !rows[0].logo_url) {
            return next();
        }

        // The filename is always exactly "<id>.<ext>" (adminController.js's updateCompany
        // writes it and removes any other extension for the same id) — so rather than
        // fs.readdir()'ing the WHOLE companies upload directory on every request (cost
        // grows with the total number of companies' logos, not just this one), probe the
        // handful of possible extensions directly. At most 5 fast stat calls, O(1)
        // regardless of how many companies exist.
        let filePath = null;
        for (const ext of ALLOWED_LOGO_EXTENSIONS) {
            const candidate = path.join(LOGO_UPLOAD_ROOT, `${id}.${ext}`);
            try {
                await fs.access(candidate);
                filePath = candidate;
                break;
            } catch {
                // not this extension — try the next
            }
        }
        if (!filePath) {
            return next();
        }

        // A replaced logo keeps the same URL (logo_url never changes once set), so a
        // browser must revalidate rather than keep serving a stale cached image.
        res.set('Cache-Control', 'no-cache');
        res.sendFile(filePath);
    } catch (err) {
        next(err);
    }
}

module.exports = {
    listCompanies,
    companyDetail,
    loadCompanyDetail,
    serveCompanyLogo,
    toPolicyCard,
    toCompanyTile,
    coverageTagsByCompany,
    LOGO_UPLOAD_ROOT,
    ALLOWED_LOGO_EXTENSIONS,
};
