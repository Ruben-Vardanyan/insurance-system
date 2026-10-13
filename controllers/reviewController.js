const pool = require('../config/db');
const renderPage = require('../utils/renderPage');
const {
    REVIEW_COMMENT_MAX,
    lockCompany,
    recomputeCompanyRating,
    canReviewCompany,
} = require('../utils/companyRating');
const { loadCompanyDetail } = require('./companyController');

// Company reviews (Task 15). Every write here is a TRANSACTION over two tables —
// company_review and the insurance_company.rating cache — in the order
// utils/companyRating.js documents: lock the company row, write the review, recompute the
// cache, commit. Either both change or neither does; see docs/TRANSACTIONS.md.

function parseCompanyId(req) {
    const id = Number.parseInt(req.params.id, 10);
    return Number.isInteger(id) && id > 0 ? id : null;
}

// Hand-validated, same style as adminController.js's validateCompanyBody. Stars come from
// five radio buttons and the comment from a textarea with maxlength, so these only fail
// for a tampered or scripted request — but the server can't assume the form was used.
function validateReviewBody(body, t) {
    const errors = {};
    const starsRaw = typeof body.stars === 'string' ? body.stars.trim() : '';
    const comment = typeof body.comment === 'string' ? body.comment.trim() : '';

    const stars = /^[1-5]$/.test(starsRaw) ? Number(starsRaw) : null;
    if (stars === null) {
        errors.stars = t('companies.reviews.errors.stars');
    }
    if (comment.length > REVIEW_COMMENT_MAX) {
        errors.comment = t('companies.reviews.errors.commentTooLong', { max: REVIEW_COMMENT_MAX });
    }

    return { errors, values: { stars, comment } };
}

// Admins moderate reviews from the admin panel; they don't write them. Checked here, not
// only by hiding the form, since the route is reachable by anyone logged in.
function rejectNonCustomer(req) {
    if (req.session.user.role !== 'customer') {
        const err = new Error('Only customers can review a company.');
        err.status = 403;
        throw err;
    }
}

// ---------------------------------------------------------------------------
// POST /companies/:id/review — create or edit the customer's review. THE TRANSACTION.
// ---------------------------------------------------------------------------

async function saveReview(req, res, next) {
    const { t } = res.locals;

    try {
        const companyId = parseCompanyId(req);
        if (!companyId) {
            return next();
        }
        rejectNonCustomer(req);

        const { errors, values } = validateReviewBody(req.body, t);
        if (Object.keys(errors).length > 0) {
            const view = await loadCompanyDetail(req, res, companyId, {
                reviewForm: values,
                reviewErrors: errors,
            });
            if (!view) {
                return next();
            }
            res.status(400);
            return renderPage(res, next, 'company-detail', view);
        }

        const userId = req.session.user.id;
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();

            // 1. Lock the company row first — see utils/companyRating.js for why it must
            //    be the transaction's first read.
            if (!(await lockCompany(connection, companyId))) {
                // Returns directly rather than throwing, so it rolls back for itself and
                // releases the lock before the connection goes back to the pool — same as
                // myPolicyController.js's cancelPolicy.
                await connection.rollback();
                return next();
            }

            // 2. Eligibility, re-checked inside the transaction: the form is only shown to
            //    the company's customers, but a POST can be sent without the form.
            if (!(await canReviewCompany(connection, userId, companyId))) {
                const err = new Error('Only customers of this company can review it.');
                err.status = 403;
                throw err;
            }

            // 3. One review per customer per company (uq_review_company_user): a second
            //    submit edits the first. user_id is always the session's, never the form's.
            //    is_hidden is left as it was — editing a hidden review doesn't unhide it.
            //    VALUES() rather than the MySQL 8.0.19+ row alias, which MariaDB (XAMPP)
            //    doesn't support.
            await connection.query(
                `INSERT INTO company_review (company_id, user_id, stars, comment)
                 VALUES (?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE stars = VALUES(stars), comment = VALUES(comment)`,
                [companyId, userId, values.stars, values.comment || null]
            );

            // 4. Refresh the cached rating from the reviews, in the same transaction.
            await recomputeCompanyRating(connection, companyId);

            await connection.commit();
        } catch (err) {
            await connection.rollback();
            throw err;
        } finally {
            connection.release();
        }

        res.redirect(`/companies/${companyId}#reviews`);
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// POST /companies/:id/review/delete — remove the customer's own review. THE TRANSACTION.
// ---------------------------------------------------------------------------

async function deleteReview(req, res, next) {
    try {
        const companyId = parseCompanyId(req);
        if (!companyId) {
            return next();
        }
        rejectNonCustomer(req);

        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();

            if (!(await lockCompany(connection, companyId))) {
                await connection.rollback();
                return next();
            }

            // Ownership is in the WHERE: a customer can only ever delete their own row.
            // Deleting nothing (no review, or a double-submit) is not an error — the end
            // state the customer asked for is the same.
            await connection.query(
                'DELETE FROM company_review WHERE company_id = ? AND user_id = ?',
                [companyId, req.session.user.id]
            );

            await recomputeCompanyRating(connection, companyId);

            await connection.commit();
        } catch (err) {
            await connection.rollback();
            throw err;
        } finally {
            connection.release();
        }

        res.redirect(`/companies/${companyId}#reviews`);
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// POST /admin/reviews/:id/visibility — admin hides or unhides a review. THE TRANSACTION.
// ---------------------------------------------------------------------------

async function toggleReviewVisibility(req, res, next) {
    try {
        const reviewId = Number.parseInt(req.params.id, 10);
        if (!Number.isInteger(reviewId) || reviewId <= 0) {
            return next();
        }

        // Which company the review belongs to, read BEFORE the transaction: the company id
        // is what the lock is taken on, and a review never moves to another company, so
        // this value can't go stale in between. Reading it inside the transaction would
        // make it the first plain read and pin the snapshot before the lock.
        const [found] = await pool.query(
            'SELECT company_id FROM company_review WHERE id = ?',
            [reviewId]
        );
        if (found.length === 0) {
            return next();
        }
        const companyId = found[0].company_id;

        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();

            if (!(await lockCompany(connection, companyId))) {
                await connection.rollback();
                return next();
            }

            // Matched on company_id as well, so the review changed is always one of the
            // company whose row is locked. 0 rows = the customer deleted it in between.
            const [result] = await connection.query(
                `UPDATE company_review SET is_hidden = NOT is_hidden
                 WHERE id = ? AND company_id = ?`,
                [reviewId, companyId]
            );
            if (result.affectedRows === 0) {
                await connection.rollback();
                return next();
            }

            await recomputeCompanyRating(connection, companyId);

            await connection.commit();
        } catch (err) {
            await connection.rollback();
            throw err;
        } finally {
            connection.release();
        }

        res.redirect(`/admin/companies/${companyId}/edit#reviews`);
    } catch (err) {
        next(err);
    }
}

module.exports = { saveReview, deleteReview, toggleReviewVisibility };
