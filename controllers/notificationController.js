// The full notification history: GET /notifications (paginated), POST
// /notifications/:id/read, and the JSON poll endpoint the nav bell badge reads from.
// Ownership is enforced in every query's WHERE (user_id = ?), same rule as every other
// controller in this app — never a fetch-then-filter.
const pool = require('../config/db');
const renderPage = require('../utils/renderPage');
const { formatDate } = require('../utils/format');
const { translate } = require('../middleware/i18n');
const { resolveNotificationText, countUnread, RESOLVABLE_NOTIFICATION_SQL } = require('../utils/notifications');

const PAGE_SIZE = 10;

// ---------------------------------------------------------------------------
// GET /notifications
// ---------------------------------------------------------------------------

async function listNotifications(req, res, next) {
    const { t, locale } = res.locals;
    const userId = req.session.user.id;
    // res.locals.t is bound to the current locale, (key, params) only — resolveNotificationText
    // needs the raw translate(locale, key, params) so it can pick the locale itself per row.

    try {
        // Excludes notifications whose referenced purchase no longer exists — see
        // utils/notifications.js's own comment on RESOLVABLE_NOTIFICATION_SQL. Filtering in
        // SQL (not after the fact) keeps totalCount/totalPages/LIMIT-OFFSET all agreeing
        // with what actually renders, which a post-hoc .filter(Boolean) on a fixed-size
        // page could not guarantee.
        const [countRows] = await pool.query(
            `SELECT COUNT(*) AS total FROM notification WHERE user_id = ? AND ${RESOLVABLE_NOTIFICATION_SQL}`,
            [userId]
        );
        const totalCount = countRows[0].total;
        const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

        const requestedPage = Number.parseInt(req.query.page, 10);
        const page = Number.isInteger(requestedPage) && requestedPage > 0
            ? Math.min(requestedPage, totalPages)
            : 1;
        const offset = (page - 1) * PAGE_SIZE;

        const [rows] = await pool.query(
            `SELECT id, template_key, params, is_read, created_at
             FROM notification
             WHERE user_id = ? AND ${RESOLVABLE_NOTIFICATION_SQL}
             ORDER BY created_at DESC, id DESC
             LIMIT ? OFFSET ?`,
            [userId, PAGE_SIZE, offset]
        );

        const notifications = await Promise.all(
            rows.map(async (row) => ({
                id: row.id,
                message: await resolveNotificationText(pool, translate, row, locale),
                whenLabel: formatDate(row.created_at, locale),
                isRead: !!row.is_read,
            }))
        );

        renderPage(res, next, 'notifications', {
            title: t('notifications.title'),
            activeNav: 'Notifications',
            notifications,
            totalCount,
            page,
            totalPages,
        });
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// POST /notifications/:id/read
// ---------------------------------------------------------------------------

async function markRead(req, res, next) {
    try {
        const id = Number.parseInt(req.params.id, 10);
        if (!Number.isInteger(id) || id <= 0) {
            return next();
        }

        // Ownership AND the write in one statement — a non-owner's id matches zero rows
        // rather than a prior SELECT that would need its own ownership check.
        await pool.query(
            'UPDATE notification SET is_read = TRUE WHERE id = ? AND user_id = ?',
            [id, req.session.user.id]
        );

        // public/js/notificationActions.js intercepts the form's submit and sends this
        // header — a real <form> POST (no JS) never does, so that path still gets the
        // ordinary redirect below and works with JS disabled. The JS path only needs to
        // know the write succeeded; a redirect it would just silently follow and discard
        // is wasted work (and, on the dashboard, the exact full-page reload — losing
        // scroll position — this was added to avoid).
        if (req.xhr) {
            return res.status(204).end();
        }

        // Same-page redirect back to wherever the mark-as-read control was — only a
        // same-site relative path is honoured, matching /lang's own returnTo rule.
        const returnTo = req.body.returnTo;
        res.redirect(returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo : '/notifications');
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// GET /api/notifications/unread-count
// ---------------------------------------------------------------------------

async function unreadCount(req, res, next) {
    try {
        const count = await countUnread(pool, req.session.user.id);
        res.json({ count });
    } catch (err) {
        next(err);
    }
}

module.exports = { listNotifications, markRead, unreadCount };
