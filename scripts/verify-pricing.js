// Regression check for shared/pricing.js's Task 6 pricing formula (base_price monthly, no
// service fee, DB-driven annual_discount_percent, terms in whole months except Travel which
// is sold by the day). Fixture policies mirror the real seeded rows (docs/db/seed_data.sql)
// — only the fields calculatePremium actually reads.
// Run directly: node scripts/verify-pricing.js
const assert = require('assert');
const { calculatePremium, basePriceTerm, monthRangeOf } = require('../shared/pricing');

const policies = {
    autoStandard: { policy_type_id: 1, base_price: 45000, min_duration_days: 30, max_duration_days: 365, annual_discount_percent: 9 },
    familyHealth: { policy_type_id: 2, base_price: 85000, min_duration_days: 90, max_duration_days: 365, annual_discount_percent: 9 },
    lifeShield: { policy_type_id: 3, base_price: 75000, min_duration_days: 365, max_duration_days: 7305, annual_discount_percent: 9 },
    termLife: { policy_type_id: 3, base_price: 40000, min_duration_days: 365, max_duration_days: 3650, annual_discount_percent: 9 },
    homePremium: { policy_type_id: 4, base_price: 95000, min_duration_days: 90, max_duration_days: 365, annual_discount_percent: 9 },
    travelerEurope: { policy_type_id: 5, base_price: 8000, min_duration_days: 7, max_duration_days: 90, annual_discount_percent: 0 },
    travelerGlobal: { policy_type_id: 5, base_price: 15000, min_duration_days: 7, max_duration_days: 180, annual_discount_percent: 0 },
};

function run() {
    // Worked examples (docs/db/seed_data.sql, monthly plan, no discount) — must reproduce
    // exactly. Month-priced types take `months`; Travel takes `days`.
    assert.strictEqual(calculatePremium(policies.autoStandard, { months: 12, paymentFrequency: 'monthly', vehicleAgeBand: '4-10' }).total, 594000, 'Auto Standard, 12 months');
    assert.strictEqual(calculatePremium(policies.familyHealth, { months: 12, paymentFrequency: 'monthly', ageBand: '31-45', chronic: false }).total, 1132200, 'Family Health, 12 months');
    assert.strictEqual(calculatePremium(policies.lifeShield, { months: 240, paymentFrequency: 'monthly', ageBand: '31-45', smoker: false }).total, 25740000, 'Life Shield, 240 months');
    assert.strictEqual(calculatePremium(policies.homePremium, { months: 12, paymentFrequency: 'monthly', buildingAge: '30+', securitySystem: true }).total, 1516200, 'Home Premium, 12 months');

    // base_price is one MONTH: N months is exactly N x base_price x risk factors. No day
    // arithmetic is involved, so a month is a month whether it holds 28, 30 or 31 days.
    for (const months of [1, 3, 6, 12]) {
        const r = calculatePremium(policies.autoStandard, { months, paymentFrequency: 'monthly', vehicleAgeBand: '0-3' });
        assert.strictEqual(r.steps.find((s) => s.type === 'duration').factor, months, `${months} months must multiply by exactly ${months}`);
        assert.strictEqual(r.subtotal, 45000 * months, `${months} months must cost ${months} x the monthly base price`);
    }

    // TRAVEL is sold by the day, priced straight off the 7-day base rate: 60 days is
    // base_price / 7 x 60. No bands -- every extra day costs the same as the last.
    // Compared with a tolerance, not bit-for-bit: base x (days/7) and (base/7) x days are
    // the same arithmetic but associate differently in floating point.
    const closeEnough = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg} (got ${a}, want ${b})`);
    for (const days of [7, 14, 30, 60, 90]) {
        const r = calculatePremium(policies.travelerEurope, { days, paymentFrequency: 'once', travellerAge: 'under65' });
        closeEnough(r.subtotal, (8000 / 7) * days, `Travel ${days} days must be base/7 x ${days}`);
        assert.strictEqual(r.steps.find((s) => s.type === 'duration').factor, days / 7, `Travel ${days} days factor`);
    }
    // Twice the days is twice the price -- the property the old band table broke.
    const d30 = calculatePremium(policies.travelerEurope, { days: 30, paymentFrequency: 'once', travellerAge: 'under65' }).subtotal;
    const d60 = calculatePremium(policies.travelerEurope, { days: 60, paymentFrequency: 'once', travellerAge: 'under65' }).subtotal;
    assert.strictEqual(d60, d30 * 2, 'a 60-day trip must cost exactly twice a 30-day one');

    // The DB's day range converts to a month range for the month-priced types.
    assert.deepStrictEqual(monthRangeOf(policies.autoStandard), { min: 1, max: 12 }, 'Auto: 30-365 days is 1-12 months');
    assert.deepStrictEqual(monthRangeOf(policies.familyHealth), { min: 3, max: 12 }, 'Health: 90-365 days is 3-12 months');
    assert.deepStrictEqual(monthRangeOf(policies.lifeShield), { min: 12, max: 240 }, 'Life Shield: 365-7305 days is 12-240 months');
    assert.deepStrictEqual(monthRangeOf(policies.termLife), { min: 12, max: 120 }, 'Term Life: 365-3650 days is 12-120 months');

    // Which unit each type is quoted in.
    assert.strictEqual(basePriceTerm(1).unit, 'months', 'Auto is sold in months');
    assert.strictEqual(basePriceTerm(5).unit, 'days', 'Travel is sold in days');
    assert.strictEqual(basePriceTerm(5).perDays, 7, "Travel's base price buys 7 days");

    // No risk factor is ever below 1.00 -- a risk-adjustment row must only ever ADD to the
    // base price, never subtract from it (Health's ageBand, Life's ageBand, and Property's
    // buildingAge/securitySystem each used to have a cheapest option below 1.00).
    const cheapest = [
        ['Health', policies.familyHealth, { months: 12, paymentFrequency: 'monthly', ageBand: '18-30', chronic: false }],
        ['Life', policies.lifeShield, { months: 12, paymentFrequency: 'monthly', ageBand: '18-30', smoker: false }],
        ['Property', policies.homePremium, { months: 12, paymentFrequency: 'monthly', buildingAge: '<10', securitySystem: true }],
    ];
    for (const [name, policy, inputs] of cheapest) {
        assert.ok(
            calculatePremium(policy, inputs).steps.filter((s) => s.type === 'risk').every((s) => s.factor >= 1),
            `${name} risk factors must never go below 1.00`
        );
    }

    // Risk factors have to run the RIGHT WAY round. An older car is the bigger risk here --
    // it breaks down and crashes more, and parts are harder to source -- so it costs more,
    // not less. The table was inverted until Task 6.10 (a brand-new car priced at 1.20, an
    // 11-year-old one at 1.00), which is exactly the kind of mistake that reads as
    // plausible in a factor table and only shows up as a wrong quote.
    const byVehicleAge = ['0-3', '4-10', '11+'].map((vehicleAgeBand) =>
        calculatePremium(policies.autoStandard, { months: 12, paymentFrequency: 'monthly', vehicleAgeBand }).total);
    assert.ok(
        byVehicleAge[0] < byVehicleAge[1] && byVehicleAge[1] < byVehicleAge[2],
        `an older vehicle must cost more, not less (got ${byVehicleAge.join(' -> ')})`
    );
    // Same direction check for the other age-style factors, which all price risk upward.
    const byDriverAge = ['18-30', '31-45', '46-60', '60+'].map((ageBand) =>
        calculatePremium(policies.lifeShield, { months: 12, paymentFrequency: 'monthly', ageBand, smoker: false }).total);
    assert.ok(
        byDriverAge.every((v, i) => i === 0 || v > byDriverAge[i - 1]),
        `an older life-insurance customer must cost more (got ${byDriverAge.join(' -> ')})`
    );
    const byBuildingAge = ['<10', '10-30', '30+'].map((buildingAge) =>
        calculatePremium(policies.homePremium, { months: 12, paymentFrequency: 'monthly', buildingAge, securitySystem: true }).total);
    assert.ok(
        byBuildingAge.every((v, i) => i === 0 || v > byBuildingAge[i - 1]),
        `an older building must cost more (got ${byBuildingAge.join(' -> ')})`
    );
    // A security system can only ever make a property policy cheaper, never dearer.
    const withAlarm = calculatePremium(policies.homePremium, { months: 12, paymentFrequency: 'monthly', buildingAge: '<10', securitySystem: true }).total;
    const withoutAlarm = calculatePremium(policies.homePremium, { months: 12, paymentFrequency: 'monthly', buildingAge: '<10', securitySystem: false }).total;
    assert.ok(withAlarm < withoutAlarm, 'a security system must reduce the premium');

    // Annual payment applies the policy's own annual_discount_percent to the subtotal --
    // monthly payment never applies it, regardless of term length.
    const monthly = calculatePremium(policies.autoStandard, { months: 12, paymentFrequency: 'monthly', vehicleAgeBand: '0-3' });
    const annual = calculatePremium(policies.autoStandard, { months: 12, paymentFrequency: 'annual', vehicleAgeBand: '0-3' });
    assert.strictEqual(monthly.discountEligible, false, 'monthly plan is never discount-eligible');
    assert.strictEqual(monthly.discountAmount, 0, 'monthly plan discount must be 0');
    assert.strictEqual(annual.discountEligible, true, 'annual plan is discount-eligible when annual_discount_percent > 0');
    assert.strictEqual(annual.discountAmount, monthly.subtotal * 0.09, 'annual discount must be 9% of the subtotal');
    assert.ok(annual.total < monthly.total, 'annual total must be cheaper than monthly for the same term');

    // 'annual' requires a term of at least a year (12 months); 'once' is its counterpart
    // for anything shorter -- each rejected outright on the wrong side of that line.
    assert.throws(() => calculatePremium(policies.autoStandard, { months: 1, paymentFrequency: 'annual', vehicleAgeBand: '0-3' }), 'annual on a 1-month term must reject');
    assert.throws(() => calculatePremium(policies.autoStandard, { months: 6, paymentFrequency: 'annual', vehicleAgeBand: '0-3' }), 'annual just under a year must still reject');
    assert.throws(() => calculatePremium(policies.autoStandard, { months: 12, paymentFrequency: 'once', vehicleAgeBand: '0-3' }), 'once on a 1-year term must reject');
    assert.throws(() => calculatePremium(policies.lifeShield, { months: 240, paymentFrequency: 'once', ageBand: '31-45', smoker: false }), 'once on a 20-year term must reject');

    // Paying in full is exactly one payment and equals the whole-period total.
    const once = calculatePremium(policies.autoStandard, { months: 1, paymentFrequency: 'once', vehicleAgeBand: '0-3' });
    assert.strictEqual(once.period.count, 1, 'paying in full is exactly one payment');
    assert.strictEqual(once.period.amount, once.total, "paying in full's period amount equals the whole-period total");
    assert.strictEqual(once.discountEligible, false, 'paying in full never discounts');

    // A mid-length term still distinguishes monthly (several payments) from once (one).
    assert.strictEqual(calculatePremium(policies.autoStandard, { months: 6, paymentFrequency: 'monthly', vehicleAgeBand: '0-3' }).period.count, 6, '6 months paid monthly is 6 payments');
    assert.strictEqual(calculatePremium(policies.autoStandard, { months: 6, paymentFrequency: 'once', vehicleAgeBand: '0-3' }).period.count, 1, 'the same term paid in full is 1 payment');

    // The instalments must ADD UP to the whole-period total, exactly -- rounding the two
    // independently used to leave the panel printing figures that didn't reconcile.
    const reconcileCases = [
        ['Auto 12mo monthly', policies.autoStandard, { months: 12, paymentFrequency: 'monthly', vehicleAgeBand: '0-3' }],
        ['Auto 12mo annual', policies.autoStandard, { months: 12, paymentFrequency: 'annual', vehicleAgeBand: '0-3' }],
        ['Auto 6mo monthly', policies.autoStandard, { months: 6, paymentFrequency: 'monthly', vehicleAgeBand: '0-3' }],
        ['Auto 1mo once', policies.autoStandard, { months: 1, paymentFrequency: 'once', vehicleAgeBand: '0-3' }],
        ['Life 240mo monthly', policies.lifeShield, { months: 240, paymentFrequency: 'monthly', ageBand: '18-30', smoker: false }],
        ['Life 240mo annual', policies.lifeShield, { months: 240, paymentFrequency: 'annual', ageBand: '60+', smoker: true }],
        ['Health 12mo monthly', policies.familyHealth, { months: 12, paymentFrequency: 'monthly', ageBand: '46-60', chronic: true }],
    ];
    for (const [name, policy, inputs] of reconcileCases) {
        const r = calculatePremium(policy, inputs);
        assert.strictEqual(
            r.period.amount * r.period.count,
            r.total,
            `${name}: ${r.period.count} x ${r.period.amount} must equal the whole-period total ${r.total}`
        );
    }

    // A 20-year Life term pays out as 240 monthly payments or 20 annual payments -- never
    // one lump sum for the whole term.
    const lifeMonthly = calculatePremium(policies.lifeShield, { months: 240, paymentFrequency: 'monthly', ageBand: '31-45', smoker: false });
    const lifeAnnual = calculatePremium(policies.lifeShield, { months: 240, paymentFrequency: 'annual', ageBand: '31-45', smoker: false });
    assert.strictEqual(lifeMonthly.period.count, 240, '20-year term must be 240 monthly payments');
    assert.strictEqual(lifeAnnual.period.count, 20, '20-year term must be 20 annual payments');
    assert.ok(lifeMonthly.period.amount < 150000, 'a single monthly Life payment must be far below the whole-term total');

    // Instalments are rounded to the whole dram, not to 10 ֏. 75,000 x 240 x 2.57 x 1.5 is
    // 69,390,000, i.e. 240 x 289,125 exactly; rounding each payment to 289,130 used to add
    // 1,200 ֏ to the term.
    const lifeSmoker = calculatePremium(policies.lifeShield, { months: 240, paymentFrequency: 'monthly', ageBand: '46-60', smoker: true });
    assert.strictEqual(lifeSmoker.period.amount, 289125, 'Life 46-60 smoker: 289,125 a month, not rounded to 289,130');
    assert.strictEqual(lifeSmoker.total, 69390000, 'Life 46-60 smoker: 20 years total 69,390,000');
    // Every instalment is a whole number of dram, whatever the factors multiply to.
    for (const [name, policy, inputs] of reconcileCases) {
        const amount = calculatePremium(policy, inputs).period.amount;
        assert.ok(Number.isInteger(amount), `${name}: instalment ${amount} must be a whole number of dram`);
    }

    // Travel is paid in full, once, with no discount and no period breakdown.
    const travel = calculatePremium(policies.travelerGlobal, { days: 180, paymentFrequency: 'once', travellerAge: 'under65' });
    assert.strictEqual(travel.discountEligible, false, "Travel's annual_discount_percent is always 0");
    assert.strictEqual(travel.discountAmount, 0, 'Travel must never discount');
    assert.strictEqual(travel.period, undefined, 'Travel has no recurring period breakdown');
    // ...and 'once' is the only plan that says so -- anything else is rejected, not ignored.
    assert.throws(() => calculatePremium(policies.travelerGlobal, { days: 180, paymentFrequency: 'monthly', travellerAge: 'under65' }), "Travel must reject 'monthly'");
    assert.throws(() => calculatePremium(policies.travelerGlobal, { days: 180, paymentFrequency: 'annual', travellerAge: 'under65' }), "Travel must reject 'annual'");

    // validation must reject outright, never silently clamp or default
    assert.throws(() => calculatePremium(policies.autoStandard, { months: 13, paymentFrequency: 'monthly', vehicleAgeBand: '0-3' }), 'above the month range must reject');
    assert.throws(() => calculatePremium(policies.familyHealth, { months: 2, paymentFrequency: 'monthly', ageBand: '18-30', chronic: false }), 'below the month range must reject');
    assert.throws(() => calculatePremium(policies.autoStandard, { months: 1.5, paymentFrequency: 'monthly', vehicleAgeBand: '0-3' }), 'a fractional month must reject');
    assert.throws(() => calculatePremium(policies.autoStandard, { days: 30, paymentFrequency: 'monthly', vehicleAgeBand: '0-3' }), 'a month-priced type must reject a day term');
    assert.throws(() => calculatePremium(policies.travelerEurope, { months: 1, paymentFrequency: 'once', travellerAge: 'under65' }), 'Travel must reject a month term');
    assert.throws(() => calculatePremium(policies.travelerEurope, { days: 200, paymentFrequency: 'once', travellerAge: 'under65' }), 'above max_duration_days must reject');
    assert.throws(() => calculatePremium(policies.autoStandard, { months: 12, paymentFrequency: 'monthly', vehicleAgeBand: 'vintage' }), 'unknown risk option must reject');
    assert.throws(() => calculatePremium(policies.autoStandard, { months: 12, paymentFrequency: 'monthly' }), 'missing risk input must reject');
    assert.throws(() => calculatePremium(policies.autoStandard, { months: 12, vehicleAgeBand: '4-10' }), 'missing paymentFrequency must reject');
    assert.throws(() => calculatePremium(policies.autoStandard, { months: 12, paymentFrequency: 'yearly', vehicleAgeBand: '4-10' }), 'invalid paymentFrequency must reject');

    // an unrecognized policy type must reject, not price with no risk factors at all
    const untyped = { base_price: 45000, min_duration_days: 30, max_duration_days: 365, annual_discount_percent: 9 };
    assert.throws(() => calculatePremium({ ...untyped, policy_type_id: 99 }, { months: 12, paymentFrequency: 'monthly' }), 'unknown policy_type_id must reject');
    assert.throws(() => calculatePremium(untyped, { months: 12, paymentFrequency: 'monthly' }), 'missing policy_type_id must reject');
}

try {
    run();
    console.log('shared/pricing.js: all assertions passed');
} catch (err) {
    console.error(`verify:pricing failed: ${err.message}`);
    process.exit(1);
}
