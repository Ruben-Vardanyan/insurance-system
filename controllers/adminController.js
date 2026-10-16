const fs = require('fs/promises');
const path = require('path');

const pool = require('../config/db');
const renderPage = require('../utils/renderPage');
const { formatAmd, formatDate, formatRating } = require('../utils/format');
const { companyTileInitial } = require('../utils/icons');
const { detectFileType } = require('../utils/fileSignature');
const { starsText } = require('../utils/companyRating');
const { avatarUrl } = require('../utils/avatar');
const { toCompanyTile, LOGO_UPLOAD_ROOT, ALLOWED_LOGO_EXTENSIONS } = require('./companyController');

const USER_ROLE_NAMES = ['customer', 'admin'];

// ---------------------------------------------------------------------------
// GET /admin
// ---------------------------------------------------------------------------

async function adminDashboard(req, res, next) {
    const { t, locale } = res.locals;

    try {
        const [[userRows], [policyRows], [claimRows], [revenueRows]] = await Promise.all([
            pool.query('SELECT COUNT(*) AS total FROM `user`'),
            pool.query(
                `SELECT COUNT(*) AS total
                 FROM purchased_policy pp
                 JOIN status s ON s.id = pp.status_id
                 WHERE s.name = 'active'`
            ),
            pool.query(
                `SELECT COUNT(*) AS total
                 FROM claim c
                 JOIN status s ON s.id = c.status_id
                 WHERE s.name IN ('submitted', 'reviewing') AND c.is_deleted = FALSE`
            ),
            pool.query(
                `SELECT COALESCE(SUM(pay.amount), 0) AS total
                 FROM payment pay
                 JOIN status s ON s.id = pay.status_id
                 WHERE s.name = 'completed'`
            ),
        ]);

        renderPage(res, next, 'admin-dashboard', {
            title: t('admin.dashboard.title'),
            activeNav: 'Admin',
            stats: {
                userCount: userRows[0].total,
                activePolicyCount: policyRows[0].total,
                pendingClaimCount: claimRows[0].total,
                revenueLabel: formatAmd(revenueRows[0].total, locale),
            },
        });
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// GET /admin/users
// ---------------------------------------------------------------------------

// Shared by the ordinary GET listing and by updateUserAccount's re-render on a rejected
// POST, so the two can't drift into two different query builders for the same table.
async function fetchUsersListView({ search, roleFilter, currentUserId }) {
    const conditions = [];
    const params = [];
    if (roleFilter) {
        conditions.push('role = ?');
        params.push(roleFilter);
    }
    if (search) {
        conditions.push('(first_name LIKE ? OR last_name LIKE ? OR email LIKE ?)');
        const like = `%${search}%`;
        params.push(like, like, like);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows] = await pool.query(
        `SELECT id, first_name, last_name, email, role, is_active,
                UNIX_TIMESTAMP(avatar_uploaded_at) AS avatar_version
         FROM \`user\`
         ${where}
         ORDER BY first_name, last_name`,
        params
    );

    return rows.map((row) => ({
        id: row.id,
        name: `${row.first_name} ${row.last_name}`,
        // Profile picture (Task 16), else the first-name initial.
        avatarUrl: avatarUrl(row.id, row.avatar_version),
        initial: (row.first_name || row.email).charAt(0).toUpperCase(),
        email: row.email,
        role: row.role,
        isActive: !!row.is_active,
        // The logged-in admin's own row: its controls render disabled, and the
        // server rejects a write to this id too (see updateUserAccount) — an
        // admin editing their own row could otherwise lock themselves out of the
        // only admin session.
        isSelf: row.id === currentUserId,
    }));
}

async function adminUsersList(req, res, next) {
    const { t } = res.locals;

    try {
        const roleFilter = USER_ROLE_NAMES.includes(req.query.role) ? req.query.role : null;
        const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
        const users = await fetchUsersListView({ search, roleFilter, currentUserId: req.session.user.id });

        renderPage(res, next, 'admin-users', {
            title: t('admin.users.title'),
            activeNav: 'Admin',
            search,
            roleFilter,
            roleOptions: USER_ROLE_NAMES.map((name) => ({ name, label: t(`admin.users.role.${name}`) })),
            // Every row's inline form redirects back here on save, filter (if any) included
            // — same returnTo pattern the notification "mark read" form already uses.
            returnTo: res.locals.originalUrl,
            users,
        });
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// POST /admin/users/:id — single-table UPDATE, no transaction needed (same precedent as
// claimController.js's deleteClaim: one atomic statement doesn't need BEGIN/COMMIT).
// ---------------------------------------------------------------------------

async function updateUserAccount(req, res, next) {
    const { t } = res.locals;

    try {
        const id = Number.parseInt(req.params.id, 10);
        if (!Number.isInteger(id) || id <= 0) {
            return next();
        }

        const returnTo = req.body.returnTo;
        const safeReturnTo = returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo : '/admin/users';

        // Blocked server-side as well as in the view (disabled controls) — never trust
        // that the client actually kept them disabled. role/isActive only ever arrive as
        // one of a fixed <select>'s values in the real UI, so these three only fire on a
        // tampered request — still worth a real page instead of a raw crash, not a fix a
        // customer will ever hit.
        let error = null;
        if (id === req.session.user.id) {
            error = t('validation.adminCannotEditSelf');
        } else if (!USER_ROLE_NAMES.includes(req.body.role)) {
            error = t('validation.adminUnknownRole');
        } else if (req.body.isActive !== 'true' && req.body.isActive !== 'false') {
            error = t('validation.adminUnknownStatus');
        }

        if (error) {
            // Re-render the same filtered list the request came from (parsed back out of
            // returnTo) with a translated, inline error — same recovery every other form
            // in the app gives, instead of falling through to the generic error page.
            const requestedUrl = new URL(safeReturnTo, 'http://internal');
            const roleFilter = USER_ROLE_NAMES.includes(requestedUrl.searchParams.get('role'))
                ? requestedUrl.searchParams.get('role')
                : null;
            // .trim() matches adminUsersList's own req.query.q.trim() — without it, a
            // returnTo carrying a stray leading/trailing space (e.g. a hand-edited link)
            // would filter differently here than the ordinary GET for the same URL does.
            const search = (requestedUrl.searchParams.get('q') || '').trim();
            const users = await fetchUsersListView({ search, roleFilter, currentUserId: req.session.user.id });

            res.status(id === req.session.user.id ? 403 : 400);
            return renderPage(res, next, 'admin-users', {
                title: t('admin.users.title'),
                activeNav: 'Admin',
                search,
                roleFilter,
                roleOptions: USER_ROLE_NAMES.map((name) => ({ name, label: t(`admin.users.role.${name}`) })),
                returnTo: safeReturnTo,
                users,
                error,
            });
        }

        const isActive = req.body.isActive === 'true';
        const [result] = await pool.query(
            'UPDATE `user` SET role = ?, is_active = ? WHERE id = ?',
            [req.body.role, isActive, id]
        );
        if (result.affectedRows === 0) {
            return next();
        }

        res.redirect(safeReturnTo);
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// GET /admin/companies
// ---------------------------------------------------------------------------

async function adminCompaniesList(req, res, next) {
    const { localize, t } = res.locals;

    try {
        const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';

        // Same three-locale-column match listCompanies (the public /companies page)
        // already uses, so a search finds a company by whichever language its name was
        // typed in, not just the viewer's own current locale.
        const params = [];
        let where = '';
        if (search) {
            where = 'WHERE (name_am LIKE ? OR name_en LIKE ? OR name_ru LIKE ?)';
            const like = `%${search}%`;
            params.push(like, like, like);
        }

        const [rows] = await pool.query(
            `SELECT id, name_am, name_en, name_ru, rating, rating_count, site_url, email, phone, logo_url
             FROM insurance_company
             ${where}
             ORDER BY name_am`,
            params
        );

        renderPage(res, next, 'admin-companies', {
            title: t('admin.companies.title'),
            activeNav: 'Admin',
            search,
            companies: rows.map((row) => ({
                ...toCompanyTile(row, localize),
                reviewCount: row.rating_count,
            })),
        });
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// GET /admin/companies/:id/edit
// ---------------------------------------------------------------------------

function toEditFormCompany(id, values, hasLogo) {
    return {
        id,
        nameAm: values.nameAm,
        nameEn: values.nameEn || '',
        nameRu: values.nameRu || '',
        siteUrl: values.siteUrl || '',
        email: values.email || '',
        phone: values.phone || '',
        hasLogo,
        initial: companyTileInitial(values.nameAm),
    };
}

// The edit page's read-only rating and its review moderation list (Task 15). The rating is
// no longer a form field: it's computed from these reviews (utils/companyRating.js), so the
// admin sees where it comes from and can hide a review, but can't type a number over it.
// Every review is listed, hidden ones included — they're what an admin may want to unhide.
// Needed by both the GET and updateCompany's error re-render, hence its own function.
async function loadCompanyRatingPanel(id, locale) {
    const [[company]] = await pool.query(
        'SELECT rating, rating_count FROM insurance_company WHERE id = ?',
        [id]
    );
    const [reviewRows] = await pool.query(
        `SELECT r.id, r.stars, r.comment, r.is_hidden, r.created_at,
                u.first_name, u.last_name, u.email
         FROM company_review r
         JOIN \`user\` u ON u.id = r.user_id
         WHERE r.company_id = ?
         ORDER BY r.created_at DESC, r.id DESC`,
        [id]
    );

    return {
        rating: formatRating(company.rating),
        reviewCount: company.rating_count,
        reviews: reviewRows.map((row) => ({
            id: row.id,
            author: `${row.first_name} ${row.last_name}`,
            email: row.email,
            starsText: starsText(row.stars),
            comment: row.comment,
            date: formatDate(row.created_at, locale),
            isHidden: Boolean(row.is_hidden),
        })),
    };
}

async function adminCompanyEditForm(req, res, next) {
    const { t, locale } = res.locals;

    try {
        const id = Number.parseInt(req.params.id, 10);
        if (!Number.isInteger(id) || id <= 0) {
            return next();
        }

        const [rows] = await pool.query(
            `SELECT id, name_am, name_en, name_ru, site_url, email, phone, logo_url
             FROM insurance_company
             WHERE id = ?`,
            [id]
        );
        if (rows.length === 0) {
            return next();
        }
        const row = rows[0];

        renderPage(res, next, 'admin-company-edit', {
            title: t('admin.companies.editTitle'),
            activeNav: 'Admin',
            errors: {},
            company: toEditFormCompany(
                id,
                {
                    nameAm: row.name_am,
                    nameEn: row.name_en,
                    nameRu: row.name_ru,
                    siteUrl: row.site_url,
                    email: row.email,
                    phone: row.phone,
                },
                !!row.logo_url
            ),
            ratingPanel: await loadCompanyRatingPanel(id, locale),
        });
    } catch (err) {
        next(err);
    }
}

// Hand-validated (not express-validator), same style claimController.js's
// validateClaimFields uses — this form mixes ordinary fields with a file, which
// express-validator's declarative chain doesn't cover any more cleanly here.
function validateCompanyBody(body, t) {
    const errors = {};
    const nameAm = (body.nameAm || '').trim();
    const nameEn = (body.nameEn || '').trim();
    const nameRu = (body.nameRu || '').trim();
    const siteUrl = (body.siteUrl || '').trim();
    const email = (body.email || '').trim();
    const phone = (body.phone || '').trim();

    if (!nameAm) {
        errors.nameAm = t('admin.companies.errors.nameRequired');
    } else if (nameAm.length > 150) {
        errors.nameAm = t('admin.companies.errors.tooLong');
    }
    if (nameEn.length > 150) errors.nameEn = t('admin.companies.errors.tooLong');
    if (nameRu.length > 150) errors.nameRu = t('admin.companies.errors.tooLong');

    // No rating here (Task 15): insurance_company.rating is computed from customer reviews
    // (utils/companyRating.js), so this form neither shows it as an input nor accepts one —
    // a `rating` field in a forged POST body is simply ignored.

    if (siteUrl) {
        if (siteUrl.length > 255) {
            errors.siteUrl = t('admin.companies.errors.tooLong');
        } else if (!/^https?:\/\/.+/i.test(siteUrl)) {
            errors.siteUrl = t('admin.companies.errors.invalidUrl');
        }
    }

    if (email) {
        if (email.length > 150) {
            errors.email = t('admin.companies.errors.tooLong');
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            errors.email = t('admin.companies.errors.invalidEmail');
        }
    }

    if (phone.length > 30) errors.phone = t('admin.companies.errors.tooLong');

    return {
        errors,
        values: {
            nameAm,
            nameEn: nameEn || null,
            nameRu: nameRu || null,
            siteUrl: siteUrl || null,
            email: email || null,
            phone: phone || null,
        },
    };
}

// ---------------------------------------------------------------------------
// POST /admin/companies/:id — single-table UPDATE, no DB transaction needed (same
// precedent as updateUserAccount above). The logo file write can't be part of a MySQL
// transaction regardless (the filesystem has no COMMIT/ROLLBACK) — written first, the row
// updated after, and cleaned up by hand on either side's failure, same asymmetric pattern
// claimController.js's submitClaim/updateClaim use for claim documents.
// ---------------------------------------------------------------------------

async function updateCompany(req, res, next) {
    const { t, locale } = res.locals;

    try {
        const id = Number.parseInt(req.params.id, 10);
        if (!Number.isInteger(id) || id <= 0) {
            return next();
        }

        const [existingRows] = await pool.query(
            'SELECT id, name_am, logo_url FROM insurance_company WHERE id = ?',
            [id]
        );
        if (existingRows.length === 0) {
            return next();
        }

        const { errors, values } = validateCompanyBody(req.body, t);
        if (Object.keys(errors).length > 0) {
            res.status(400);
            return renderPage(res, next, 'admin-company-edit', {
                title: t('admin.companies.editTitle'),
                activeNav: 'Admin',
                errors,
                company: toEditFormCompany(id, values, !!existingRows[0].logo_url),
                ratingPanel: await loadCompanyRatingPanel(id, locale),
            });
        }

        // Files arrive as a buffer (middleware/uploadLogo.js's memoryStorage) — nothing on
        // disk yet. detectFileType() is the AUTHORITATIVE check: multer's fileFilter only
        // saw the client's claimed mimetype, which is spoofable exactly like an extension.
        let newLogoPath = null;
        let logoUrl = existingRows[0].logo_url;
        // A picked file always wins over the checkbox (the client-side script already
        // unchecks it the moment a file is picked — see public/js/pages/
        // admin-company-edit.js — but the server can't trust that happened).
        const removeLogo = !req.file && req.body.removeLogo === 'true';
        if (req.file) {
            const ext = detectFileType(req.file.buffer);
            if (!ALLOWED_LOGO_EXTENSIONS.includes(ext)) {
                const err = new Error('That file is not a valid image (jpg, png, gif, webp, or bmp).');
                err.status = 400;
                throw err;
            }
            await fs.mkdir(LOGO_UPLOAD_ROOT, { recursive: true });
            // Deterministic "<id>.<ext>" name, never the client's own filename — the
            // reachable URL (below) stays the same across re-uploads, so nothing else in
            // the app has to learn a new value when a logo changes.
            newLogoPath = path.join(LOGO_UPLOAD_ROOT, `${id}.${ext}`);
            await fs.writeFile(newLogoPath, req.file.buffer);
            logoUrl = `/companies/${id}/logo`;
        } else if (removeLogo) {
            logoUrl = null;
        }

        try {
            await pool.query(
                `UPDATE insurance_company
                 SET name_am = ?, name_en = ?, name_ru = ?,
                     site_url = ?, email = ?, phone = ?, logo_url = ?
                 WHERE id = ?`,
                [values.nameAm, values.nameEn, values.nameRu,
                    values.siteUrl, values.email, values.phone, logoUrl, id]
            );
        } catch (err) {
            // The row write failed after a new logo file was already on disk — remove it
            // rather than leaving an orphan nothing in the database points at.
            if (newLogoPath) {
                await fs.rm(newLogoPath, { force: true });
            }
            throw err;
        }

        // Old file cleanup happens AFTER the row commits, best-effort — same asymmetry
        // claimController.js's updateClaim uses for removed documents: the database is the
        // source of truth, so an interruption here can only orphan a file, never leave a
        // row pointing at one that's gone. Runs on a replace (remove the old extension,
        // e.g. swapping a .png for a .jpg) AND on an outright removal (remove every
        // "<id>.*" file, since newLogoPath is null there so nothing is excluded).
        if (newLogoPath || removeLogo) {
            const entries = await fs.readdir(LOGO_UPLOAD_ROOT).catch(() => []);
            await Promise.all(
                entries
                    .filter((name) => name.startsWith(`${id}.`) && path.join(LOGO_UPLOAD_ROOT, name) !== newLogoPath)
                    .map((name) => fs.rm(path.join(LOGO_UPLOAD_ROOT, name), { force: true }))
            );
        }

        res.redirect('/admin/companies');
    } catch (err) {
        next(err);
    }
}

module.exports = {
    adminDashboard,
    adminUsersList,
    updateUserAccount,
    adminCompaniesList,
    adminCompanyEditForm,
    updateCompany,
};
