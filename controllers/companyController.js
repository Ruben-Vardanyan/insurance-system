const fs = require('fs/promises');
const path = require('path');

const pool = require('../config/db');
const renderPage = require('../utils/renderPage');
const { policyTypeIcon, companyTileInitial } = require('../utils/icons');
const { formatAmd, formatCoverage, formatDurationRange } = require('../utils/format');
const { basePriceTerm } = require('../shared/pricing');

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
        rating: row.rating,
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

async function companyDetail(req, res, next) {
    const { localize, t, locale } = res.locals;

    try {
        const id = Number.parseInt(req.params.id, 10);
        // '/companies/abc' and '/companies/0' are not errors, they are addresses that
        // don't exist — hand them to the 404 handler rather than querying with NaN.
        if (!Number.isInteger(id) || id <= 0) {
            return next();
        }

        const [companyRows] = await pool.query(
            `SELECT id, name_am, name_en, name_ru, rating, site_url, email, phone, logo_url
             FROM insurance_company
             WHERE id = ?`,
            [id]
        );

        if (companyRows.length === 0) {
            return next();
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

        const company = toCompanyTile(companyRows[0], localize);

        // Both the tag row and the "At a glance" box read the same list; policyRows is
        // already ordered by type, so no extra query is needed for either.
        const coverageTypes = [...new Map(
            policyRows.map((row) => [row.policy_type_id, localize(row, 'type_name')])
        ).values()];

        renderPage(res, next, 'company-detail', {
            title: company.name,
            activeNav: 'Companies',
            company: {
                ...company,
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
        });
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
    serveCompanyLogo,
    toPolicyCard,
    toCompanyTile,
    coverageTagsByCompany,
    LOGO_UPLOAD_ROOT,
    ALLOWED_LOGO_EXTENSIONS,
};
