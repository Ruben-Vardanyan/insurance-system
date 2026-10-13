// Per-policy_type_id metadata for rendering the premium calculator's <select> inputs.
// This does NOT duplicate shared/pricing.js's risk factor NUMBERS (those stay private to
// the pricing engine) — it only needs option VALUES and i18n label keys, so the numbers
// stay computed in exactly one place. The option values below must mirror
// shared/pricing.js's RISK_FACTORS keys exactly, or calculatePremium() rejects the
// selection outright (it never defaults an unrecognized option to 1.00 — see Task 6.2).
//
// Two values here deliberately differ from docs/wireframes/policy-detail-*.html's markup,
// which doesn't match the engine: Property's buildingAge uses '30+' (wireframe has '>30'),
// Travel's travellerAge uses '65+' (wireframe has '65plus'). The engine is the source of
// truth, not the wireframe copy.
//
// `defaultValue` on each input is the CHEAPEST option (Task 6.3: "defaults show the
// cheapest configuration") — it is not always the first or last option in the list, so it
// is named explicitly rather than inferred from array position (e.g. Property's cheapest
// security-system answer is 'true', which reads first, while Health's cheapest age band is
// '18-30'). Keep these in step with RISK_FACTORS in shared/pricing.js: when Auto's
// vehicle-age table was corrected so older cars cost more, the cheapest band moved from
// '11+' to '0-3' and this default had to move with it.

const CALCULATOR_CONFIG = {
    1: { // Auto
        riskInputs: [
            {
                key: 'vehicleAgeBand',
                labelKey: 'detail.calc.field.vehicleAgeBand',
                defaultValue: '0-3',
                options: [
                    { value: '0-3', labelKey: 'detail.calc.option.vehicleAgeBand.zeroToThree' },
                    { value: '4-10', labelKey: 'detail.calc.option.vehicleAgeBand.fourToTen' },
                    { value: '11+', labelKey: 'detail.calc.option.vehicleAgeBand.elevenPlus' },
                ],
            },
        ],
        durationLadder: [1, 3, 6, 12],
        defaultDuration: 12,
        hintKey: 'detail.calc.hint.auto',
    },
    2: { // Health
        riskInputs: [
            {
                key: 'ageBand',
                labelKey: 'detail.calc.field.ageBandHealth',
                defaultValue: '18-30',
                options: [
                    { value: '18-30', labelKey: 'detail.calc.option.ageBand.eighteenToThirty' },
                    { value: '31-45', labelKey: 'detail.calc.option.ageBand.thirtyOneToFortyFive' },
                    { value: '46-60', labelKey: 'detail.calc.option.ageBand.fortySixToSixty' },
                    { value: '60+', labelKey: 'detail.calc.option.ageBand.sixtyPlus' },
                ],
            },
            {
                key: 'chronic',
                labelKey: 'detail.calc.field.chronic',
                defaultValue: 'false',
                options: [
                    { value: 'false', labelKey: 'detail.calc.option.bool.no' },
                    { value: 'true', labelKey: 'detail.calc.option.bool.yes' },
                ],
            },
        ],
        durationLadder: [3, 6, 12],
        defaultDuration: 12,
        hintKey: 'detail.calc.hint.health',
    },
    3: { // Life
        riskInputs: [
            {
                key: 'ageBand',
                labelKey: 'detail.calc.field.ageBandLife',
                defaultValue: '18-30',
                options: [
                    { value: '18-30', labelKey: 'detail.calc.option.ageBand.eighteenToThirty' },
                    { value: '31-45', labelKey: 'detail.calc.option.ageBand.thirtyOneToFortyFive' },
                    { value: '46-60', labelKey: 'detail.calc.option.ageBand.fortySixToSixty' },
                    { value: '60+', labelKey: 'detail.calc.option.ageBand.sixtyPlus' },
                ],
            },
            {
                key: 'smoker',
                labelKey: 'detail.calc.field.smoker',
                defaultValue: 'false',
                options: [
                    { value: 'false', labelKey: 'detail.calc.option.bool.no' },
                    { value: 'true', labelKey: 'detail.calc.option.bool.yes' },
                ],
            },
        ],
        durationLadder: [12, 60, 120, 240],
        defaultDuration: 240,
        hintKey: 'detail.calc.hint.life',
    },
    4: { // Property
        riskInputs: [
            {
                key: 'buildingAge',
                labelKey: 'detail.calc.field.buildingAge',
                defaultValue: '<10',
                options: [
                    { value: '<10', labelKey: 'detail.calc.option.buildingAge.under10' },
                    { value: '10-30', labelKey: 'detail.calc.option.buildingAge.tenToThirty' },
                    { value: '30+', labelKey: 'detail.calc.option.buildingAge.thirtyPlus' },
                ],
            },
            {
                key: 'securitySystem',
                labelKey: 'detail.calc.field.securitySystem',
                defaultValue: 'true',
                options: [
                    { value: 'true', labelKey: 'detail.calc.option.bool.yes' },
                    { value: 'false', labelKey: 'detail.calc.option.bool.no' },
                ],
            },
        ],
        durationLadder: [3, 6, 12],
        defaultDuration: 12,
        hintKey: 'detail.calc.hint.property',
    },
    5: { // Travel
        riskInputs: [
            {
                key: 'travellerAge',
                labelKey: 'detail.calc.field.travellerAge',
                defaultValue: 'under65',
                options: [
                    { value: 'under65', labelKey: 'detail.calc.option.travellerAge.under65' },
                    { value: '65+', labelKey: 'detail.calc.option.travellerAge.sixtyFivePlus' },
                ],
            },
        ],
        // Travel is the one type still measured in DAYS: a trip is a number of days, not a
        // number of months, and shared/pricing.js prices it straight off the 7-day base
        // rate (base_price / 7 x days), so every rung here prices differently and the day
        // count the customer picks is the whole story. Both seeded travel purchases stay
        // expressible: row 3 is a 14-day trip and row 10 a 92-day one, inside Ճամփորդ
        // Գլոբալ's 180-day maximum.
        durationLadder: [7, 14, 30, 60, 90, 180],
        defaultDuration: 7,
        hintKey: 'detail.calc.hint.travel',
    },
};

// Month counts get a real label — 12 months is "1 year", not "12 months". Anything that
// divides evenly into years is named in years; everything else in months. Exact rungs the
// app ships get their own key so each locale can inflect the numeral properly; anything
// else falls back to the generic "{{n}} months" / "{{n}} years" templates.
const NAMED_MONTHS = { 1: 'month1', 3: 'months3', 6: 'months6' };
const NAMED_YEARS = { 1: 'year1', 5: 'years5', 10: 'years10', 20: 'years20' };

const MONTHS_PER_YEAR = 12;

// Two forms of every duration label, because Armenian inflects the noun when the term is
// used inside a phrase: the dropdown reads "1 տարի", but "Total for ..." has to read
// "1 տարվա համար", not "1 տարի համար". `form` picks the namespace — 'plain' for a label
// standing on its own, 'of' for one being read into a sentence. English and Russian carry
// the same text in both namespaces; the distinction costs them nothing and means neither
// this file nor the client has to know which languages inflect.
function namespaceFor(form) {
    return form === 'of' ? 'detail.calc.durationOf.' : 'detail.calc.duration.';
}

function monthsLabel(months, t, form) {
    const ns = namespaceFor(form);
    if (months % MONTHS_PER_YEAR === 0) {
        const years = months / MONTHS_PER_YEAR;
        const namedYear = NAMED_YEARS[years];
        return namedYear ? t(ns + namedYear) : t(ns + 'yearsN', { n: years });
    }
    const namedMonth = NAMED_MONTHS[months];
    return namedMonth ? t(ns + namedMonth) : t(ns + 'monthsN', { n: months });
}

// Travel terms are days; every other type's are months. The unit comes from
// shared/pricing.js's basePriceTerm() rather than being decided again here.
function durationLabel(value, t, unit, form) {
    return unit === 'days'
        ? t(namespaceFor(form) + 'days', { n: value })
        : monthsLabel(value, t, form);
}

function getCalculatorConfig(policyTypeId) {
    return CALCULATOR_CONFIG[policyTypeId] || null;
}

module.exports = { getCalculatorConfig, durationLabel };
