// GET /payments — the customer's full payment history across every policy they own.
// Same shape as claimController.js's listClaims: a search box, a status chip row, one
// table, no pagination (unpaginated full list, matching /claims and /my-policies).
const renderPage = require('../utils/renderPage');
const { fetchPaymentHistory, toPaymentView } = require('../utils/paymentHistory');

// Every status the `payment` status_type actually has (docs/db/insurance_db.sql) — same
// convention as claimController's CLAIM_STATUS_NAMES / myPolicyController's
// PURCHASE_STATUS_NAMES.
const PAYMENT_STATUS_NAMES = ['pending', 'completed', 'failed', 'refunded'];

async function listPayments(req, res, next) {
    const { localize, t, locale } = res.locals;

    try {
        const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
        const statusFilter = PAYMENT_STATUS_NAMES.includes(req.query.status) ? req.query.status : null;
        const rows = await fetchPaymentHistory(req.session.user.id, { search, statusFilter });

        renderPage(res, next, 'payments', {
            title: t('payments.title'),
            activeNav: 'MyPayments',
            search,
            statusFilter,
            statusOptions: PAYMENT_STATUS_NAMES.map((name) => ({ name, label: t(`status.${name}`) })),
            totalCount: rows.length,
            payments: rows.map((row) => toPaymentView(row, { localize, t, locale })),
        });
    } catch (err) {
        next(err);
    }
}

module.exports = { listPayments };
