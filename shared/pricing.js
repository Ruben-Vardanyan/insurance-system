// shared/pricing.js
//
// The premium formula, in one place. Node requires this file directly; Task 6.3 serves
// the same file to the browser (no bundler in this stack) so the calculator preview and
// the server's authoritative price are always computed by the exact same code — see
// docs/BUILD_PLAN.md Task 6.2.
//
// FORMULA (exact order — do not reorder):
//   subtotal = base_price x durationFactor(days, type) x product(risk factors)
//   discount = subtotal x 0.05        only when days >= 180
//   total    = round10(subtotal + 2500 - discount)
// round10 is applied ONCE, at the very end. Never round intermediate factors.

const PROCESSING_FEE = 2500;
const LONG_TERM_DISCOUNT_RATE = 0.05;
// 180, not the 182 the original spec gave. At 182 the discount was unreachable for one
// whole policy type: Travel's longest term anywhere is Ճամփորդ Գլոբալ's 180 days, so no
// travel policy could ever qualify, by two days. 180 is still "about six months" and now
// sits just below the 182-day rung the Auto/Health/Property ladders offer, so that rung
// is comfortably inside the discount rather than sitting exactly on its boundary.
// Changing it repriced nothing already sold -- no seeded purchase has a term in
// [180, 182) -- see docs/BUILD_PLAN.md Task 6.2.
const LONG_TERM_THRESHOLD_DAYS = 180;
const PRO_RATA_BASIS_DAYS = 365;

// Travel is banded, not pro-rata: 8,000 x 14/365 would be 307 ֏ for a two-week trip.
// base_price for Travel is the price of the MINIMUM trip length instead.
const TRAVEL_POLICY_TYPE_ID = 5;
const TRAVEL_BANDS = [
    { max: 7, factor: 1.0 },
    { max: 14, factor: 1.4 },
    { max: 30, factor: 2.0 },
    { max: 60, factor: 3.0 },
    { max: 90, factor: 4.0 },
    { max: 180, factor: 5.0 },
];

// Risk factors, keyed by policy_type_id — same convention as utils/icons.js's
// POLICY_TYPE_ICONS. A risk input must never re-price something already baked into
// base_price (coverage, family size, region) — see docs/BUILD_PLAN.md Task 6.2.
const RISK_FACTORS = {
    1: { // Ավտո / Auto — newer vehicles cost MORE: comprehensive cover, higher replacement value
        vehicleAgeBand: { '0-3': 1.20, '4-10': 1.10, '11+': 1.00 },
    },
    2: { // Առողջություն / Health
        ageBand: { '18-30': 0.90, '31-45': 1.00, '46-60': 1.40, '60+': 1.90 },
        chronic: { false: 1.00, true: 1.35 },
    },
    3: { // Կյանք / Life
        ageBand: { '18-30': 0.70, '31-45': 1.00, '46-60': 1.80, '60+': 3.00 },
        smoker: { false: 1.00, true: 1.50 },
    },
    4: { // Գույք / Property
        buildingAge: { '<10': 0.90, '10-30': 1.00, '30+': 1.20 },
        securitySystem: { true: 0.90, false: 1.00 },
    },
    5: { // Ճամփորդություն / Travel
        travellerAge: { under65: 1.00, '65+': 1.60 },
    },
};

function round10(x) {
    return Math.round(x / 10) * 10;
}

function validationError(message) {
    const err = new Error(message);
    err.status = 400;
    return err;
}

function assertDuration(policy, days) {
    if (typeof days !== 'number' || !Number.isFinite(days)) {
        throw validationError('Duration (days) must be a number.');
    }
    if (days < policy.min_duration_days || days > policy.max_duration_days) {
        throw validationError(
            `Duration must be between ${policy.min_duration_days} and ${policy.max_duration_days} days.`
        );
    }
}

// Returns a descriptor, not just a number — Task 6.3's "Calculation details" panel needs
// to show the arithmetic ("365 / 365" or "14 days falls in the x1.4 band"), and this is
// the only place that knows which branch produced the factor.
function durationFactor(days, policyTypeId) {
    if (policyTypeId === TRAVEL_POLICY_TYPE_ID) {
        const band = TRAVEL_BANDS.find((b) => days <= b.max);
        if (!band) {
            throw validationError(`No travel band covers ${days} days.`);
        }
        return { factor: band.factor, proRata: false, bandMax: band.max };
    }
    return { factor: days / PRO_RATA_BASIS_DAYS, proRata: true, basis: PRO_RATA_BASIS_DAYS };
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

// calculatePremium(policy, inputs)
//   policy: { policy_type_id, base_price, min_duration_days, max_duration_days }
//   inputs: { days, ...riskFactorValues }  e.g. { days: 365, vehicleAgeBand: '4-10' }
//
// Returns a full breakdown, not just the total, so Task 6.3's step-by-step UI and Task 8's
// purchase flow read the exact same computation instead of re-deriving it separately.
// steps carries type tags/keys/numbers only — never English text, so this module stays
// locale-agnostic; Task 6.3 does the t() translation.
function calculatePremium(policy, inputs) {
    const days = inputs.days;
    assertDuration(policy, days);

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

    const dur = durationFactor(days, policy.policy_type_id);
    running *= dur.factor;
    steps.push({ type: 'duration', days, ...dur, running });

    for (const key of Object.keys(factorDefs)) {
        const { factor, option } = resolveRiskFactor(key, factorDefs[key], inputs);
        running *= factor;
        steps.push({ type: 'risk', key, option, factor, running });
    }

    const subtotal = running;
    steps.push({ type: 'subtotal', value: subtotal });

    const afterFee = subtotal + PROCESSING_FEE;
    steps.push({ type: 'fee', value: PROCESSING_FEE, running: afterFee });

    const discountEligible = days >= LONG_TERM_THRESHOLD_DAYS;
    const discountAmount = discountEligible ? subtotal * LONG_TERM_DISCOUNT_RATE : 0;
    const afterDiscount = afterFee - discountAmount;
    steps.push({ type: 'discount', eligible: discountEligible, value: discountAmount, running: afterDiscount });

    const total = round10(afterDiscount);
    steps.push({ type: 'rounding', before: afterDiscount, after: total });

    return { total, subtotal, fee: PROCESSING_FEE, discountEligible, discountAmount, steps };
}

// What base_price is the price OF. Only this module knows which branch applies, and the
// UI must be able to say so: for the pro-rata types base_price is a full year, but for
// Travel it is the shortest band (TRAVEL_BANDS[0]), so labelling it "annual" everywhere
// was simply wrong. Derived from the same constants the factor itself uses, so the label
// cannot drift away from the arithmetic.
function basePriceTerm(policyTypeId) {
    if (policyTypeId === TRAVEL_POLICY_TYPE_ID) {
        return { days: TRAVEL_BANDS[0].max, banded: true };
    }
    return { days: PRO_RATA_BASIS_DAYS, banded: false };
}

// No bundler in this stack: Node requires this file (module.exports), and Task 6.3 serves
// the exact same file to the browser via a plain <script> tag (global assignment).
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { calculatePremium, basePriceTerm };
} else {
    window.calculatePremium = calculatePremium;
    window.basePriceTerm = basePriceTerm;
}
