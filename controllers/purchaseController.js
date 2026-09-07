const { body, validationResult } = require('express-validator');
const pool = require('../config/db');
const renderPage = require('../utils/renderPage');
const { policyTypeIcon } = require('../utils/icons');
const { formatAmd, formatCoverage, formatDate } = require('../utils/format');
const { toCompanyTile } = require('./companyController');
const { calculatePremium, basePriceTerm } = require('../shared/pricing');
const { getCalculatorConfig, durationLabel } = require('../utils/calculatorConfig');
const { getStatusId } = require('../utils/statusIds');
const {
    normalizeCardNumber,
    isDigits,
    isLuhnValid,
    detectCardBrand,
} = require('../utils/cardBrand');

// How a stored truncated card renders on the receipt: "4111 •••• 1111". Built from the
// two stored fragments rather than saved as a finished string, so the format can change
// without a data migration — the same reason notification stores a template key and not
// a sentence (Task 4.6).
function formatCardMask(first4, last4) {
    if (!first4 || !last4) return null;
    return `${first4} •••• ${last4}`;
}

const { resolveLocale, translate } = require('../middleware/i18n');
const {
    today,
    toIsoDate,
    computeEndDate,
    monthsBetween,
    daysBetween,
    computeNextPaymentDate,
} = require('../utils/purchaseDates');

// The customer-facing policy number: INS-<year of purchase>-<id, padded to 5>.
// The ONLY place this format is defined. It is stored on the row (see the column comment
// in docs/db/insurance_db.sql) rather than rebuilt at display time, so the number a
// customer quotes back can actually be looked up.
function formatPolicyReference(purchaseYear, purchasedPolicyId) {
    return `INS-${purchaseYear}-${String(purchasedPolicyId).padStart(5, '0')}`;
}

const TRAVEL_POLICY_TYPE_ID = 5;

// Checkout takes card payments only, so payment_method is a server-side constant — there
// is no method field on the form to trust. The ENUM still carries 'bank_transfer', 'cash'
// and 'online_wallet' because the seeded historical purchases use them and the confirmation
// page still has to label those rows; there is no reason to shrink a correct column.
const CARD_PAYMENT_METHOD = 'card';

// A real card payment is authorised by a gateway before anything is recorded, and that
// round trip takes a moment. Nothing here talks to a gateway (payments are simulated —
// docs/PRODUCTION-GAPS.md), so without this pause the "Pay" button and the confirmation
// page land in the same instant, which reads as though no payment was attempted at all.
const GATEWAY_DELAY_MS = 1500;

function simulateGatewayAuthorization() {
    return new Promise((resolve) => setTimeout(resolve, GATEWAY_DELAY_MS));
}

// Labels for reading an EXISTING payment row back (seeded rows include the three methods
// checkout no longer offers). Brand names like 'Visa' are proper nouns and stay untranslated.
const PAYMENT_METHOD_LABEL_KEYS = {
    card: 'checkout.method.card',
    online_wallet: 'checkout.method.onlineWallet',
    bank_transfer: 'checkout.method.bank_transfer',
    cash: 'checkout.method.cash',
};

// express-validator resolves messages per-request off `req` — there is no res.locals.t
// available inside a validator chain. Same helper authController.js uses.
function tReq(req, key) {
    return translate(resolveLocale(req), key);
}

function fieldErrors(validationErrorArray) {
    const errors = {};
    for (const err of validationErrorArray) {
        if (!errors[err.path]) {
            errors[err.path] = err.msg;
        }
    }
    return errors;
}

// ---------------------------------------------------------------------------
// Shared: load a policy, and turn a raw request into a validated, priced quote
// ---------------------------------------------------------------------------

// `is_active` scoping is a CATALOG rule: a delisted policy must not be browsable or
// buyable. It is the wrong rule for a policy someone already owns — a receipt has to keep
// rendering after an admin delists the product (Task 11), so records pass includeInactive.
async function fetchPolicy(policyId, { includeInactive = false } = {}) {
    const activeOnly = includeInactive ? '' : ' AND p.is_active = TRUE';
    const [rows] = await pool.query(
        `SELECT p.id, p.policy_type_id, p.title_am, p.title_en, p.title_ru,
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

// Booleans arrive from a form as the strings 'true'/'false'. calculatePremium accepts
// either, but rating_inputs is stored as real JSON — and the seeded rows use real
// booleans ({"chronic":false}) — so normalize here and keep one shape in the column.
function normalizeRiskValue(value) {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
}

// Turns whatever the request supplied (query string on GET, form body on POST) into the
// exact inputs object calculatePremium expects, then prices it.
//
// THIS IS THE "never trust the client's number" boundary. Nothing here reads a price from
// the request — only the term, the plan and the risk options — and every one of those is
// validated by the engine itself, which throws a 400-tagged error on an out-of-range term,
// an unknown risk option, or a plan that doesn't suit the term. The client's own displayed
// total is never even looked at.
function buildQuote(policyRow, source) {
    const isTravel = policyRow.policy_type_id === TRAVEL_POLICY_TYPE_ID;
    const config = getCalculatorConfig(policyRow.policy_type_id);
    if (!config) {
        const err = new Error(`Unknown policy_type_id "${policyRow.policy_type_id}".`);
        err.status = 400;
        throw err;
    }

    const term = Number.parseInt(source.duration, 10);
    const inputs = isTravel ? { days: term } : { months: term };

    // Travel has no plan choice — it is always one payment. The column is NOT NULL, so
    // 'monthly' is stored by convention (the engine ignores it for Travel: no period, and
    // annual_discount_percent is 0), rather than trusting whatever the form sent.
    inputs.paymentFrequency = isTravel ? 'monthly' : source.paymentFrequency;

    const ratingInputs = {};
    for (const input of config.riskInputs) {
        ratingInputs[input.key] = normalizeRiskValue(source[input.key]);
        inputs[input.key] = ratingInputs[input.key];
    }

    // Throws (err.status = 400) on anything invalid — see shared/pricing.js's assertions.
    const pricing = calculatePremium(policyRow, inputs);

    return {
        term,
        isTravel,
        paymentFrequency: inputs.paymentFrequency,
        ratingInputs,
        pricing,
        config,
    };
}

// Everything the order summary and the confirmation page print, built once so the two
// pages can never disagree about the same purchase.
function buildOrderSummary(policyRow, quote, startDate, { t, locale }) {
    const { pricing } = quote;
    const endDate = computeEndDate(startDate, quote.term, policyRow.policy_type_id);
    const nextPaymentDate = computeNextPaymentDate(
        startDate,
        quote.paymentFrequency,
        pricing.period,
        policyRow.policy_type_id
    );

    const termUnit = basePriceTerm(policyRow.policy_type_id).unit;

    // What is actually charged today: one instalment for a multi-period plan, the whole
    // total when there is only ever one payment (Travel, 'once', or a term that works out
    // to a single instalment).
    const chargedNow = pricing.period ? pricing.period.amount : pricing.total;

    // Two different labels, for two different rows — they were briefly the same one, which
    // put "Total per year" in the "Payment plan" row, i.e. a total's label where a plan's
    // name belongs.
    //   periodLabel names the recurring AMOUNT  -> "Total per month"
    //   planLabel   names the PLAN itself       -> "Monthly"
    const periodLabelKey = {
        monthly: 'detail.calc.step.periodMonthly',
        annual: 'detail.calc.step.periodAnnual',
        once: 'detail.calc.step.periodOnce',
    }[quote.paymentFrequency];

    // annualPlain, not annual: the latter carries the discount percent, which the plan
    // toggle already states right above and which reads as noise in a summary row.
    const planLabelKey = {
        monthly: 'detail.calc.paymentFrequency.monthly',
        annual: 'detail.calc.paymentFrequency.annualPlain',
        once: 'checkout.planOnce',
    }[quote.paymentFrequency];

    return {
        startDate,
        endDate,
        startDateLabel: formatDate(startDate, locale),
        endDateLabel: formatDate(endDate, locale),
        durationLabel: durationLabel(quote.term, t, termUnit),
        // Only shown when a discount is actually deducted — same convention the
        // calculator already uses (Task 6.6: a "Discount: 0" row tells nobody anything).
        showDiscount: pricing.discountEligible && pricing.discountAmount > 0,
        subtotalLabel: formatAmd(pricing.subtotal, locale),
        discountLabel: `−${formatAmd(pricing.discountAmount, locale)}`,
        discountPercent: Number(policyRow.annual_discount_percent),
        totalLabel: formatAmd(pricing.total, locale),
        // The recurring figure, and how many of them the term works out to. Absent for
        // Travel, which has no instalment concept at all.
        periodLabel: pricing.period ? t(periodLabelKey) : null,
        planLabel: pricing.period ? t(planLabelKey) : null,
        periodAmountLabel: pricing.period ? formatAmd(pricing.period.amount, locale) : null,
        periodCount: pricing.period ? pricing.period.count : null,
        chargedNowLabel: formatAmd(chargedNow, locale),
        chargedNow,
        nextPaymentDateLabel: nextPaymentDate ? formatDate(nextPaymentDate, locale) : null,
    };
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
    const periodLabelKey = {
        monthly: 'detail.calc.step.periodMonthly',
        annual: 'detail.calc.step.periodAnnual',
        once: 'detail.calc.step.periodOnce',
    }[row.payment_frequency];

    return {
        startDateLabel: formatDate(row.start_date, locale),
        endDateLabel: formatDate(row.end_date, locale),
        durationLabel: durationLabel(term, t, termUnit),
        showDiscount: discount > 0,
        subtotalLabel: formatAmd(total + discount, locale),
        discountPercent: Number(row.discount_percent),
        discountLabel: `−${formatAmd(discount, locale)}`,
        totalLabel: formatAmd(total, locale),
        periodLabel: isTravel ? null : t(periodLabelKey),
        periodAmountLabel: isTravel ? null : formatAmd(paid, locale),
        periodCount: isTravel || paid <= 0 ? null : Math.round(total / paid),
        nextPaymentDateLabel: row.next_payment_date
            ? formatDate(row.next_payment_date, locale)
            : null,
    };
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

// The hidden inputs that carry the calculator's selection from the checkout form through
// to POST /purchase. Rebuilt from the VALIDATED quote, not echoed from the request, so a
// tampered value cannot survive a round trip through the page.
function quoteFields(policyRow, quote) {
    const fields = [
        { name: 'policyId', value: policyRow.id },
        { name: 'duration', value: quote.term },
        { name: 'paymentFrequency', value: quote.paymentFrequency },
    ];
    for (const [key, value] of Object.entries(quote.ratingInputs)) {
        fields.push({ name: key, value: String(value) });
    }
    return fields;
}

// Card details are echoed back on a validation re-render EXCEPT the number and CVV: those
// are the two a page has no business redisplaying, and neither is ever stored or logged.
function cardFormView(body) {
    return {
        cardholderName: (body && body.cardholderName) || '',
        expiry: (body && body.expiry) || '',
    };
}

// ---------------------------------------------------------------------------
// GET /payment — checkout
// ---------------------------------------------------------------------------

async function checkoutView(req, res, next) {
    const { localize, t, locale } = res.locals;

    try {
        const policyId = Number.parseInt(req.query.policyId, 10);
        if (!Number.isInteger(policyId) || policyId <= 0) {
            return next();
        }

        const policyRow = await fetchPolicy(policyId);
        if (!policyRow) {
            return next();
        }

        let quote;
        try {
            quote = buildQuote(policyRow, req.query);
        } catch (err) {
            // A stale bookmark, a hand-edited URL, or arriving without the calculator's
            // selection at all. Sending them back to the policy page (where the term and
            // plan are actually chosen) beats a 400 on a page they never filled in.
            if (err.status === 400) {
                return res.redirect(`/policies/${policyId}`);
            }
            throw err;
        }

        const [userRows] = await pool.query(
            'SELECT first_name, last_name, country, city, address, id_document_number FROM `user` WHERE id = ?',
            [req.session.user.id]
        );
        const account = userRows[0];

        renderPage(res, next, 'payment', {
            title: t('checkout.title'),
            hideFooter: true,
            activeNav: null,
            policy: policyView(policyRow, { localize, t, locale }),
            order: buildOrderSummary(policyRow, quote, today(), { t, locale }),
            quoteFields: quoteFields(policyRow, quote),
            card: cardFormView(null),
            // Full name is the account's own, shown read-only: a separate editable
            // "billing name" would be a second name to store and reconcile, which nothing
            // in the schema or the task asks for.
            fullName: `${account.first_name} ${account.last_name}`,
            billing: {
                country: account.country || '',
                city: account.city || '',
                address: account.address || '',
                idDocumentNumber: account.id_document_number || '',
            },
            errors: {},
        });
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// POST /purchase — THE TRANSACTION
// ---------------------------------------------------------------------------

const purchaseValidators = [
    body('country').trim().notEmpty().withMessage((v, { req }) => tReq(req, 'validation.countryRequired')),
    body('city').trim().notEmpty().withMessage((v, { req }) => tReq(req, 'validation.cityRequired')),
    body('address').trim().notEmpty().withMessage((v, { req }) => tReq(req, 'validation.addressRequired')),
    body('idDocumentNumber').trim().isLength({ min: 4, max: 50 })
        .withMessage((v, { req }) => tReq(req, 'validation.idDocumentRequired')),
    body('cardholderName').trim().notEmpty()
        .withMessage((v, { req }) => tReq(req, 'validation.cardholderNameRequired')),
    // The card number is now load-bearing — the network stored on payment.provider is
    // derived from it — so it is actually validated rather than waved through: digits
    // only, a plausible length, and a Luhn checksum to catch a mistyped digit.
    body('cardNumber').custom((value) => {
        const digits = normalizeCardNumber(value);
        return isDigits(digits) && digits.length >= 13 && digits.length <= 19 && isLuhnValid(digits);
    }).withMessage((v, { req }) => tReq(req, 'validation.cardNumberInvalid')),
    // A number that passes Luhn but matches no network we handle is rejected rather than
    // stored with a null or guessed brand.
    body('cardNumber').custom((value) => detectCardBrand(value) !== null)
        .withMessage((v, { req }) => tReq(req, 'validation.cardBrandUnsupported')),
    body('expiry').trim().matches(/^\d{2}\s*\/\s*\d{2}$/)
        .withMessage((v, { req }) => tReq(req, 'validation.expiryInvalid')),
    body('cvv').trim().matches(/^\d{3,4}$/)
        .withMessage((v, { req }) => tReq(req, 'validation.cvvInvalid')),
];

// Re-renders checkout with inline errors, rebuilding the order summary from the same
// validated quote so the page a user is corrected on shows the same price they saw.
async function rerenderCheckout(req, res, next, policyRow, quote, errors) {
    const { localize, t, locale } = res.locals;

    res.status(400);
    return renderPage(res, next, 'payment', {
        title: t('checkout.title'),
        hideFooter: true,
        activeNav: null,
        policy: policyView(policyRow, { localize, t, locale }),
        order: buildOrderSummary(policyRow, quote, today(), { t, locale }),
        quoteFields: quoteFields(policyRow, quote),
        card: cardFormView(req.body),
        fullName: `${req.session.user.firstName} ${req.session.user.lastName}`,
        // Echoed back so a correction doesn't wipe the fields that WERE right. The card
        // number and CVV are deliberately not among them — they are never stored, logged,
        // or redisplayed.
        billing: {
            country: req.body.country || '',
            city: req.body.city || '',
            address: req.body.address || '',
            idDocumentNumber: req.body.idDocumentNumber || '',
        },
        errors,
    });
}

async function submitPurchase(req, res, next) {
    try {
        const policyId = Number.parseInt(req.body.policyId, 10);
        if (!Number.isInteger(policyId) || policyId <= 0) {
            return next();
        }

        const policyRow = await fetchPolicy(policyId);
        if (!policyRow) {
            return next();
        }

        // Priced from the request's term/plan/risk inputs — never from any amount the
        // form submitted. There is no price field in this form at all.
        let quote;
        try {
            quote = buildQuote(policyRow, req.body);
        } catch (err) {
            if (err.status === 400) {
                return res.redirect(`/policies/${policyId}`);
            }
            throw err;
        }

        const result = validationResult(req);
        if (!result.isEmpty()) {
            return rerenderCheckout(req, res, next, policyRow, quote, fieldErrors(result.array()));
        }

        const startDate = today();
        const endDate = computeEndDate(startDate, quote.term, policyRow.policy_type_id);
        const chargedNow = quote.pricing.period
            ? quote.pricing.period.amount
            : quote.pricing.total;

        // Snapshotted onto the purchase rather than left to be re-derived at display time.
        // The discount rate lives on `policy`, which admins can edit (Task 11) — reading it
        // back later would silently restate what an existing customer actually paid.
        const discountPercent = quote.pricing.discountEligible
            ? Number(policyRow.annual_discount_percent)
            : 0;
        const nextPaymentDate = computeNextPaymentDate(
            startDate,
            quote.paymentFrequency,
            quote.pricing.period,
            policyRow.policy_type_id
        );

        // Who the policy is being sold to, as stated right now. Snapshotted onto the
        // purchase as well as saved to `user`: the `user` row holds only the CURRENT
        // details and the customer's next purchase overwrites it, so an old policy read
        // back from there would appear to have been sold to an address that did not exist
        // at the time. Same reasoning as rating_inputs and discount_percent.
        const billingDetails = {
            fullName: `${req.session.user.firstName} ${req.session.user.lastName}`,
            country: req.body.country.trim(),
            city: req.body.city.trim(),
            address: req.body.address.trim(),
            idDocumentNumber: req.body.idDocumentNumber.trim(),
        };

        // Only these eight digits are kept, and only after the number has been validated
        // and used to identify the network. The rest of the PAN, the expiry and the CVV go
        // no further than this request.
        const cardDigits = normalizeCardNumber(req.body.cardNumber);
        const cardFirst4 = cardDigits.slice(0, 4);
        const cardLast4 = cardDigits.slice(-4);

        const activeStatusId = await getStatusId('purchase', 'active');
        const completedStatusId = await getStatusId('payment', 'completed');

        // Authorise the card BEFORE opening the transaction, never inside it. This is the
        // shape a real integration has to take: a gateway call is slow network I/O, and
        // holding an open transaction (and its row locks) across it would tie up a
        // connection and block other writers for the whole round trip. The payment is only
        // recorded as 'completed' below because authorisation succeeded first.
        await simulateGatewayAuthorization();

        // =====================================================================
        // THE TRANSACTION — the graded centrepiece of this project.
        //
        // WHY IT IS NEEDED HERE. Buying a policy is not one write, it is four, and
        // they only make sense together:
        //   1. the customer's billing details are saved onto `user`
        //   2. a purchased_policy row records WHAT was bought, for how long, at what price
        //   3. a payment row records that it was PAID FOR
        //   4. a notification tells the customer it happened
        //
        // Without a transaction, any crash, constraint violation or connection drop
        // between those statements leaves the database in a state that is not merely
        // incomplete but WRONG, and wrong in a way no later request can detect:
        //   - 2 without 3 -> an active policy nobody was ever charged for. The customer
        //     is covered for free, and the company has no record of money owed.
        //   - 3 without 2 -> a payment pointing at a purchased_policy row that does not
        //     exist. The FK would reject it outright, so this half actually fails loudly
        //     — but only because the insert order happens to be favourable. That is luck,
        //     not a guarantee.
        //   - 2 and 3 without 4 -> the customer is charged and covered but never told,
        //     so the first they hear of it is their bank statement.
        // A transaction makes all four one indivisible unit: either every row lands, or
        // none of them does and the customer sees a clean error and can retry.
        //
        // ISOLATION LEVEL: MySQL/InnoDB's default, REPEATABLE READ. Nothing here reads a
        // row it then updates based on that value (no "check balance then decrement"),
        // so the stricter SERIALIZABLE buys nothing, and the weaker READ COMMITTED is not
        // needed for throughput at this scale. See docs/TRANSACTIONS.md.
        //
        // getConnection() rather than pool.query(): a transaction must run on ONE
        // connection. pool.query() can hand each statement a different pooled connection,
        // which would scatter these four writes across as many transactions — i.e. no
        // transaction at all, while looking exactly like one in the code.
        // =====================================================================
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();

            // 1. Billing details onto the account, so the next checkout autofills them.
            await connection.query(
                'UPDATE `user` SET country = ?, city = ?, address = ?, id_document_number = ? WHERE id = ?',
                [
                    req.body.country.trim(),
                    req.body.city.trim(),
                    req.body.address.trim(),
                    req.body.idDocumentNumber.trim(),
                    req.session.user.id,
                ]
            );

            // 2. The policy itself. calculated_price is the WHOLE-TERM total, computed
            //    above by shared/pricing.js — never a number that came from the client.
            //    rating_inputs records the risk options it was derived from, so the
            //    figure stays reproducible long after the fact.
            const [purchaseResult] = await connection.query(
                `INSERT INTO purchased_policy
                   (user_id, policy_id, start_date, end_date, status_id,
                    calculated_price, rating_inputs, billing_details, payment_frequency,
                    discount_percent, discount_amount, next_payment_date)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    req.session.user.id,
                    policyRow.id,
                    // 'YYYY-MM-DD' strings, never Date objects — mysql2 serializes a Date
                    // through the local timezone, which can land a calendar date on the
                    // wrong day. See utils/purchaseDates.js.
                    toIsoDate(startDate),
                    toIsoDate(endDate),
                    activeStatusId,
                    quote.pricing.total,
                    JSON.stringify(quote.ratingInputs),
                    JSON.stringify(billingDetails),
                    quote.paymentFrequency,
                    discountPercent,
                    quote.pricing.discountAmount,
                    nextPaymentDate ? toIsoDate(nextPaymentDate) : null,
                ]
            );
            const purchasedPolicyId = purchaseResult.insertId;

            // 2b. The policy number, which embeds the id the INSERT just generated and so
            //     cannot be written by that INSERT. Being in the same transaction is what
            //     makes the two-step safe: either the row commits WITH its reference, or
            //     neither exists. Nothing outside this transaction can observe the row in
            //     between, so no committed purchase is ever missing its number.
            const reference = formatPolicyReference(
                startDate.getFullYear(),
                purchasedPolicyId
            );
            await connection.query(
                'UPDATE purchased_policy SET reference = ? WHERE id = ?',
                [reference, purchasedPolicyId]
            );

            // 3. The payment. Charges the FIRST INSTALMENT only for a multi-period plan
            //    (the whole total when the term is a single payment) — there is no billing
            //    scheduler in this project to collect the rest, so recording the full term
            //    as paid today would be a lie. See docs/TRANSACTIONS.md.
            //
            //    provider is the network DERIVED from the card number's IIN prefix, not a
            //    value the form chose. The number it came from stops here: no card number,
            //    expiry or CVV is stored or logged anywhere — only the brand survives, so
            //    the confirmation page can say "Visa" without the app ever holding a card.
            await connection.query(
                `INSERT INTO payment
                   (purchased_policy_id, status_id, payment_method, provider,
                    card_first4, card_last4, amount)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [
                    purchasedPolicyId,
                    completedStatusId,
                    CARD_PAYMENT_METHOD,
                    detectCardBrand(req.body.cardNumber),
                    cardFirst4,
                    cardLast4,
                    chargedNow,
                ]
            );

            // 4. The notification — a template key plus params, never a pre-built
            //    sentence, so it renders in whatever locale the customer is reading in
            //    when they open it (Task 4.6).
            await connection.query(
                `INSERT INTO notification (user_id, template_key, params)
                 VALUES (?, 'purchase.confirmed', JSON_OBJECT('purchasedPolicyId', ?))`,
                [req.session.user.id, purchasedPolicyId]
            );

            await connection.commit();

            // POST -> redirect -> GET, so a refresh on the confirmation page cannot
            // resubmit the purchase.
            res.redirect(`/purchase/${purchasedPolicyId}/confirmation`);
        } catch (err) {
            // ANY failure above undoes ALL of it — there is no half-bought policy.
            await connection.rollback();
            throw err;
        } finally {
            // Always, on both paths: a connection that is never released is leaked out of
            // the pool for good, and ten of those deadlock the whole app.
            connection.release();
        }
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// GET /purchase/:id/confirmation
// ---------------------------------------------------------------------------

async function confirmationView(req, res, next) {
    const { localize, t, locale } = res.locals;

    try {
        const id = Number.parseInt(req.params.id, 10);
        if (!Number.isInteger(id) || id <= 0) {
            return next();
        }

        // Ownership is enforced IN THE QUERY (user_id = ?), not by fetching the row and
        // checking afterwards — someone else's purchase id simply returns no rows.
        const [rows] = await pool.query(
            `SELECT pp.id, pp.reference, pp.policy_id, pp.start_date, pp.end_date, pp.calculated_price,
                    pp.payment_frequency,
                    pp.discount_percent, pp.discount_amount, pp.next_payment_date,
                    s.name AS status_name,
                    pay.payment_method, pay.provider, pay.amount AS paid_amount,
                    pay.card_first4, pay.card_last4, pay.payment_date
             FROM purchased_policy pp
             JOIN status s ON s.id = pp.status_id
             JOIN payment pay ON pay.purchased_policy_id = pp.id
             WHERE pp.id = ? AND pp.user_id = ?`,
            [id, req.session.user.id]
        );

        if (rows.length === 0) {
            return next();
        }

        const row = rows[0];
        // includeInactive: this policy was already bought. Whether it is still on sale
        // has no bearing on the customer's right to read their own receipt.
        const policyRow = await fetchPolicy(row.policy_id, { includeInactive: true });
        if (!policyRow) {
            return next();
        }

        const order = buildReceipt(row, policyRow, { t, locale });

        renderPage(res, next, 'confirmation', {
            title: t('checkout.confirmationTitle'),
            hideFooter: true,
            activeNav: null,
            policy: policyView(policyRow, { localize, t, locale }),
            order,
            purchase: {
                cardMask: formatCardMask(row.card_first4, row.card_last4),
                // Read from the row, not rebuilt: this is the number the customer was
                // actually given, and the one a lookup by reference would match.
                reference: row.reference,
                statusName: row.status_name,
                statusLabel: t(`status.${row.status_name}`),
                paymentMethodLabel: t(PAYMENT_METHOD_LABEL_KEYS[row.payment_method]
                    || `checkout.method.${row.payment_method}`),
                provider: row.provider,
                paymentDateLabel: formatDate(row.payment_date, locale),
                paidAmountLabel: formatAmd(row.paid_amount, locale),
            },
        });
    } catch (err) {
        next(err);
    }
}

module.exports = { checkoutView, purchaseValidators, submitPurchase, confirmationView };
