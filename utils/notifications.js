const { localize } = require('./localize');

// A notification never stores its own rendered sentence (see docs/db/insurance_db.sql) —
// it's a template_key + params, resolved through t() at read time in the viewer's current
// locale. purchasedPolicyId (when present) is a join key, not a display value, so it's
// resolved here to a localized policy title and merged into the params t() actually uses.
async function resolveNotificationText(pool, translate, notification, locale) {
    // mysql2 doesn't always hand back a JSON column already parsed (depends on
    // driver/connection config) — accept either shape rather than trust one.
    const rawParams = typeof notification.params === 'string'
        ? JSON.parse(notification.params)
        : notification.params;
    const params = { ...(rawParams || {}) };

    if (params.purchasedPolicyId) {
        const [rows] = await pool.query(
            `SELECT p.title_am, p.title_en, p.title_ru
             FROM purchased_policy pp
             JOIN policy p ON p.id = pp.policy_id
             WHERE pp.id = ?`,
            [params.purchasedPolicyId]
        );
        if (rows[0]) {
            params.policyTitle = localize(rows[0], 'title', locale);
        }
    }

    return translate(locale, `notification.${notification.template_key}`, params);
}

module.exports = { resolveNotificationText };
