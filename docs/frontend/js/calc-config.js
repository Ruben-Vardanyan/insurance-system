// calc-config.js — the premium calculator's per-type inputs, shared by the policy page, the
// compare page and checkout. A copy of the live app's utils/calculatorConfig.js: same keys,
// same option values (they must match js/pricing.js's RISK_FACTORS exactly, or
// calculatePremium rejects the selection), same cheapest-option defaults, same duration
// ladders. Option values and label KEYS only — the numbers stay in js/pricing.js.
(function () {
	const CALCULATOR_CONFIG = {
		1: { // Auto
			riskInputs: [
				{
					key: 'vehicleAgeBand',
					labelKey: 'detail.calc.field.vehicleAgeBand',
					defaultValue: '0-3',
					options: [
						{value: '0-3', labelKey: 'detail.calc.option.vehicleAgeBand.zeroToThree'},
						{value: '4-10', labelKey: 'detail.calc.option.vehicleAgeBand.fourToTen'},
						{value: '11+', labelKey: 'detail.calc.option.vehicleAgeBand.elevenPlus'},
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
						{value: '18-30', labelKey: 'detail.calc.option.ageBand.eighteenToThirty'},
						{value: '31-45', labelKey: 'detail.calc.option.ageBand.thirtyOneToFortyFive'},
						{value: '46-60', labelKey: 'detail.calc.option.ageBand.fortySixToSixty'},
						{value: '60+', labelKey: 'detail.calc.option.ageBand.sixtyPlus'},
					],
				},
				{
					key: 'chronic',
					labelKey: 'detail.calc.field.chronic',
					defaultValue: 'false',
					options: [
						{value: 'false', labelKey: 'detail.calc.option.bool.no'},
						{value: 'true', labelKey: 'detail.calc.option.bool.yes'},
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
						{value: '18-30', labelKey: 'detail.calc.option.ageBand.eighteenToThirty'},
						{value: '31-45', labelKey: 'detail.calc.option.ageBand.thirtyOneToFortyFive'},
						{value: '46-60', labelKey: 'detail.calc.option.ageBand.fortySixToSixty'},
						{value: '60+', labelKey: 'detail.calc.option.ageBand.sixtyPlus'},
					],
				},
				{
					key: 'smoker',
					labelKey: 'detail.calc.field.smoker',
					defaultValue: 'false',
					options: [
						{value: 'false', labelKey: 'detail.calc.option.bool.no'},
						{value: 'true', labelKey: 'detail.calc.option.bool.yes'},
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
						{value: '<10', labelKey: 'detail.calc.option.buildingAge.under10'},
						{value: '10-30', labelKey: 'detail.calc.option.buildingAge.tenToThirty'},
						{value: '30+', labelKey: 'detail.calc.option.buildingAge.thirtyPlus'},
					],
				},
				{
					key: 'securitySystem',
					labelKey: 'detail.calc.field.securitySystem',
					defaultValue: 'true',
					options: [
						{value: 'true', labelKey: 'detail.calc.option.bool.yes'},
						{value: 'false', labelKey: 'detail.calc.option.bool.no'},
					],
				},
			],
			durationLadder: [3, 6, 12],
			defaultDuration: 12,
			hintKey: 'detail.calc.hint.property',
		},
		5: { // Travel — the one type measured in DAYS (priced off the 7-day base rate)
			riskInputs: [
				{
					key: 'travellerAge',
					labelKey: 'detail.calc.field.travellerAge',
					defaultValue: 'under65',
					options: [
						{value: 'under65', labelKey: 'detail.calc.option.travellerAge.under65'},
						{value: '65+', labelKey: 'detail.calc.option.travellerAge.sixtyFivePlus'},
					],
				},
			],
			durationLadder: [7, 14, 30, 60, 90, 180],
			defaultDuration: 7,
			hintKey: 'detail.calc.hint.travel',
		},
	};

	// 12 months is "1 year", not "12 months": anything that divides into years is named in
	// years. Exact rungs get their own key so each locale can inflect the numeral.
	const NAMED_MONTHS = {1: 'month1', 3: 'months3', 6: 'months6'};
	const NAMED_YEARS = {1: 'year1', 5: 'years5', 10: 'years10', 20: 'years20'};

	// form 'of' is the phrase-ready label ("1 տարվա", read into "Total for ..."), because
	// Armenian inflects the noun inside a phrase; 'plain' (default) stands on its own.
	function durationLabel(value, unit, form) {
		const t = window.I18n.t;
		const ns = form === 'of' ? 'detail.calc.durationOf.' : 'detail.calc.duration.';
		if (unit === 'days') return t(ns + 'days', {n: value});
		if (value % 12 === 0) {
			const years = value / 12;
			return NAMED_YEARS[years] ? t(ns + NAMED_YEARS[years]) : t(ns + 'yearsN', {n: years});
		}
		return NAMED_MONTHS[value] ? t(ns + NAMED_MONTHS[value]) : t(ns + 'monthsN', {n: value});
	}

	window.CalcConfig = {
		get: (policyTypeId) => CALCULATOR_CONFIG[policyTypeId] || null,
		durationLabel,
	};
})();
