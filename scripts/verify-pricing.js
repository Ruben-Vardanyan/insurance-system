// Runs the docs/BUILD_PLAN.md Task 6.2 worked examples through shared/pricing.js as a
// regression check. Fixture policies are the real seeded rows (docs/db/seed_data.sql) —
// only the fields calculatePremium actually reads. Run directly: node scripts/verify-pricing.js
const assert = require('assert');
const { calculatePremium } = require('../shared/pricing');

const policies = {
    autoStandard: { policy_type_id: 1, base_price: 45000, min_duration_days: 30, max_duration_days: 365 },
    familyHealth: { policy_type_id: 2, base_price: 85000, min_duration_days: 90, max_duration_days: 365 },
    lifeShield: { policy_type_id: 3, base_price: 75000, min_duration_days: 365, max_duration_days: 7305 },
    homePremium: { policy_type_id: 4, base_price: 95000, min_duration_days: 90, max_duration_days: 365 },
    travelerEurope: { policy_type_id: 5, base_price: 8000, min_duration_days: 7, max_duration_days: 90 },
    travelerGlobal: { policy_type_id: 5, base_price: 15000, min_duration_days: 7, max_duration_days: 180 },
};

function durationFactorOf(policy, inputs) {
    return calculatePremium(policy, inputs).steps.find((step) => step.type === 'duration').factor;
}

function run() {
    // docs/BUILD_PLAN.md Task 6.2 worked examples — must reproduce exactly
    assert.strictEqual(calculatePremium(policies.autoStandard, { days: 365, vehicleAgeBand: '4-10' }).total, 49530, 'Auto Standard');
    assert.strictEqual(calculatePremium(policies.familyHealth, { days: 365, ageBand: '31-45', chronic: false }).total, 83250, 'Family Health');
    assert.strictEqual(calculatePremium(policies.lifeShield, { days: 7305, ageBand: '31-45', smoker: false }).total, 1428480, 'Life Shield');
    assert.strictEqual(calculatePremium(policies.homePremium, { days: 365, buildingAge: '30+', securitySystem: true }).total, 99970, 'Home Premium');
    assert.strictEqual(calculatePremium(policies.travelerEurope, { days: 14, travellerAge: 'under65' }).total, 13700, 'Traveler Europe');

    // bonus regression check — Task 6.4's reprice table row 10, crosses the 90-day travel-band edge
    assert.strictEqual(calculatePremium(policies.travelerGlobal, { days: 92, travellerAge: 'under65' }).total, 77500, 'Traveler Global');

    // Both sides of every travel band edge. The worked examples only exercise 14 and 92
    // days, so an off-by-one anywhere else in TRAVEL_BANDS would otherwise survive a refactor.
    const bandEdges = [
        [7, 1.0], [8, 1.4], [14, 1.4], [15, 2.0], [30, 2.0], [31, 3.0],
        [60, 3.0], [61, 4.0], [90, 4.0], [91, 5.0], [180, 5.0],
    ];
    for (const [days, factor] of bandEdges) {
        assert.strictEqual(
            durationFactorOf(policies.travelerGlobal, { days, travellerAge: 'under65' }),
            factor,
            `travel band factor at ${days} days`
        );
    }

    // The long-term discount threshold is >= 180, not > 180. No worked example sits near
    // the boundary, so without these an off-by-one would pass the whole suite.
    assert.strictEqual(calculatePremium(policies.autoStandard, { days: 179, vehicleAgeBand: '11+' }).discountEligible, false, '179 days must not qualify for the discount');
    assert.strictEqual(calculatePremium(policies.autoStandard, { days: 180, vehicleAgeBand: '11+' }).discountEligible, true, '180 days must qualify for the discount');
    assert.strictEqual(calculatePremium(policies.autoStandard, { days: 179, vehicleAgeBand: '11+' }).total, 24570, '179 days total');
    assert.strictEqual(calculatePremium(policies.autoStandard, { days: 180, vehicleAgeBand: '11+' }).total, 23580, '180 days total');

    // The threshold exists to be reachable by every type. Travel's longest term anywhere
    // is Ճամփորդ Գլոբալ's 180 days, so at the old 182 the discount was structurally
    // unreachable for the whole type -- the reason the threshold moved. Asserted so a
    // later change to either number cannot quietly restore that.
    assert.strictEqual(
        calculatePremium(policies.travelerGlobal, { days: 180, travellerAge: 'under65' }).discountEligible,
        true,
        "travel's longest term must qualify for the discount"
    );

    // validation must reject outright, never silently clamp or default to 1.00
    assert.throws(() => calculatePremium(policies.autoStandard, { days: 20, vehicleAgeBand: '4-10' }), 'duration below min_duration_days must reject');
    assert.throws(() => calculatePremium(policies.autoStandard, { days: 400, vehicleAgeBand: '4-10' }), 'duration above max_duration_days must reject');
    assert.throws(() => calculatePremium(policies.autoStandard, { days: 365, vehicleAgeBand: 'vintage' }), 'unknown risk option must reject');
    assert.throws(() => calculatePremium(policies.autoStandard, { days: 365 }), 'missing risk input must reject');

    // an unrecognized policy type must reject, not price with no risk factors at all
    const untyped = { base_price: 45000, min_duration_days: 30, max_duration_days: 365 };
    assert.throws(() => calculatePremium({ ...untyped, policy_type_id: 99 }, { days: 365 }), 'unknown policy_type_id must reject');
    assert.throws(() => calculatePremium(untyped, { days: 365 }), 'missing policy_type_id must reject');
}

try {
    run();
    console.log('shared/pricing.js: all assertions passed');
} catch (err) {
    console.error(`verify:pricing failed: ${err.message}`);
    process.exit(1);
}
