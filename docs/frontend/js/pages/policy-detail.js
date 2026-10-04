// policy-detail.js — renders policy.html?slug=<slug> for any of the 12 policies.
// The page shell only carries the slug in its query string; everything else is rendered here from
// data.js, with the per-type calculator inputs from the real app's utils/calculatorConfig.js
// and the numbers from js/pricing.js (a verbatim copy of shared/pricing.js).
(function () {
    const D = window.InsureData;
    const I = window.I18n;
    const {t, localize, formatAmd, formatCoverage, formatDurationRange, escapeHtml: esc} = I;
    const C = window.Cards;

    const slug = new URLSearchParams(window.location.search).get('slug');
    const policy = D.policies.find((p) => p.slug === slug);
    const root = document.getElementById('detailRoot');
    if (!policy || !root) {
        window.location.replace('policy-browse.html');
        return;
    }

    const company = D.companyById[policy.company_id];
    const type = D.typeById[policy.policy_type_id];
    const baseTerm = window.basePriceTerm(policy.policy_type_id);
    const isTravel = baseTerm.unit === 'days';
    const allowsFrequency = !isTravel;
    const termUnit = isTravel ? 'days' : 'months';
    const session = window.Auth.session();

    // ---- per-type calculator config (mirrors utils/calculatorConfig.js) ----
    const yesNo = (first) => (first === 'yes'
        ? [{value: 'true', key: 'yes'}, {value: 'false', key: 'no'}]
        : [{value: 'false', key: 'no'}, {value: 'true', key: 'yes'}]);
    const boolOptions = (opts) => opts.map((o) => ({value: o.value, label: t('detail.calc.option.bool.' + o.key)}));
    const opt = (value, key) => ({value, label: t('detail.calc.option.' + key)});
    const AGE_BANDS = [
        opt('18-30', 'ageBand.eighteenToThirty'), opt('31-45', 'ageBand.thirtyOneToFortyFive'),
        opt('46-60', 'ageBand.fortySixToSixty'), opt('60+', 'ageBand.sixtyPlus'),
    ];

    const CONFIG = {
        1: {
            risks: [{
                key: 'vehicleAgeBand', label: 'detail.calc.field.vehicleAgeBand', def: '0-3', options: [
                    opt('0-3', 'vehicleAgeBand.zeroToThree'), opt('4-10', 'vehicleAgeBand.fourToTen'), opt('11+', 'vehicleAgeBand.elevenPlus')]
            }],
            ladder: [1, 3, 6, 12], defaultDuration: 12, hint: 'detail.calc.hint.auto',
        },
        2: {
            risks: [
                {key: 'ageBand', label: 'detail.calc.field.ageBandHealth', def: '18-30', options: AGE_BANDS},
                {key: 'chronic', label: 'detail.calc.field.chronic', def: 'false', options: boolOptions(yesNo('no'))},
            ],
            ladder: [3, 6, 12], defaultDuration: 12, hint: 'detail.calc.hint.health',
        },
        3: {
            risks: [
                {key: 'ageBand', label: 'detail.calc.field.ageBandLife', def: '18-30', options: AGE_BANDS},
                {key: 'smoker', label: 'detail.calc.field.smoker', def: 'false', options: boolOptions(yesNo('no'))},
            ],
            ladder: [12, 60, 120, 240], defaultDuration: 240, hint: 'detail.calc.hint.life',
        },
        4: {
            risks: [
                {
                    key: 'buildingAge', label: 'detail.calc.field.buildingAge', def: '<10', options: [
                        opt('<10', 'buildingAge.under10'), opt('10-30', 'buildingAge.tenToThirty'), opt('30+', 'buildingAge.thirtyPlus')]
                },
                {
                    key: 'securitySystem',
                    label: 'detail.calc.field.securitySystem',
                    def: 'true',
                    options: boolOptions(yesNo('yes'))
                },
            ],
            ladder: [3, 6, 12], defaultDuration: 12, hint: 'detail.calc.hint.property',
        },
        5: {
            risks: [{
                key: 'travellerAge', label: 'detail.calc.field.travellerAge', def: 'under65', options: [
                    opt('under65', 'travellerAge.under65'), opt('65+', 'travellerAge.sixtyFivePlus')]
            }],
            ladder: [7, 14, 30, 60, 90, 180], defaultDuration: 7, hint: 'detail.calc.hint.travel',
        },
    };
    const cfg = CONFIG[policy.policy_type_id];

    // Duration labels: "1 year" not "12 months"; form 'of' is the phrase-ready one (Armenian inflects).
    const NAMED_MONTHS = {1: 'month1', 3: 'months3', 6: 'months6'};
    const NAMED_YEARS = {1: 'year1', 5: 'years5', 10: 'years10', 20: 'years20'};

    function durationLabel(value, form) {
        const ns = form === 'of' ? 'detail.calc.durationOf.' : 'detail.calc.duration.';
        if (isTravel) return t(ns + 'days', {n: value});
        if (value % 12 === 0) {
            const years = value / 12;
            return NAMED_YEARS[years] ? t(ns + NAMED_YEARS[years]) : t(ns + 'yearsN', {n: years});
        }
        return NAMED_MONTHS[value] ? t(ns + NAMED_MONTHS[value]) : t(ns + 'monthsN', {n: value});
    }

    const range = isTravel
        ? {min: policy.min_duration_days, max: policy.max_duration_days}
        : window.monthRangeOf(policy);
    const ladder = cfg.ladder.filter((v) => v >= range.min && v <= range.max);
    const defaultDuration = Math.min(Math.max(cfg.defaultDuration, range.min), range.max);

    // ---- markup ----
    const coverage = D.getCoverage(policy.id);
    const coverageItem = (row) => {
        const label = localize(row.feature, 'label');
        const sub = row.covered ? D.formatCoverageState(row.state, I.locale, formatAmd) : '';
        return `<li><span class="icon-dot ${row.covered ? 'yes' : 'no'}">${row.covered ? '✓' : '✕'}</span><div><div class="cov-n">${esc(label)}</div>${sub ? `<div class="cov-s">${esc(sub)}</div>` : ''}</div></li>`;
    };
    const covered = coverage.filter((r) => r.covered);
    const excluded = coverage.filter((r) => !r.covered);

    const riskField = (r) => `
					<div class="field">
						<label for="${r.key}">${esc(t(r.label))}</label>
						<select id="${r.key}" class="risk-input">
							${r.options.map((o) => `<option value="${esc(o.value)}"${o.value === r.def ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}
						</select>
					</div>`;

    const durationField = `
					<div class="field">
						<label for="duration">${esc(t('detail.calc.field.duration'))}</label>
						<select id="duration">
							${ladder.map((v) => `<option value="${v}" data-term-label="${esc(durationLabel(v, 'of'))}"${v === defaultDuration ? ' selected' : ''}>${esc(durationLabel(v))}</option>`).join('')}
						</select>
					</div>`;

    const frequencyField = allowsFrequency ? `
					<div class="field full">
						<label id="paymentFrequencyLabel">${esc(t('detail.calc.field.paymentFrequency'))}</label>
						<div class="chip-row freq-toggle" role="radiogroup" aria-labelledby="paymentFrequencyLabel">
							<input type="radio" name="paymentFrequency" id="freqMonthly" value="monthly" class="freq-radio" checked>
							<label for="freqMonthly" class="chip">${esc(t('detail.calc.paymentFrequency.monthly'))}</label>
							<input type="radio" name="paymentFrequency" id="freqAnnual" value="annual" class="freq-radio">
							<label for="freqAnnual" class="chip" id="freqAnnualLabel">${esc(t('detail.calc.paymentFrequency.annual', {percent: policy.annual_discount_percent}))}</label>
							<input type="radio" name="paymentFrequency" id="freqOnce" value="once" class="freq-radio" disabled>
							<label for="freqOnce" class="chip" id="freqOnceLabel" hidden>${esc(t('detail.calc.paymentFrequency.once'))}</label>
						</div>
					</div>` : '';

    const totalRow = isTravel
        ? `<div class="step-row total"><div class="step-label">${esc(t('detail.calc.step.total'))}</div><div class="step-val" id="calcTotal">—</div></div>`
        : `<div class="step-row total"><div class="step-label" id="calcPeriodLabel">${esc(t('detail.calc.step.periodMonthly'))}</div><div class="step-val" id="calcPeriodTotal">—</div></div>`;

    const sideBreakdown = isTravel
        ? `<div class="kv total"><span class="k">${esc(t('detail.calc.step.total'))}</span><span class="v" id="sTotal">—</span></div>`
        : `<div class="kv" id="sSubRow"><span class="k">${esc(t('detail.calc.step.beforeDiscount'))}</span><span class="v" id="sSub">—</span></div>
					<div class="kv" id="sDiscRow"><span class="k">${esc(t('detail.calc.step.discount'))}</span><span class="v green" id="sDisc">—</span></div>
					<div class="kv" id="sTermRow"><span class="k" id="sTermLabel">—</span><span class="v" id="sTerm">—</span></div>
					<div class="kv total"><span class="k" id="sPeriodLabel">${esc(t('detail.calc.step.periodMonthly'))}</span><span class="v" id="sPeriod">—</span></div>`;

    const buyHref = session ? 'payment.html' : 'login.html?next=payment.html';
    const basePriceLabel = isTravel
        ? t('detail.basePricePerDays', {days: baseTerm.perDays})
        : t('detail.basePriceMonthly');

    document.title = `InsureNow — ${localize(policy, 'title')}`;

    root.innerHTML = `
	<div class="wrap detail-grid">
		<div class="detail-main">

			<div class="card">
				<div class="pd-head">
					<div class="logo-tile">${esc(localize(company, 'name').trim().charAt(0).toUpperCase())}</div>
					<div>
						<div class="pd-company"><a href="${C.companyHref(company)}">${esc(localize(company, 'name'))}</a> · ★ ${Number(company.rating).toFixed(1)}</div>
						<h1 class="pd-name">${esc(localize(policy, 'title'))}</h1>
					</div>
				</div>
				${C.typePill(type)}
				<p class="pd-desc">${esc(localize(policy, 'details'))}</p>
				<div class="pd-stats">
					<div><div class="s-v">${esc(formatCoverage(policy.max_coverage_amount))}</div><div class="s-k">${esc(t('policy.maxCoverage'))}</div></div>
					<div><div class="s-v">${esc(formatDurationRange(policy.min_duration_days, policy.max_duration_days))}</div><div class="s-k">${esc(t('detail.durationRange'))}</div></div>
					<div><div class="s-v">${esc(formatAmd(policy.base_price))}</div><div class="s-k">${esc(basePriceLabel)}</div></div>
				</div>
			</div>

			<div class="card">
				<h2 class="cov-title">${esc(t('detail.whatsCovered'))}</h2>
				<ul class="cov-list">${covered.map(coverageItem).join('')}</ul>
				${excluded.length ? `
				<h2 class="cov-title mt">${esc(t('detail.notCovered'))}</h2>
				<ul class="cov-list">${excluded.map(coverageItem).join('')}</ul>` : ''}
			</div>

			<div class="card" id="calcCard">
				<h2 class="card-title">${esc(t('detail.premiumCalculator'))}</h2>
				<p class="card-sub">${esc(t('detail.calculatorSubtitle'))}</p>

				<div class="calc-inputs">
					${cfg.risks.map(riskField).join('')}
					${durationField}
					${frequencyField}
				</div>
				<p class="calc-hint">${esc(t(cfg.hint))}</p>

				<div class="calc-panel">
					<details class="calc-steps">
						<summary class="calc-steps-head">
							<span>${esc(t('detail.calculationDetails'))}</span>
							<span class="calc-steps-meta">${esc(t('detail.currency'))} <i class="calc-caret"></i></span>
						</summary>
						<div id="steps"></div>
					</details>
					${totalRow}
				</div>

				<p class="calc-formula">${esc(t('detail.calc.formulaNote'))}</p>
			</div>

		</div>

		<aside class="detail-side">
			<div class="card side-card">
				<div class="side-price serif"><span id="sidePrice">—</span> <small>${esc(t('detail.currency'))}</small></div>
				<div class="side-note" id="sideNote">${esc(t('detail.sideNote'))}</div>

				<div class="side-breakdown">
					${sideBreakdown}
				</div>

				<a class="btn btn-primary btn-block btn-lg side-buy" href="${buyHref}">${esc(t('detail.buyPolicy'))}</a>
				${session ? '' : `<p class="side-note" style="text-align:center;margin-top:8px">${esc(t('detail.loginToBuyHint'))}</p>`}
				<button type="button" class="btn btn-outline btn-block js-compare-toggle"
					data-policy-id="${policy.id}" data-policy-type-id="${policy.policy_type_id}"
					data-add-label="${esc(t('detail.addToCompare'))}">${esc(t('detail.addToCompare'))}</button>

				<ul class="side-perks">
					<li>${esc(t('detail.perks.recalculated'))}</li>
					<li>${esc(t('detail.perks.cancellation'))}</li>
				</ul>
			</div>
		</aside>
	</div>`;

    // ---- calculator (adapted from the real app's public/js/pages/policy-detail.js) ----
    const strings = {
        base: t('detail.calc.step.base'),
        baseTermMonthly: t('detail.calc.step.baseTermMonthly'),
        baseTermPerDays: t('detail.calc.step.baseTermPerDays'),
        duration: t('detail.calc.step.duration'),
        durationTerm: t('detail.calc.step.durationTerm'),
        durationPerDay: t('detail.calc.step.durationPerDay'),
        beforeDiscount: t('detail.calc.step.beforeDiscount'),
        discount: t('detail.calc.step.discount'),
        discountEligibleSub: t('detail.calc.step.discountEligibleSub'),
        totalForTerm: t('detail.calc.step.totalForTerm'),
        totalForTermSub: t('detail.calc.step.totalForTermSub'),
        periodMonthly: t('detail.calc.step.periodMonthly'),
        periodAnnual: t('detail.calc.step.periodAnnual'),
        periodOnce: t('detail.calc.step.periodOnce'),
        periodCountSub: t('detail.calc.step.periodCountSub'),
        sideNoteMonthly: t('detail.sideNoteMonthly'),
        sideNoteAnnual: t('detail.sideNoteAnnual'),
        sideNoteOnce: t('detail.sideNoteOnce'),
    };
    const fmt0 = I.numberFormat;
    const fmtExact = I.exactFormat;
    const interpolate = (str, params) => str.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in params ? String(params[k]) : m));

    const durationSelect = document.getElementById('duration');
    const frequencyRadios = Array.from(document.querySelectorAll('.freq-radio'));
    const riskSelects = Array.from(document.querySelectorAll('.risk-input'));
    const stepsEl = document.getElementById('steps');
    const totalEl = document.getElementById('calcTotal');
    const periodTotalEl = document.getElementById('calcPeriodTotal');
    const periodLabelEl = document.getElementById('calcPeriodLabel');

    function stepRow(o) {
        const row = document.createElement('div');
        row.className = 'step-row' + (o.modifier ? ' ' + o.modifier : '');
        const n = document.createElement('div');
        n.className = 'step-n';
        n.textContent = o.num || '';
        const label = document.createElement('div');
        label.className = 'step-label';
        label.appendChild(document.createTextNode(o.label));
        if (o.sub) {
            const small = document.createElement('small');
            small.textContent = o.sub;
            label.appendChild(small);
        }
        const op = document.createElement('div');
        op.className = 'step-op';
        op.textContent = o.op || '';
        const val = document.createElement('div');
        val.className = 'step-val';
        val.textContent = o.val;
        row.append(n, label, op, val);
        return row;
    }

    const formatFactor = (f) => f.toFixed(2).replace(/(\.\d)0$/, '$1');

    function selectedTermLabel() {
        const o = durationSelect.selectedOptions[0];
        return (o && o.dataset.termLabel) || (o ? o.textContent : '');
    }

    function periodLabelFor(frequency) {
        if (frequency === 'monthly') return strings.periodMonthly;
        if (frequency === 'once') return strings.periodOnce;
        return strings.periodAnnual;
    }

    function syncPaymentFrequencyAvailability() {
        const annual = document.getElementById('freqAnnual');
        const once = document.getElementById('freqOnce');
        if (!annual || !once) return;
        const annualEligible = Number(durationSelect.value) >= 12;
        annual.disabled = !annualEligible;
        document.getElementById('freqAnnualLabel').hidden = !annualEligible;
        once.disabled = annualEligible;
        document.getElementById('freqOnceLabel').hidden = annualEligible;
        const checked = frequencyRadios.find((r) => r.checked);
        if (checked && checked.disabled) document.getElementById('freqMonthly').checked = true;
    }

    function renderSteps(result) {
        let stepNum = 0;
        let previous = null;
        const rows = [];

        result.steps.forEach((step) => {
            if (step.type === 'base') {
                stepNum += 1;
                previous = step.value;
                rows.push(stepRow({
                    num: stepNum,
                    label: strings.base,
                    sub: isTravel ? interpolate(strings.baseTermPerDays, {days: baseTerm.perDays}) : strings.baseTermMonthly,
                    val: fmtExact.format(step.value),
                }));
            } else if (step.type === 'duration') {
                stepNum += 1;
                previous = step.running;
                rows.push(stepRow({
                    num: stepNum,
                    label: strings.duration,
                    sub: step.monthly
                        ? interpolate(strings.durationTerm, {term: selectedTermLabel()})
                        : interpolate(strings.durationPerDay, {days: step.days, baseDays: step.baseDays}),
                    val: fmtExact.format(step.running),
                }));
            } else if (step.type === 'risk') {
                stepNum += 1;
                const delta = step.running - previous;
                previous = step.running;
                const select = document.getElementById(step.key);
                const field = select && select.closest('.field');
                const labelEl = field && field.querySelector('label');
                rows.push(stepRow({
                    num: stepNum,
                    label: labelEl ? labelEl.textContent : step.key,
                    sub: (select ? select.selectedOptions[0].textContent : String(step.option)) + ' (' + formatFactor(step.factor) + ')',
                    op: delta >= 0 ? '+' : '−',
                    val: fmtExact.format(Math.abs(delta)),
                }));
            } else if (step.type === 'subtotal') {
                previous = step.value;
                if (!result.discountEligible) return;
                rows.push(stepRow({
                    label: strings.beforeDiscount,
                    val: fmtExact.format(step.value),
                    modifier: 'subtotal'
                }));
            } else if (step.type === 'discount') {
                if (!step.eligible) return;
                stepNum += 1;
                previous = step.running;
                rows.push(stepRow({
                    num: stepNum,
                    label: strings.discount,
                    sub: interpolate(strings.discountEligibleSub, {percent: step.percent}),
                    op: '−',
                    val: fmtExact.format(step.value),
                    modifier: 'discount',
                }));
            } else if (step.type === 'rounding') {
                stepNum += 1;
                rows.push(stepRow({
                    num: stepNum,
                    label: interpolate(strings.totalForTerm, {term: selectedTermLabel()}),
                    sub: result.period && result.period.count > 1
                        ? interpolate(strings.totalForTermSub, {
                            count: result.period.count,
                            amount: fmt0.format(result.period.amount)
                        })
                        : undefined,
                    val: fmt0.format(step.after),
                    modifier: 'subtotal',
                }));
            } else if (step.type === 'period') {
                if (step.count === 1) return;
                stepNum += 1;
                rows.push(stepRow({
                    num: stepNum,
                    label: periodLabelFor(step.frequency),
                    sub: interpolate(strings.periodCountSub, {count: step.count}),
                    val: fmt0.format(step.amount),
                    modifier: 'subtotal',
                }));
            }
        });

        stepsEl.replaceChildren(...rows);
        if (totalEl) totalEl.textContent = fmt0.format(result.total);
        if (result.period && periodTotalEl) {
            periodTotalEl.textContent = fmt0.format(result.period.amount);
            periodLabelEl.textContent = periodLabelFor(result.period.frequency);
        }
    }

    function updateSidebar(result) {
        document.getElementById('sidePrice').textContent = fmt0.format(result.period ? result.period.amount : result.total);
        const sTotal = document.getElementById('sTotal');
        if (sTotal) sTotal.textContent = fmt0.format(result.total);
        if (!result.period) return;

        document.getElementById('sSubRow').hidden = !result.discountEligible;
        document.getElementById('sSub').textContent = fmtExact.format(result.subtotal);
        document.getElementById('sDiscRow').hidden = !result.discountEligible;
        if (result.discountEligible) document.getElementById('sDisc').textContent = '−' + fmtExact.format(result.discountAmount);

        const termRow = document.getElementById('sTermRow');
        termRow.hidden = result.period.count === 1;
        if (!termRow.hidden) {
            document.getElementById('sTermLabel').textContent = interpolate(strings.totalForTerm, {term: selectedTermLabel()});
            document.getElementById('sTerm').textContent = fmt0.format(result.total);
        }
        document.getElementById('sPeriod').textContent = fmt0.format(result.period.amount);
        document.getElementById('sPeriodLabel').textContent = periodLabelFor(result.period.frequency);
        let note = strings.sideNoteAnnual;
        if (result.period.frequency === 'monthly') note = strings.sideNoteMonthly;
        else if (result.period.frequency === 'once') note = strings.sideNoteOnce;
        document.getElementById('sideNote').textContent = note;
    }

    function calculate() {
        syncPaymentFrequencyAvailability();
        const checked = frequencyRadios.find((r) => r.checked);
        const inputs = {paymentFrequency: checked ? checked.value : 'monthly'};
        inputs[termUnit] = Number(durationSelect.value);
        riskSelects.forEach((s) => {
            inputs[s.id] = s.value;
        });

        let result;
        try {
            result = window.calculatePremium({
                policy_type_id: policy.policy_type_id,
                base_price: policy.base_price,
                min_duration_days: policy.min_duration_days,
                max_duration_days: policy.max_duration_days,
                annual_discount_percent: policy.annual_discount_percent,
            }, inputs);
        } catch (err) {
            return;
        }
        renderSteps(result);
        updateSidebar(result);
    }

    [durationSelect, ...frequencyRadios, ...riskSelects].forEach((el) => el.addEventListener('change', calculate));
    calculate();
})();
