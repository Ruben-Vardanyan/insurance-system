// Company rating (Task 15). insurance_company.rating is a cache of the company's visible
// reviews in company_review — see docs/db/insurance_db.sql and docs/TRANSACTIONS.md §
// "Company review -> rating recompute". Every write to company_review goes through the
// same three steps inside one transaction:
//
//   1. lockCompany()            — SELECT … FOR UPDATE on the company row
//   2. the write itself         — INSERT/UPDATE/DELETE on company_review
//   3. recomputeCompanyRating() — refresh rating + rating_count from the reviews
//
// Locking FIRST is what makes the cache safe under concurrency: a second review of the
// same company waits at step 1 until the first commits, so its step-3 average already
// includes the first review instead of silently overwriting it with a stale one. It also
// has to be the transaction's first read: under REPEATABLE READ the snapshot is taken at
// the first plain (non-locking) read, so a plain SELECT before the lock would pin a
// snapshot that can't see the other transaction's committed review.

// A review comment's cap. company_review.comment is TEXT (~64KB), so this is a product
// limit, not a storage one — shared by the form's maxlength and the server's validation.
const REVIEW_COMMENT_MAX = 1000;

// How many reviews the company page lists, newest first.
const REVIEW_LIST_LIMIT = 20;

// "★★★★☆" — the stars a customer gave, shown next to their review.
function starsText(stars) {
    return '★'.repeat(stars) + '☆'.repeat(5 - stars);
}

// Returns false when no such company exists (the caller 404s).
async function lockCompany(connection, companyId) {
    const [rows] = await connection.query(
        'SELECT id FROM insurance_company WHERE id = ? FOR UPDATE',
        [companyId]
    );
    return rows.length > 0;
}

// The average of 1–5 stars, one decimal (4.3) — the same scale customers rate on, and
// what insurance_company.rating holds (DECIMAL(2,1), CHECK 0–5). Hidden reviews don't
// count. No visible reviews -> AVG is NULL -> rating NULL, count 0.
async function recomputeCompanyRating(connection, companyId) {
    await connection.query(
        `UPDATE insurance_company
         SET rating = (SELECT ROUND(AVG(stars), 1) FROM company_review
                       WHERE company_id = ? AND is_hidden = FALSE),
             rating_count = (SELECT COUNT(*) FROM company_review
                             WHERE company_id = ? AND is_hidden = FALSE)
         WHERE id = ?`,
        [companyId, companyId, companyId]
    );
}

// "Only its customers may rate it": has this user ever bought a policy from this company?
// Any status — an expired or cancelled policy still made them a customer. `db` is either
// the pool (the company page deciding whether to show the form) or a transaction's
// connection (the write path re-checking it, since the form can be bypassed).
async function canReviewCompany(db, userId, companyId) {
    const [[row]] = await db.query(
        `SELECT EXISTS (
             SELECT 1
             FROM purchased_policy pp
             JOIN policy p ON p.id = pp.policy_id
             WHERE pp.user_id = ? AND p.company_id = ?
         ) AS eligible`,
        [userId, companyId]
    );
    return Boolean(row.eligible);
}

module.exports = {
    REVIEW_COMMENT_MAX,
    REVIEW_LIST_LIMIT,
    starsText,
    lockCompany,
    recomputeCompanyRating,
    canReviewCompany,
};
