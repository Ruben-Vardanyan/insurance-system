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
// is named explicitly rather than inferred from array position (e.g. Auto's cheapest
// vehicle-age band is '11+', which reads last in the natural ascending-age order).

const CALCULATOR_CONFIG = {
    1: { // Auto
        riskInputs: [
            {
                key: 'vehicleAgeBand',
                labelKey: 'detail.calc.field.vehicleAgeBand',
                defaultValue: '11+',
                options: [
                    { value: '0-3', labelKey: 'detail.calc.option.vehicleAgeBand.zeroToThree' },
                    { value: '4-10', labelKey: 'detail.calc.option.vehicleAgeBand.fourToTen' },
                    { value: '11+', labelKey: 'detail.calc.option.vehicleAgeBand.elevenPlus' },
                ],
            },
        ],
        durationLadder: [30, 90, 182, 365],
        defaultDuration: 365,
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
        durationLadder: [90, 182, 365],
        defaultDuration: 365,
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
        durationLadder: [365, 1825, 3650, 7305],
        defaultDuration: 7305,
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
        durationLadder: [90, 182, 365],
        defaultDuration: 365,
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
        // One rung per travel band, set at that band's MAXIMUM. Travel is the only banded
        // type, so a rung landing inside a band prices identically to the rung above it:
        // the old 7/10/15/30/45/60/75/90 ladder billed 15 and 30 days the same (18,500),
        // 45 and 60 the same (26,500), and 75 and 90 the same (34,500) -- three pairs
        // where picking the shorter trip bought strictly less cover for the same money.
        // Taking the band maxima gives six rungs, six distinct prices, and no rung that
        // is beaten by another at equal cost. Mirrors TRAVEL_BANDS in shared/pricing.js;
        // if a band boundary moves there, move the matching rung here.
        // It also makes both seeded travel purchases expressible in the UI, which the old
        // ladder could not do: row 3 is a 14-day trip (no 14 rung existed) and row 10 is
        // 92 days in the <=180 band (the ladder stopped at 90, so Ճամփորդ Գլոբալ could
        // never reach the band its own max_duration_days allows).
        durationLadder: [7, 14, 30, 60, 90, 180],
        defaultDuration: 7,
        hintKey: 'detail.calc.hint.travel',
    },
};

// Named day-counts get a real duration label ("1 year", "6 months", ...); everything
// else falls back to the generic "{{n}} days" template — see locales/*.json's
// detail.calc.duration namespace.
const NAMED_DURATIONS = {
    182: 'detail.calc.duration.months6',
    365: 'detail.calc.duration.year1',
    1825: 'detail.calc.duration.years5',
    3650: 'detail.calc.duration.years10',
    7305: 'detail.calc.duration.years20',
};

function durationLabel(days, t) {
    const namedKey = NAMED_DURATIONS[days];
    return namedKey ? t(namedKey) : t('detail.calc.duration.days', { n: days });
}

function getCalculatorConfig(policyTypeId) {
    return CALCULATOR_CONFIG[policyTypeId] || null;
}

module.exports = { getCalculatorConfig, durationLabel };
