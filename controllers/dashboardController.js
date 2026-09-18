// GET /dashboard — the account overview: stats, a preview of owned policies, a preview of
// notifications, and a preview of claim history. Every section here is a narrowed view of a
// page that already exists in full (/my-policies, /notifications, /claims); this controller
// reuses each of those pages' own query shapes and view-model builders rather than inventing
// a fourth way to read the same rows.
const pool = require('../config/db');
const renderPage = require('../utils/renderPage');
const { formatAmd, formatCoverage, formatDate } = require('../utils/format');
const { translate } = require('../middleware/i18n');
const { resolveNotificationText, RESOLVABLE_NOTIFICATION_SQL } = require('../utils/notifications');
const { fetchPurchasedPolicies, toPurchasedPolicyView } = require('../utils/purchasedPolicy');
const { fetchPaymentHistory, toPaymentView } = require('../utils/paymentHistory');

const POLICY_PREVIEW_COUNT = 3;
const NOTIFICATION_PREVIEW_COUNT = 7;
const CLAIM_PREVIEW_COUNT = 10;
const PAYMENT_PREVIEW_COUNT = 10;

async function loadStats(userId, activePolicyCount) {
    const [[paidRow], [claimRow]] = await Promise.all([
        pool.query(
            `SELECT COALESCE(SUM(pay.amount), 0) AS total
             FROM payment pay
             JOIN purchased_policy pp ON pp.id = pay.purchased_policy_id
             JOIN status s ON s.id = pay.status_id
             WHERE pp.user_id = ? AND s.name = 'completed'`,
            [userId]
        ),
        pool.query(
            `SELECT COUNT(*) AS total
             FROM claim c
             JOIN purchased_policy pp ON pp.id = c.purchased_policy_id
             JOIN status s ON s.id = c.status_id
             WHERE pp.user_id = ? AND c.is_deleted = FALSE AND s.name = 'approved'`,
            [userId]
        ),
    ]);

    return {
        activePolicies: activePolicyCount,
        totalPaid: paidRow[0].total,
        approvedClaims: claimRow[0].total,
    };
}

async function loadRecentClaims(userId, locale, t, localize) {
    // Same shape as claimController.js's listClaims (claim + status + purchased_policy +
    // policy, is_deleted = FALSE, no other filter — a draft the customer saved shows up
    // here too, exactly as it does on the full /claims list this previews), just LIMIT 10
    // instead of paginated, and no search box. No separate COUNT query — the "View older
    // claims" link isn't gated on the total exceeding this preview, so nothing here needs it.
    const [rows] = await pool.query(
        `SELECT c.id, c.reference, c.incident_date, c.claim_date, c.estimated_amount,
                s.name AS status_name, p.title_am, p.title_en, p.title_ru
         FROM claim c
         JOIN status s ON s.id = c.status_id
         JOIN purchased_policy pp ON pp.id = c.purchased_policy_id
         JOIN policy p ON p.id = pp.policy_id
         WHERE pp.user_id = ? AND c.is_deleted = FALSE
         ORDER BY c.claim_date DESC, c.id DESC
         LIMIT ?`,
        [userId, CLAIM_PREVIEW_COUNT]
    );

    return rows.map((row) => ({
        id: row.id,
        reference: row.reference,
        policyName: localize(row, 'title'),
        incidentDateLabel: row.incident_date ? formatDate(row.incident_date, locale) : null,
        submittedDateLabel: formatDate(row.claim_date, locale),
        estimatedAmountLabel: row.estimated_amount != null ? formatCoverage(row.estimated_amount, locale, t) : null,
        statusName: row.status_name,
        statusLabel: t(`status.${row.status_name}`),
    }));
}

async function loadNotificationPreview(userId, locale) {
    // Excludes notifications whose referenced purchase no longer exists — see
    // utils/notifications.js's RESOLVABLE_NOTIFICATION_SQL. Filtered in SQL so this
    // preview's rows are the same ones /notifications would show first.
    const [rows] = await pool.query(
        `SELECT id, template_key, params, is_read, created_at
         FROM notification
         WHERE user_id = ? AND ${RESOLVABLE_NOTIFICATION_SQL}
         ORDER BY created_at DESC
         LIMIT ?`,
        [userId, NOTIFICATION_PREVIEW_COUNT]
    );

    return Promise.all(
        rows.map(async (row) => ({
            id: row.id,
            // The raw translate(locale, key, params) function, NOT res.locals.t — that one
            // is already bound to the current locale and takes (key, params) only.
            // resolveNotificationText needs to pick the locale itself per call.
            message: await resolveNotificationText(pool, translate, row, locale),
            whenLabel: formatDate(row.created_at, locale),
            isRead: !!row.is_read,
        }))
    );
}

async function dashboard(req, res, next) {
    const { localize, t, locale } = res.locals;
    const userId = req.session.user.id;

    try {
        const { rows: policyRows } = await fetchPurchasedPolicies(userId);
        const activePolicyCount = policyRows.filter((row) => row.status_name === 'active').length;

        const [stats, recentClaims, notifications, paymentRows] = await Promise.all([
            loadStats(userId, activePolicyCount),
            loadRecentClaims(userId, locale, t, localize),
            loadNotificationPreview(userId, locale),
            fetchPaymentHistory(userId, { limit: PAYMENT_PREVIEW_COUNT }),
        ]);

        renderPage(res, next, 'dashboard', {
            title: t('dashboard.title'),
            activeNav: 'Dashboard',
            stats: {
                activePolicies: stats.activePolicies,
                totalPaidLabel: formatAmd(stats.totalPaid, locale),
                approvedClaims: stats.approvedClaims,
            },
            myPolicies: policyRows.slice(0, POLICY_PREVIEW_COUNT).map((row) => toPurchasedPolicyView(row, { localize, t, locale })),
            // Policies: "View all" only once there's more than the 3 shown here — the
            // user's own spec for this section ("if user have more policies..."). Claims
            // and notifications below have no such threshold in the spec — their "view
            // more" link is a standing way back to the full page, shown whenever the
            // preview has anything in it at all, not gated on exceeding the preview size.
            hasMorePolicies: policyRows.length > POLICY_PREVIEW_COUNT,
            notifications,
            recentClaims,
            payments: paymentRows.map((row) => toPaymentView(row, { localize, t, locale })),
        });
    } catch (err) {
        next(err);
    }
}

module.exports = { dashboard };
