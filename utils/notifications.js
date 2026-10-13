const { localize } = require('./localize');
const { resolvePreferences } = require('./notificationPreferences');

// Every notification template needs {{policyTitle}} (see locales/*.json's notification.*
// namespace), resolved via the purchase it references. A referenced purchased_policy row
// can go missing in exactly one way — deleted directly in the database, never through any
// route this app exposes — leaving notification.params (a JSON value, not a real foreign
// key) pointing at nothing. Rather than render a placeholder sentence in its place (reads
// as broken/confusing, not merely generic), every caller EXCLUDES such rows outright using
// this SQL fragment, so a customer never sees a notification about a purchase that no
// longer exists. `notification` here is the bare table name — every call site below reads
// FROM notification with no alias.
const RESOLVABLE_NOTIFICATION_SQL = `EXISTS (
    SELECT 1 FROM purchased_policy pp
    WHERE pp.id = JSON_UNQUOTE(JSON_EXTRACT(notification.params, '$.purchasedPolicyId'))
)`;

// A notification never stores its own rendered sentence (see docs/db/insurance_db.sql) —
// it's a template_key + params, resolved through t() at read time in the viewer's current
// locale. purchasedPolicyId is a join key, not a display value, so it's resolved here to a
// localized policy title and merged into the params t() actually uses. Returns null (never
// a broken sentence) if the row can't be resolved — every caller reads FROM notification
// already filtered by RESOLVABLE_NOTIFICATION_SQL above, so this is a belt-and-suspenders
// check, not the primary guard.
async function resolveNotificationText(pool, translate, notification, locale) {
    // mysql2 doesn't always hand back a JSON column already parsed (depends on
    // driver/connection config) — accept either shape rather than trust one.
    const rawParams = typeof notification.params === 'string'
        ? JSON.parse(notification.params)
        : notification.params;
    const params = { ...(rawParams || {}) };

    if (!params.purchasedPolicyId) {
        return null;
    }

    const [rows] = await pool.query(
        `SELECT p.title_am, p.title_en, p.title_ru
         FROM purchased_policy pp
         JOIN policy p ON p.id = pp.policy_id
         WHERE pp.id = ?`,
        [params.purchasedPolicyId]
    );
    if (!rows[0]) {
        return null;
    }
    params.policyTitle = localize(rows[0], 'title', locale);

    // admin.claim_status_changed is the one template that carries a raw status name
    // (claimController's updateClaimStatus writes it unconditionally — 'approved',
    // 'rejected', etc.) rather than a display string, for the same reason policyTitle
    // isn't stored pre-resolved: it has to render in whatever locale the viewer has NOW,
    // not whichever one happened to be active when the row was written. Every other
    // template's params has no `status` key, so this is a no-op for them.
    if (params.status) {
        params.status = translate(locale, `status.${params.status}`);
    }

    return translate(locale, `notification.${notification.template_key}`, params);
}

// Read by the global nav badge (every page, via middleware/notifications.js) and by
// GET /api/notifications/unread-count's poll — one query, not duplicated at each call site.
// Filtered by RESOLVABLE_NOTIFICATION_SQL so the badge count always matches what
// GET /notifications actually renders.
async function countUnread(pool, userId) {
    const [rows] = await pool.query(
        `SELECT COUNT(*) AS total FROM notification
         WHERE user_id = ? AND is_read = FALSE AND ${RESOLVABLE_NOTIFICATION_SQL}`,
        [userId]
    );
    return rows[0].total;
}

// Whether `userId` currently wants notifications of `category` (one of
// utils/notificationPreferences.js's PREFERENCE_DEFS keys) — the enforcement half of Task
// 10's preferences card, which used to save/load a value nothing ever read. Only
// admin.claim_status_changed ('claimStatus') and payment.instalment_received
// ('paymentConfirmation') actually call this: purchase.confirmed and claim.submitted are
// receipts for the customer's OWN action, not something that happened to them, and stay
// unconditional the same way an email receipt isn't optional. policyRenewal and the two
// marketing categories gate nothing today — no code path writes those notification types.
//
// `queryable` is the pool OR an open transaction's connection: every real caller is already
// inside the transaction that will (or won't) write the notification row, so this reads
// through that same connection rather than checking out a second one from the pool
// mid-transaction.
async function isNotificationEnabled(queryable, userId, category) {
    const [rows] = await queryable.query('SELECT notification_preferences FROM `user` WHERE id = ?', [userId]);
    if (!rows[0]) {
        return false;
    }
    return resolvePreferences(rows[0].notification_preferences)[category];
}

module.exports = { resolveNotificationText, countUnread, RESOLVABLE_NOTIFICATION_SQL, isNotificationEnabled };
