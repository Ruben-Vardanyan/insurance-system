// The policies a customer already owns: the list, one policy's full record, and paying
// the next instalment on it.
//
// Separate from purchaseController on purpose — that one is about BUYING (pricing a quote,
// validating a card, writing the sale). This one is about OWNING, reads committed rows
// only, and never re-prices anything (decision D28).
const { validationResult } = require('express-validator');

const pool = require('../config/db');
const renderPage = require('../utils/renderPage');
const { formatAmd, formatDate } = require('../utils/format');
const { getStatusId } = require('../utils/statusIds');
const { isNotificationEnabled } = require('../utils/notifications');
const {
    fetchPurchasedPolicies,
    fetchPurchasedPolicy,
    toPurchasedPolicyView,
} = require('../utils/purchasedPolicy');
const {
    paymentMethodLabel,
    formatCardMask,
    periodLabelKey,
    instalmentPlan,
} = require('../utils/purchaseRecord');
const {
    CARD_PAYMENT_METHOD,
    simulateGatewayAuthorization,
    fieldErrors,
    cardFormView,
    cardFragments,
} = require('../utils/cardPayment');
const {
    toIsoDate,
    nextPaymentDateAfter,
    monthsPerPeriod,
    isDueSoon,
} = require('../utils/purchaseDates');
const { durationLabel } = require('../utils/calculatorConfig');

// ---------------------------------------------------------------------------
// Shared: the payment history and instalment position of one purchase
// ---------------------------------------------------------------------------

// Everything about what has been paid so far, in one round trip per concern. The
// aggregates count COMPLETED payments only — the seeded purchase 8 carries a refunded row,
// and treating a refund as money collected would both overstate progress and let a
// customer skip an instalment.
async function loadPaymentState(purchasedPolicyId, purchase) {
    const [payments] = await pool.query(
        `SELECT pay.id, pay.payment_date, pay.payment_method, pay.provider,
                pay.card_first4, pay.card_last4, pay.amount, s.name AS status_name
         FROM payment pay
         JOIN status s ON s.id = pay.status_id
         WHERE pay.purchased_policy_id = ?
         ORDER BY pay.payment_date ASC, pay.id ASC`,
        [purchasedPolicyId]
    );

    const completed = payments.filter((p) => p.status_name === 'completed');
    const plan = instalmentPlan({
        calculatedPrice: purchase.calculated_price,
        instalmentCount: purchase.instalment_count,
        instalmentAmount: purchase.instalment_amount,
        paidCount: completed.length,
        sumPaid: completed.reduce((sum, p) => sum + Number(p.amount), 0),
    });

    return { payments, plan };
}

// A purchase is payable only if all four hold. `next_payment_date IS NOT NULL` is the
// contract — 'once' plans, Travel and fully-paid terms all already store NULL there — but
// the status check is not redundant: an EXPIRED policy can carry a stale non-NULL date, and
// a customer must not be able to pay an instalment on cover that has ended.
function isPayable(row, plan) {
    return row.status_name === 'active'
        && row.next_payment_date !== null
        && plan.remaining > 0
        && plan.amountDue > 0;
}

// ---------------------------------------------------------------------------
// GET /my-policies
// ---------------------------------------------------------------------------

// purchase status vocabulary (status_type 'purchase' in the seed) — matches the same three
// values toPurchasedPolicyView's statusName already reads off each row.
const PURCHASE_STATUS_NAMES = ['active', 'expired', 'cancelled'];

async function listMyPolicies(req, res, next) {
    const { localize, t, locale } = res.locals;

    try {
        const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
        const statusFilter = PURCHASE_STATUS_NAMES.includes(req.query.status) ? req.query.status : null;
        const { rows, totalCount } = await fetchPurchasedPolicies(req.session.user.id, { search, statusFilter });

        renderPage(res, next, 'my-policies', {
            title: t('myPolicies.title'),
            activeNav: 'MyPolicies',
            search,
            statusFilter,
            statusOptions: PURCHASE_STATUS_NAMES.map((name) => ({ name, label: t(`status.${name}`) })),
            totalCount,
            policies: rows.map((row) => toPurchasedPolicyView(row, { localize, t, locale })),
        });
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// GET /my-policies/:id
// ---------------------------------------------------------------------------

async function myPolicyDetail(req, res, next) {
    const { localize, t, locale } = res.locals;

    try {
        const id = Number.parseInt(req.params.id, 10);
        if (!Number.isInteger(id) || id <= 0) {
            return next();
        }

        const row = await fetchPurchasedPolicy(id, req.session.user.id);
        if (!row) {
            return next();
        }

        // What this policy covers. Read from the catalog WITHOUT an is_active filter, for
        // the same reason the confirmation page does (D28): whether a product is still on
        // sale has no bearing on the customer's right to read the one they own.
        const [coverageRows] = await pool.query(
            `SELECT pc.is_covered, pc.value_am, pc.value_en, pc.value_ru,
                    cf.label_am, cf.label_en, cf.label_ru
             FROM policy_coverage pc
             JOIN coverage_feature cf ON cf.id = pc.feature_id
             WHERE pc.policy_id = ?
             ORDER BY cf.sort_order`,
            [row.policy_id]
        );
        const covered = [];
        const notCovered = [];
        for (const cov of coverageRows) {
            if (cov.is_covered) {
                covered.push({ name: localize(cov, 'label'), sub: localize(cov, 'value') });
            } else {
                notCovered.push({ name: localize(cov, 'label') });
            }
        }

        const { payments, plan } = await loadPaymentState(id, row);

        // Drives the "Claims for this policy (N)" button. Withdrawn claims are excluded, or
        // the button would promise claims the list it links to deliberately hides.
        const [claimCount] = await pool.query(
            'SELECT COUNT(*) AS total FROM claim WHERE purchased_policy_id = ? AND is_deleted = FALSE',
            [id]
        );

        const discountAmount = Number(row.discount_amount);
        const isPaidInFull = plan.instalmentCount > 0 && plan.paidCount >= plan.instalmentCount;

        renderPage(res, next, 'purchased-policy', {
            title: t('myPolicies.detailTitle'),
            activeNav: 'MyPolicies',
            policy: toPurchasedPolicyView(row, { localize, t, locale }),
            covered,
            notCovered,
            claimCount: claimCount[0].total,
            money: {
                totalLabel: formatAmd(row.calculated_price, locale),
                showDiscount: discountAmount > 0,
                discountPercent: Number(row.discount_percent),
                discountLabel: `−${formatAmd(discountAmount, locale)}`,
                subtotalLabel: formatAmd(Number(row.calculated_price) + discountAmount, locale),
                periodLabel: t(periodLabelKey(row.payment_frequency)),
                instalmentLabel: formatAmd(plan.instalment, locale),
                instalmentCount: plan.instalmentCount,
                paidCount: plan.paidCount,
                remaining: plan.remaining,
                amountDueLabel: formatAmd(plan.amountDue, locale),
                purchasedAtLabel: formatDate(row.purchased_at, locale),
                paidAmountLabel: formatAmd(plan.sumPaid, locale),
                isPaidInFull,
                remainingAmountLabel: isPaidInFull
                    ? null
                    : formatAmd(Math.max(0, plan.total - plan.sumPaid), locale),
                remainingDurationLabel: isPaidInFull
                    ? null
                    : durationLabel(plan.remaining * monthsPerPeriod(row.payment_frequency), t, 'months', 'plain'),
            },
            payments: payments.map((p) => ({
                dateLabel: formatDate(p.payment_date, locale),
                methodLabel: paymentMethodLabel(p.payment_method, t),
                cardMask: formatCardMask(p.card_first4, p.card_last4),
                provider: p.provider,
                amountLabel: formatAmd(p.amount, locale),
                statusName: p.status_name,
                statusLabel: t(`status.${p.status_name}`),
            })),
            canPay: isPayable(row, plan) && isDueSoon(row.next_payment_date),
        });
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// POST /my-policies/:id/cancel — THE TRANSACTION
// ---------------------------------------------------------------------------

// Cancelling does NOT flip status_id away from 'active' — the courtesy period a customer
// already paid for has to stay fully usable (claims included), and every existing
// "is this policy active" check in the app (claimController's newClaimForm/submitClaim,
// fetchPurchasedPolicies' own activeOnly filter, dashboard stats) already means exactly
// that. What cancelling actually does: pulls end_date in to whatever's already been paid
// for, clears next_payment_date so nothing further is ever collected, and stamps
// cancelled_at so the lapse-sync job (syncLapsedPurchasedPolicies) knows to retire this row
// as 'cancelled' rather than 'expired' once that (possibly-shortened) end_date passes.
async function cancelPolicy(req, res, next) {
    try {
        const id = Number.parseInt(req.params.id, 10);
        if (!Number.isInteger(id) || id <= 0) {
            return next();
        }

        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();

            // FOR UPDATE: a double-click or two tabs must not race past the "already
            // cancelled" guard below and each derive their own end_date from the same
            // pre-cancel next_payment_date.
            const [rows] = await connection.query(
                `SELECT pp.status_id, pp.end_date, pp.next_payment_date, pp.cancelled_at,
                        s.name AS status_name
                 FROM purchased_policy pp
                 JOIN status s ON s.id = pp.status_id
                 WHERE pp.id = ? AND pp.user_id = ?
                 FOR UPDATE`,
                [id, req.session.user.id]
            );
            // Returns directly rather than throwing, so this IS the one place that must
            // roll back for itself: the FOR UPDATE lock above can't be released back to the
            // pool still open, and there's no outer catch on this path to do it instead.
            if (rows.length === 0) {
                await connection.rollback();
                return next();
            }
            const row = rows[0];

            // Matches toPurchasedPolicyView's own canCancel exactly — a policy with
            // nothing left to charge (paid in full, or 'once') has nothing for cancelling
            // to change, so it's refused here too, not just hidden from the UI. No rollback
            // here (unlike the not-found branch above, which returns directly): this
            // throws, and the outer catch below rolls back once — a second, redundant
            // rollback() on the same already-rolled-back connection was here before.
            if (row.status_name !== 'active' || row.cancelled_at || row.next_payment_date === null) {
                const err = new Error('This policy cannot be cancelled.');
                err.status = 409;
                throw err;
            }

            // Paid up through next_payment_date — that becomes the new end_date.
            const newEndDate = row.next_payment_date;

            await connection.query(
                `UPDATE purchased_policy
                 SET cancelled_at = NOW(), next_payment_date = NULL, end_date = ?
                 WHERE id = ? AND user_id = ?`,
                [newEndDate, id, req.session.user.id]
            );

            await connection.commit();
            res.redirect(`/my-policies/${id}`);
        } catch (err) {
            await connection.rollback();
            throw err;
        } finally {
            connection.release();
        }
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// GET /my-policies/:id/pay
// ---------------------------------------------------------------------------

// Shared by the GET and by the POST's validation-failure re-render, so a corrected form
// shows exactly the same figures the customer was originally quoted.
async function renderInstalmentForm(req, res, next, row, plan, errors, status) {
    const { localize, t, locale } = res.locals;

    if (status) {
        res.status(status);
    }
    return renderPage(res, next, 'instalment-payment', {
        title: t('myPolicies.payTitle'),
        hideFooter: true,
        activeNav: 'MyPolicies',
        // Was missing entirely — without it, card-brand detection, digit grouping,
        // first-error focus and the "Processing…" submit guard (all in public/js/cardForm.js)
        // silently never ran on this form, unlike checkout's identical card fields.
        extraScripts: ['/js/cardForm.js'],
        policy: toPurchasedPolicyView(row, { localize, t, locale }),
        instalment: {
            amountLabel: formatAmd(plan.amountDue, locale),
            number: plan.paidCount + 1,
            count: plan.instalmentCount,
            dueLabel: formatDate(row.next_payment_date, locale),
            // The due date doubles as this form's version token — see submitInstalment.
            // It rides as a hidden field so the POST can prove it is paying the instalment
            // the customer was actually shown.
            dueIso: toIsoDate(row.next_payment_date),
            totalLabel: formatAmd(plan.total, locale),
        },
        card: cardFormView(req.body),
        errors: errors || {},
    });
}

async function instalmentCheckout(req, res, next) {
    try {
        const id = Number.parseInt(req.params.id, 10);
        if (!Number.isInteger(id) || id <= 0) {
            return next();
        }

        const row = await fetchPurchasedPolicy(id, req.session.user.id);
        if (!row) {
            return next();
        }

        const { plan } = await loadPaymentState(id, row);
        // Nothing due — send them back to the policy rather than render a form that cannot
        // be submitted. A bookmarked pay link after the last instalment lands here.
        if (!isPayable(row, plan)) {
            return res.redirect(`/my-policies/${id}`);
        }

        return renderInstalmentForm(req, res, next, row, plan, {}, null);
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// POST /my-policies/:id/pay — THE TRANSACTION
// ---------------------------------------------------------------------------

async function submitInstalment(req, res, next) {
    try {
        const id = Number.parseInt(req.params.id, 10);
        if (!Number.isInteger(id) || id <= 0) {
            return next();
        }

        const row = await fetchPurchasedPolicy(id, req.session.user.id);
        if (!row) {
            return next();
        }

        const { plan } = await loadPaymentState(id, row);
        if (!isPayable(row, plan)) {
            const err = new Error('There is no instalment due on this policy.');
            err.status = 400;
            throw err;
        }

        const result = validationResult(req);
        if (!result.isEmpty()) {
            return renderInstalmentForm(req, res, next, row, plan, fieldErrors(result.array()), 400);
        }

        const card = cardFragments(req.body.cardNumber);
        const completedStatusId = await getStatusId('payment', 'completed');

        // Authorise BEFORE opening the transaction, never inside it — the same rule
        // submitPurchase follows. A gateway call is slow network I/O, and holding an open
        // transaction and its row locks across it ties up a pooled connection and blocks
        // other writers for the entire round trip.
        await simulateGatewayAuthorization();

        // =====================================================================
        // THE TRANSACTION.
        //
        // Collecting an instalment is three writes that only make sense together:
        //   1. a payment row recording that money was taken
        //   2. purchased_policy.next_payment_date moved on one period (or NULLed, if that
        //      was the last instalment)
        //   3. a notification telling the customer
        // Split them and the database is left WRONG rather than merely incomplete:
        //   - 1 without 2 -> the policy still says the same instalment is due. The customer
        //     can pay it again, and nothing in the schema distinguishes the two rows.
        //   - 2 without 1 -> an instalment recorded as collected against money that never
        //     arrived; the payments stop reconciling with calculated_price.
        //   - 1 and 2 without 3 -> charged and never told.
        //
        // THIS ONE NEEDS `FOR UPDATE`, AND submitPurchase DOES NOT. docs/TRANSACTIONS.md §3
        // says of the purchase transaction that it "reads nothing that it then writes back a
        // value derived from" — this transaction is exactly that pattern: it reads
        // next_payment_date and the payment rows, then writes a value derived from them.
        // Without the lock, two concurrent submits (a double-click, two tabs) both read the
        // same state, both insert a payment and both write the same advance: TWO CHARGES,
        // ONE ADVANCE. The locked read serializes them, and the re-check below aborts the
        // second one.
        // =====================================================================
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();

            const [locked] = await connection.query(
                `SELECT pp.id, pp.next_payment_date, pp.calculated_price, pp.start_date,
                        pp.instalment_count, pp.instalment_amount,
                        pp.payment_frequency, s.name AS status_name
                 FROM purchased_policy pp
                 JOIN status s ON s.id = pp.status_id
                 WHERE pp.id = ? AND pp.user_id = ?
                 FOR UPDATE`,
                [id, req.session.user.id]
            );

            if (locked.length === 0) {
                await connection.rollback();
                return next();
            }

            // Re-derived from the LOCKED read, not from the values loaded before the
            // transaction opened. Anything that moved in between is caught here.
            const [lockedPayments] = await connection.query(
                `SELECT pay.amount, s.name AS status_name
                 FROM payment pay
                 JOIN status s ON s.id = pay.status_id
                 WHERE pay.purchased_policy_id = ?
                 ORDER BY pay.payment_date ASC, pay.id ASC`,
                [id]
            );
            const lockedCompleted = lockedPayments.filter((p) => p.status_name === 'completed');
            const lockedPlan = instalmentPlan({
                calculatedPrice: locked[0].calculated_price,
                instalmentCount: locked[0].instalment_count,
                instalmentAmount: locked[0].instalment_amount,
                paidCount: lockedCompleted.length,
                sumPaid: lockedCompleted.reduce((sum, p) => sum + Number(p.amount), 0),
            });

            // No rollback here (unlike the not-found branch above, which returns directly):
            // this throws, and the outer catch below rolls back once already.
            if (!isPayable(locked[0], lockedPlan)) {
                const err = new Error('There is no instalment due on this policy.');
                err.status = 409;
                throw err;
            }

            // OPTIMISTIC CONCURRENCY, and the reason the FOR UPDATE above is not enough on
            // its own. The lock serializes two concurrent submits correctly, but it cannot
            // tell a DUPLICATE apart from a legitimate one: paying early is allowed, so a
            // second request arriving right behind the first still sees an instalment due
            // and would happily take it. A double-click therefore charged twice.
            //
            // The due date the form was rendered with is the version token. A request may
            // only pay the instalment it was actually shown: the first submit advances the
            // date, so the second's token no longer matches the row and it is refused. No
            // new column — next_payment_date already changes exactly once per instalment,
            // which is precisely what a version token has to do.
            // Same reasoning as above: this throws, so the outer catch's rollback covers it.
            if (toIsoDate(locked[0].next_payment_date) !== (req.body.dueDate || '')) {
                const err = new Error('This instalment has already been paid.');
                err.status = 409;
                throw err;
            }

            // 1. The payment. The amount is derived server-side from stored columns — there
            //    is no amount field on the form, and there is nothing here to tamper with.
            //    instalment_no is the next unpaid instalment. uq_payment_instalment is the
            //    database's own guarantee behind the lock and the token above: should a
            //    second completed payment for the same instalment ever get this far, the
            //    INSERT fails and the whole transaction rolls back.
            await connection.query(
                `INSERT INTO payment
                   (purchased_policy_id, status_id, payment_method, provider,
                    card_first4, card_last4, amount, instalment_no)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [id, completedStatusId, CARD_PAYMENT_METHOD, card.brand,
                    card.first4, card.last4, lockedPlan.amountDue, lockedPlan.paidCount + 1]
            );

            // 2. Move the due date on. Re-derived from start_date rather than incremented
            //    in place, so it cannot drift on a month-end start (see
            //    utils/purchaseDates.js). NULL once the final instalment is in — which is
            //    what a NULL in that column has always meant.
            const advanced = nextPaymentDateAfter(
                locked[0].start_date,
                locked[0].payment_frequency,
                lockedPlan.paidCount + 1,
                lockedPlan.instalmentCount
            );
            await connection.query(
                'UPDATE purchased_policy SET next_payment_date = ? WHERE id = ? AND user_id = ?',
                [advanced ? toIsoDate(advanced) : null, id, req.session.user.id]
            );

            // 3. A template key plus params, never a finished sentence, so it renders in
            //    whatever locale the customer is reading when they open it (Task 4.6).
            //    Gated by 'Payment confirmations' (Task 10) — checked through `connection`
            //    so it reads inside the same transaction as the writes above, not a second
            //    connection checked out from the pool mid-transaction.
            if (await isNotificationEnabled(connection, req.session.user.id, 'paymentConfirmation')) {
                await connection.query(
                    `INSERT INTO notification (user_id, template_key, params)
                     VALUES (?, 'payment.instalment_received', JSON_OBJECT('purchasedPolicyId', ?))`,
                    [req.session.user.id, id]
                );
            }

            await connection.commit();

            // POST -> redirect -> GET, so a refresh cannot charge the card twice.
            res.redirect(`/my-policies/${id}`);
        } catch (err) {
            await connection.rollback();
            throw err;
        } finally {
            connection.release();
        }
    } catch (err) {
        next(err);
    }
}

module.exports = {
    listMyPolicies,
    myPolicyDetail,
    cancelPolicy,
    instalmentCheckout,
    submitInstalment,
};
