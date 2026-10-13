// Reading a purchase BACK — the shape every page that displays an already-bought policy
// needs: the confirmation receipt (Task 8), and the purchased-policy pages (Task 9.1).
//
// Extracted from controllers/purchaseController.js, which had grown to ~740 lines and is
// about BUYING. These functions are about OWNING, and a second controller now needs every
// one of them. Nothing here was rewritten in the move — same code, same comments.
//
// The rule that governs this whole module (decision D28, docs/TRANSACTIONS.md §6): a
// committed purchase is NEVER re-priced. Everything below reads columns; nothing calls
// shared/pricing.js. Re-deriving an old purchase from the live catalog would either print
// numbers that differ from what was charged, or throw outright once the stored term no
// longer fits the policy's current min/max_duration_days.
const pool = require('../config/db');
const { policyTypeIcon } = require('./icons');
const { formatAmd, formatCoverage, formatDate } = require('./format');
const { basePriceTerm } = require('../shared/pricing');
const { durationLabel } = require('./calculatorConfig');
const { monthsBetween, daysBetween } = require('./purchaseDates');
const { toCompanyTile } = require('../controllers/companyController');

const TRAVEL_POLICY_TYPE_ID = 5;

// Labels for reading an EXISTING payment row back (seeded rows include the three methods
// checkout no longer offers). Brand names like 'Visa' are proper nouns and stay untranslated.
const PAYMENT_METHOD_LABEL_KEYS = {
    card: 'checkout.method.card',
    online_wallet: 'checkout.method.onlineWallet',
    bank_transfer: 'checkout.method.bank_transfer',
    cash: 'checkout.method.cash',
};

function paymentMethodLabel(paymentMethod, t) {
    return t(PAYMENT_METHOD_LABEL_KEYS[paymentMethod] || `checkout.method.${paymentMethod}`);
}

// How a stored truncated card renders on the receipt: "4111 •••• 1111". Built from the
// two stored fragments rather than saved as a finished string, so the format can change
// without a data migration — the same reason notification stores a template key and not
// a sentence (Task 4.6).
function formatCardMask(first4, last4) {
    if (!first4 || !last4) return null;
    return `${first4} •••• ${last4}`;
}

// `is_active` scoping is a CATALOG rule: a delisted policy must not be browsable or
// buyable. It is the wrong rule for a policy someone already owns — a receipt has to keep
// rendering after an admin delists the product (Task 11), so records pass includeInactive.
async function fetchPolicy(policyId, { includeInactive = false } = {}) {
    const activeOnly = includeInactive ? '' : ' AND p.is_active = TRUE';
    const [rows] = await pool.query(
        `SELECT p.id, p.policy_type_id, p.title_am, p.title_en, p.title_ru,
                p.details_am, p.details_en, p.details_ru,
                p.max_coverage_amount, p.min_duration_days, p.max_duration_days,
                p.base_price, p.annual_discount_percent,
                pt.name_am AS type_name_am, pt.name_en AS type_name_en, pt.name_ru AS type_name_ru,
                c.id AS company_id, c.name_am AS company_name_am, c.name_en AS company_name_en,
                c.name_ru AS company_name_ru, c.rating, c.logo_url
         FROM policy p
         JOIN policy_type pt ON pt.id = p.policy_type_id
         JOIN insurance_company c ON c.id = p.company_id
         WHERE p.id = ?${activeOnly}`,
        [policyId]
    );
    return rows[0] || null;
}

function policyView(policyRow, { localize, t, locale }) {
    return {
        id: policyRow.id,
        policyTypeId: policyRow.policy_type_id,
        title: localize(policyRow, 'title'),
        typeIcon: policyTypeIcon(policyRow.policy_type_id),
        typeName: localize(policyRow, 'type_name'),
        maxCoverage: formatCoverage(policyRow.max_coverage_amount, locale, t),
        company: toCompanyTile(
            {
                id: policyRow.company_id,
                name_am: policyRow.company_name_am,
                name_en: policyRow.company_name_en,
                name_ru: policyRow.company_name_ru,
                rating: policyRow.rating,
                logo_url: policyRow.logo_url,
            },
            localize
        ),
    };
}

// The locale key naming one instalment period ("Per month" / "Per year" / paid-in-full's
// "once"). Shared by the confirmation receipt and the purchased-policy detail page's money
// block — one mapping instead of two copies that could drift.
function periodLabelKey(paymentFrequency) {
    return {
        monthly: 'detail.calc.step.periodMonthly',
        annual: 'detail.calc.step.periodAnnual',
        once: 'detail.calc.step.periodOnce',
    }[paymentFrequency];
}

// The confirmation page's figures, read STRAIGHT OFF the committed rows.
//
// This deliberately does NOT run calculatePremium. A receipt reports what was charged,
// and re-deriving it from the live engine made the page depend on catalog state that is
// free to move afterwards: once Task 11 lets an admin edit base_price, the discount rate,
// or min/max_duration_days, re-pricing an old purchase would either quietly print
// different numbers or — if the stored term no longer fits the policy's current range —
// throw and take the whole page down. Every value below comes from a column instead.
//
// The two derived ones are exact rather than approximate:
//   subtotal = total + discount, which is how the discount was applied in the first place,
//              so the three printed figures always reconcile;
//   count    = total / instalment, exact because shared/pricing.js builds the total AS
//              instalment x count (Task 6.8) rather than rounding the two separately.
//
// `row.paid_amount` must be the FIRST payment's amount — see confirmationView's separate
// payment query and instalmentPlan() below, which both depend on that meaning.
function buildReceipt(row, policyRow, { t, locale }) {
    const isTravel = policyRow.policy_type_id === TRAVEL_POLICY_TYPE_ID;
    const termUnit = basePriceTerm(policyRow.policy_type_id).unit;
    const term = isTravel
        ? daysBetween(row.start_date, row.end_date)
        : monthsBetween(row.start_date, row.end_date);

    const total = Number(row.calculated_price);
    const discount = Number(row.discount_amount);
    const paid = Number(row.paid_amount);

    // Travel is one payment and has no recurring figure to name (shared/pricing.js gives
    // it no `period` either), so these stay null and the view drops the row.
    const periodKey = periodLabelKey(row.payment_frequency);

    return {
        startDateLabel: formatDate(row.start_date, locale),
        endDateLabel: formatDate(row.end_date, locale),
        durationLabel: durationLabel(term, t, termUnit),
        showDiscount: discount > 0,
        subtotalLabel: formatAmd(total + discount, locale),
        discountPercent: Number(row.discount_percent),
        discountLabel: `−${formatAmd(discount, locale)}`,
        totalLabel: formatAmd(total, locale),
        periodLabel: isTravel ? null : t(periodKey),
        periodAmountLabel: isTravel ? null : formatAmd(paid, locale),
        periodCount: isTravel || paid <= 0 ? null : Math.round(total / paid),
        nextPaymentDateLabel: row.next_payment_date
            ? formatDate(row.next_payment_date, locale)
            : null,
    };
}

// How far through its instalments a purchase is — derived entirely from stored columns and
// the payment rows themselves, because D28 forbids re-pricing a committed purchase.
//
//   instalment      the FIRST payment's amount. docs/TRANSACTIONS.md §5 defines that as
//                   exactly one instalment (or the whole total where the term is a single
//                   payment), which is what makes the division below exact.
//   instalmentCount total / instalment. Exact, not approximate: Task 6.8 builds the total
//                   AS instalment × count rather than rounding the two independently.
//   paidCount       COMPLETED payments only. The seeded purchase 8 carries a refunded row,
//                   and counting a refund as money collected would be wrong.
//   amountDue       one instalment, but never more than the term has left to run. For
//                   engine-produced rows those are equal; the min() is what makes "we never
//                   charge past the total" true in code rather than true by assumption.
function instalmentPlan({ calculatedPrice, firstPaymentAmount, paidCount, sumPaid }) {
    const total = Number(calculatedPrice);
    const instalment = Number(firstPaymentAmount);

    if (!Number.isFinite(instalment) || instalment <= 0) {
        return { total, instalment: 0, instalmentCount: 0, paidCount, remaining: 0, amountDue: 0, sumPaid: Number(sumPaid) };
    }

    const instalmentCount = Math.max(1, Math.round(total / instalment));
    const remaining = Math.max(0, instalmentCount - paidCount);
    const amountDue = Math.max(0, Math.min(instalment, total - Number(sumPaid)));

    return { total, instalment, instalmentCount, paidCount, remaining, amountDue, sumPaid: Number(sumPaid) };
}

module.exports = {
    TRAVEL_POLICY_TYPE_ID,
    PAYMENT_METHOD_LABEL_KEYS,
    paymentMethodLabel,
    formatCardMask,
    fetchPolicy,
    policyView,
    periodLabelKey,
    buildReceipt,
    instalmentPlan,
};
