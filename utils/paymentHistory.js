// Every payment a customer has made, across every policy they own — used by GET /payments
// (the full, searchable list) and the dashboard's own preview of it. Distinct from
// controllers/myPolicyController.js's loadPaymentState, which reads the payments of ONE
// purchased policy (for that policy's own detail page); this one reads across all of them.
const pool = require('../config/db');
const { formatAmd, formatDate } = require('./format');

// Ownership (`pp.user_id = ?`) is unconditional, same rule as every other list query in
// this app. `limit` is optional — the dashboard preview passes one, the full /payments
// page does not (matches /claims and /my-policies, both unpaginated full lists).
async function fetchPaymentHistory(userId, { search = '', statusFilter = null, limit = null } = {}) {
    const conditions = ['pp.user_id = ?'];
    const params = [userId];

    // Matches what the list actually SHOWS: the policy's reference and title. All three
    // locale columns, not just the active one — same reasoning fetchPurchasedPolicies
    // gives for its own search.
    if (search) {
        conditions.push(`(
            pp.reference LIKE ?
            OR p.title_am LIKE ? OR p.title_en LIKE ? OR p.title_ru LIKE ?
        )`);
        const like = `%${search}%`;
        params.push(like, like, like, like);
    }

    // /payments' own status chip row (Task 10) — same pattern as /claims and /my-policies.
    if (statusFilter) {
        conditions.push('s.name = ?');
        params.push(statusFilter);
    }

    const where = `WHERE ${conditions.join(' AND ')}`;
    const limitSql = limit ? 'LIMIT ?' : '';
    if (limit) params.push(limit);

    const [rows] = await pool.query(
        `SELECT pay.id, pay.payment_date, pay.amount, s.name AS status_name,
                pp.id AS purchased_policy_id, pp.reference,
                p.title_am, p.title_en, p.title_ru
         FROM payment pay
         JOIN purchased_policy pp ON pp.id = pay.purchased_policy_id
         JOIN policy p ON p.id = pp.policy_id
         JOIN status s ON s.id = pay.status_id
         ${where}
         ORDER BY pay.payment_date DESC, pay.id DESC
         ${limitSql}`,
        params
    );

    return rows;
}

// Flat and every string pre-formatted, same contract as toPurchasedPolicyView.
function toPaymentView(row, { localize, t, locale }) {
    return {
        id: row.id,
        purchasedPolicyId: row.purchased_policy_id,
        reference: row.reference,
        policyName: localize(row, 'title'),
        dateLabel: formatDate(row.payment_date, locale),
        amountLabel: formatAmd(row.amount, locale),
        statusName: row.status_name,
        statusLabel: t(`status.${row.status_name}`),
    };
}

module.exports = { fetchPaymentHistory, toPaymentView };
