// shared/pricing.js
//
// The premium formula, in one place. Node requires this file directly; Task 6.3 serves
// the same file to the browser (no bundler in this stack) so the calculator preview and
// the server's authoritative price are always computed by the exact same code — see
// docs/BUILD_PLAN.md Task 6.2.
//
// TERM UNITS. A term is measured in whatever unit the product is actually sold in:
//   Non-Travel: whole CALENDAR MONTHS (inputs.months). base_price is a monthly price, so
//     "2 months" is two months of cover — 5 Sep to 5 Nov — regardless of whether those
//     months hold 28, 30 or 31 days. Day counts never enter into it; there is no
//     "30 days" option, only "1 month".
//   Travel: DAYS (inputs.days), priced per day off the 7-day base price — 60 days costs
//     base_price / 7 x 60, and runs 60 days from the start date.
//
// FORMULA (exact order — do not reorder):
//   subtotal = base_price x durationFactor(term, type) x product(risk factors)
//   discount = subtotal x (policy.annual_discount_percent / 100)   only when paying annually
//   periodAmount = roundDram((subtotal - discount) / periodCount)  -- non-Travel only
//   total    = periodAmount x periodCount                          -- the whole-period total
//            = roundDram(subtotal - discount)                      -- Travel only (one payment)
// roundDram (to the whole dram) is applied ONCE, to the figure the customer is actually
// charged: the instalment. It used to round to the nearest 10 ֏, which over a long term
// added up to a visible gap — 240 payments of 289,125 rounded to 289,130 made a
// 69,390,000 term cost 69,391,200.
// The term total is then what those instalments sum to, so the two always reconcile.
// There is no service/processing fee (Task 6 amendment: removed outright, not zeroed).
//
// base_price is a MONTHLY figure for every type except Travel (Task 6 amendment: it used
// to be annual, which made long terms — a 20-year Life policy — price as one unpayable
// lump sum). Travel is unchanged: base_price is the price of the shortest trip band, and
// a Travel policy is always paid in full, once, with no monthly/annual choice and no
// discount (its annual_discount_percent is always 0 in the DB).
//
// paymentFrequency is 'monthly', 'annual', or 'once', but not every value is valid for
// every term: 'annual' (one payment per year) needs a term of at least a year, and 'once'
// (the whole term in a single payment) is its counterpart for anything shorter than that
// — a term under a year is either paid off monthly or in one go, never "annually" once.
// Paying a multi-year term in a single lump sum is exactly the bug this module was fixed
// to avoid, so 'once' on a 1-year-or-longer term is rejected, not merely discouraged.

const PRO_RATA_BASIS_DAYS = 365;
const MONTHS_PER_YEAR = 12;

// Travel is sold by the day, not the month: base_price buys TRAVEL_BASE_DAYS of cover and
// a trip is priced straight off that day rate (60 days = base_price / 7 x 60). This
// replaced a six-step band table, which priced a 60-day trip and a 31-day trip within 3%
// of each other and made the day count the customer picked mostly cosmetic.
const TRAVEL_POLICY_TYPE_ID = 5;
const TRAVEL_BASE_DAYS = 7;

// Risk factors, keyed by policy_type_id — same convention as utils/icons.js's
// POLICY_TYPE_ICONS. A risk input must never re-price something already baked into
// base_price (coverage, family size, region) — see docs/BUILD_PLAN.md Task 6.2.
//
// No factor anywhere is below 1.00 (Task 6 amendment): a risk-factor row must only ever
// ADD to the base price, never subtract from it, so the "additive" breakdown never shows a
// risk-adjustment line as a discount. Health's ageBand, Life's ageBand, and Property's
// buildingAge/securitySystem originally had a cheapest option below 1.00 (e.g. Health
// 18-30 at 0.90) — each such group is rescaled by dividing every option by that group's
// own original minimum, so the cheapest option becomes exactly 1.00 and every other option
// keeps the exact same relative spacing it always had (a 60+ Health customer still pays
// 1.90/0.90 ≈ 2.11x what an 18-30 customer pays -- the RATIO is unchanged, only the
// reference point moved). This reprices every option above the old cheapest one; see
// docs/BUILD_PLAN.md's Task 6 amendment for the reprice this required.
const RISK_FACTORS = {
    1: { // Ավտո / Auto — older vehicles cost MORE. They break down and crash more, parts for
         // an 11-year-old car are harder to source here, and the repair-to-value ratio makes
         // a write-off likelier. (This was inverted until Task 6.10: the table priced a
         // brand-new car at 1.20 and an 11-year-old one at 1.00, which is backwards for the
         // Armenian market.)
        vehicleAgeBand: { '0-3': 1.00, '4-10': 1.10, '11+': 1.20 },
    },
    2: { // Առողջություն / Health -- ageBand rescaled from {0.90, 1.00, 1.40, 1.90}
        ageBand: { '18-30': 1.00, '31-45': 1.11, '46-60': 1.56, '60+': 2.11 },
        chronic: { false: 1.00, true: 1.35 },
    },
    3: { // Կյանք / Life -- ageBand rescaled from {0.70, 1.00, 1.80, 3.00}
        ageBand: { '18-30': 1.00, '31-45': 1.43, '46-60': 2.57, '60+': 4.29 },
        smoker: { false: 1.00, true: 1.50 },
    },
    4: { // Գույք / Property -- buildingAge rescaled from {0.90, 1.00, 1.20};
         // securitySystem rescaled from {true: 0.90, false: 1.00}
        buildingAge: { '<10': 1.00, '10-30': 1.11, '30+': 1.33 },
        securitySystem: { true: 1.00, false: 1.11 },
    },
    5: { // Ճամփորդություն / Travel
        travellerAge: { under65: 1.00, '65+': 1.60 },
    },
};

const PAYMENT_FREQUENCIES = ['monthly', 'annual', 'once'];

// To the nearest whole dram. toFixed(6) first, so float noise like 289124.99999999997 is
// treated as the 289125 it stands for and not rounded the wrong way.
function roundDram(x) {
    return Math.round(Number(x.toFixed(6)));
}

function validationError(message) {
    const err = new Error(message);
    err.status = 400;
    return err;
}

// The DB still stores the sellable range as min/max_duration_days, because a day range is
// the one form that describes both kinds of product. For the month-priced types that range
// is read as months; 365/12 is the only conversion used, and it lands every seeded bound on
// a clean figure (30 -> 1, 90 -> 3, 365 -> 12, 3650 -> 120, 7305 -> 240).
function monthsFromDays(days) {
    return Math.max(1, Math.round((Number(days) / PRO_RATA_BASIS_DAYS) * MONTHS_PER_YEAR));
}

function monthRangeOf(policy) {
    return {
        min: monthsFromDays(policy.min_duration_days),
        max: monthsFromDays(policy.max_duration_days),
    };
}

function assertWholeUnit(value, unit) {
    if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value) || value < 1) {
        throw validationError(`Duration (${unit}) must be a whole number of at least 1.`);
    }
}

function assertTravelDays(policy, days) {
    assertWholeUnit(days, 'days');
    if (days < policy.min_duration_days || days > policy.max_duration_days) {
        throw validationError(
            `Duration must be between ${policy.min_duration_days} and ${policy.max_duration_days} days.`
        );
    }
}

function assertMonths(policy, months) {
    assertWholeUnit(months, 'months');
    const range = monthRangeOf(policy);
    if (months < range.min || months > range.max) {
        throw validationError(`Duration must be between ${range.min} and ${range.max} months.`);
    }
}

function assertPaymentFrequency(paymentFrequency) {
    if (!PAYMENT_FREQUENCIES.includes(paymentFrequency)) {
        throw validationError(`paymentFrequency must be one of ${PAYMENT_FREQUENCIES.join(', ')}.`);
    }
}

// 'annual' (one payment per year) only makes sense once the term IS at least a year;
// 'once' (the whole term in a single payment) is its counterpart for anything shorter --
// paying a 20-year term in one shot is exactly the bug this module was fixed to avoid, so
// it is rejected the same way an out-of-range duration is, not left to the UI to prevent.
function assertPaymentFrequencyForTerm(months, paymentFrequency) {
    if (paymentFrequency === 'annual' && months < MONTHS_PER_YEAR) {
        throw validationError('The annual plan requires a term of at least 1 year (12 months).');
    }
    if (paymentFrequency === 'once' && months >= MONTHS_PER_YEAR) {
        throw validationError('Paying in full is only available for terms under 1 year -- choose monthly or annual instead.');
    }
}

// Travel is one payment for the whole trip, so 'once' is the only plan that describes it.
// It used to accept anything (and the app sent 'monthly' by convention), which put a
// false 'monthly' into purchased_policy.payment_frequency for every Travel sale.
function assertTravelPaymentFrequency(paymentFrequency) {
    if (paymentFrequency !== 'once') {
        throw validationError("Travel is always paid in full -- paymentFrequency must be 'once'.");
    }
}

// Returns a descriptor, not just a number — Task 6.3's "Calculation details" panel needs
// to show the arithmetic ("12 months", "60 days ÷ 7"), and this is the only place that
// knows which branch produced the factor.
//   term is MONTHS for the month-priced types and DAYS for Travel.
function durationFactor(term, policyTypeId) {
    if (policyTypeId === TRAVEL_POLICY_TYPE_ID) {
        return {
            factor: term / TRAVEL_BASE_DAYS,
            perDay: true,
            days: term,
            baseDays: TRAVEL_BASE_DAYS,
        };
    }
    // base_price IS the month, so the multiplier is simply the number of months bought.
    return { factor: term, monthly: true, months: term };
}

// Never defaults an unrecognized or missing option to 1.00 — every risk input must be
// explicit and valid, or the calculation is rejected outright.
function resolveRiskFactor(key, optionMap, inputs) {
    if (!Object.prototype.hasOwnProperty.call(inputs, key)) {
        throw validationError(`Missing required input "${key}".`);
    }
    const value = inputs[key];
    const lookupKey = typeof value === 'boolean' ? String(value) : value;
    if (!Object.prototype.hasOwnProperty.call(optionMap, lookupKey)) {
        throw validationError(`Invalid value "${value}" for "${key}".`);
    }
    return { factor: optionMap[lookupKey], option: value };
}

// The number of payments a term of this many MONTHS works out to under the given plan.
// 'once' is always exactly 1, by definition. Travel never gets here — it has no recurring
// payment at all.
function periodCount(months, frequency) {
    if (frequency === 'once') {
        return 1;
    }
    if (frequency === 'monthly') {
        // The term IS a month count, so "12 months of cover" and "12 monthly payments" are
        // the same number by construction -- they cannot drift apart.
        return months;
    }
    return Math.max(1, Math.round(months / MONTHS_PER_YEAR));
}

// calculatePremium(policy, inputs)
//   policy: { policy_type_id, base_price, min_duration_days, max_duration_days,
//             annual_discount_percent }
//   inputs: { months | days, paymentFrequency, ...riskFactorValues }
//     Term unit follows the product: Travel takes `days`, every other type takes `months`.
//     Passing the wrong one is rejected rather than guessed at.
//     paymentFrequency is required for every type. Travel must pass 'once' — it is always
//     one payment, and the UI never shows it a choice. For the month-priced types,
//     'annual' requires months >= 12; 'once' requires months < 12.
//
// Returns a full breakdown, not just the total, so Task 6.3's step-by-step UI and Task 8's
// purchase flow read the exact same computation instead of re-deriving it separately.
// steps carries type tags/keys/numbers only — never English text, so this module stays
// locale-agnostic; Task 6.3 does the t() translation.
function calculatePremium(policy, inputs) {
    const isTravel = policy.policy_type_id === TRAVEL_POLICY_TYPE_ID;
    const term = isTravel ? inputs.days : inputs.months;

    if (isTravel) {
        assertTravelDays(policy, term);
    } else {
        assertMonths(policy, term);
    }
    assertPaymentFrequency(inputs.paymentFrequency);
    if (isTravel) {
        assertTravelPaymentFrequency(inputs.paymentFrequency);
    } else {
        assertPaymentFrequencyForTerm(term, inputs.paymentFrequency);
    }

    // An unrecognized (or absent) policy_type_id must not quietly price the policy with no
    // risk factors at all — that is a larger silent default than the 1.00 fallback the spec
    // already bans for a single unknown option.
    const factorDefs = RISK_FACTORS[policy.policy_type_id];
    if (!factorDefs) {
        throw validationError(`Unknown policy_type_id "${policy.policy_type_id}".`);
    }

    const steps = [];
    const basePrice = Number(policy.base_price);
    let running = basePrice;
    steps.push({ type: 'base', value: basePrice });

    const dur = durationFactor(term, policy.policy_type_id);
    running *= dur.factor;
    steps.push({ type: 'duration', ...dur, running });

    for (const key of Object.keys(factorDefs)) {
        const { factor, option } = resolveRiskFactor(key, factorDefs[key], inputs);
        running *= factor;
        steps.push({ type: 'risk', key, option, factor, running });
    }

    const subtotal = running;
    steps.push({ type: 'subtotal', value: subtotal });

    const discountPercent = Number(policy.annual_discount_percent) || 0;
    const discountEligible = inputs.paymentFrequency === 'annual' && discountPercent > 0;
    const discountAmount = discountEligible ? subtotal * (discountPercent / 100) : 0;
    const afterDiscount = subtotal - discountAmount;
    steps.push({
        type: 'discount',
        eligible: discountEligible,
        percent: discountPercent,
        value: discountAmount,
        running: afterDiscount,
    });

    // Travel is paid in full, once — there is no recurring "per period" figure distinct
    // from the whole-period total, so it's simply omitted rather than set to a redundant
    // count of 1.
    //
    // For everything else the INSTALMENT is the number that gets rounded, and the
    // whole-period total is what those instalments actually add up to. Rounding the two
    // independently (rounding the term price, and rounding the term price / count) let
    // the panel print two figures that didn't reconcile: 240 monthly payments of 75,050
    // came to 330 ֏ less than the 18,012,330 shown as the 20-year total. A customer is
    // charged the instalment, so the instalment is the source of truth.
    let period = null;
    let total;
    if (isTravel) {
        total = roundDram(afterDiscount);
    } else {
        // With no fee to hold back, this is the same formula for every frequency --
        // 'once' is simply the count-1 case, not a special one.
        const count = periodCount(term, inputs.paymentFrequency);
        const amount = roundDram(afterDiscount / count);
        total = amount * count;
        period = { frequency: inputs.paymentFrequency, count, amount };
    }

    steps.push({ type: 'rounding', before: afterDiscount, after: total });

    const result = { total, subtotal, discountEligible, discountAmount, steps };
    if (period) {
        result.period = period;
        steps.push({ type: 'period', ...period });
    }

    return result;
}

// What base_price is the price OF, and therefore what unit the term is quoted in. Only
// this module knows which branch applies and the UI must be able to say so: for the
// month-priced types base_price is one MONTH; for Travel it buys TRAVEL_BASE_DAYS of
// cover. Derived from the same constants the factor itself uses, so the label cannot drift
// away from the arithmetic.
function basePriceTerm(policyTypeId) {
    if (policyTypeId === TRAVEL_POLICY_TYPE_ID) {
        return { unit: 'days', perDays: TRAVEL_BASE_DAYS };
    }
    return { unit: 'months', monthly: true };
}

// No bundler in this stack: Node requires this file (module.exports), and Task 6.3 serves
// the exact same file to the browser via a plain <script> tag (global assignment).
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { calculatePremium, basePriceTerm, monthRangeOf, monthsFromDays };
} else {
    window.calculatePremium = calculatePremium;
    window.basePriceTerm = basePriceTerm;
    window.monthRangeOf = monthRangeOf;
}
