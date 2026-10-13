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

    // ---- per-type calculator config (js/calc-config.js, a copy of utils/calculatorConfig.js) ----
    const config = window.CalcConfig.get(policy.policy_type_id);
    const cfg = {
        risks: config.riskInputs.map((r) => ({
            key: r.key,
            label: r.labelKey,
            def: r.defaultValue,
            options: r.options.map((o) => ({value: o.value, label: t(o.labelKey)})),
        })),
        ladder: config.durationLadder,
        defaultDuration: config.defaultDuration,
        hint: config.hintKey,
    };

    const durationLabel = (value, form) => window.CalcConfig.durationLabel(value, baseTerm.unit, form);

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

    // name="" as on the live form (it submits the selection to /payment); harmless here.
    const riskField = (r) => `
					<div class="field">
						<label for="${r.key}">${esc(t(r.label))}</label>
						<select id="${r.key}" name="${r.key}" class="risk-input">
							${r.options.map((o) => `<option value="${esc(o.value)}"${o.value === r.def ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}
						</select>
					</div>`;

    // Full width when the risk inputs fill whole rows (two of them), so it never sits alone
    // in half a row — views/policy-detail.ejs's `riskInputs.length % 2 === 0 ? ' full'`.
    const durationField = `
					<div class="field${cfg.risks.length % 2 === 0 ? ' full' : ''}">
						<label for="duration">${esc(t('detail.calc.field.duration'))}</label>
						<select id="duration" name="duration">
							${ladder.map((v) => `<option value="${v}" data-term-label="${esc(durationLabel(v, 'of'))}"${v === defaultDuration ? ' selected' : ''}>${esc(durationLabel(v))}</option>`).join('')}
						</select>
					</div>`;

    // Initial state from the default term, same 12-month line as shared/pricing.js; and the
    // percent only appears when there is one — Term Life (0%) reads "Annual", not "0% off".
    const annualByDefault = defaultDuration >= 12;
    const annualLabel = policy.annual_discount_percent > 0
        ? t('detail.calc.paymentFrequency.annual', {percent: policy.annual_discount_percent})
        : t('detail.calc.paymentFrequency.annualPlain');
    const frequencyField = allowsFrequency ? `
					<div class="field full">
						<label id="paymentFrequencyLabel">${esc(t('detail.calc.field.paymentFrequency'))}</label>
						<div class="chip-row freq-toggle" role="radiogroup" aria-labelledby="paymentFrequencyLabel">
							<input type="radio" name="paymentFrequency" id="freqMonthly" value="monthly" class="freq-radio" checked>
							<label for="freqMonthly" class="chip">${esc(t('detail.calc.paymentFrequency.monthly'))}</label>
							<input type="radio" name="paymentFrequency" id="freqAnnual" value="annual" class="freq-radio"${annualByDefault ? '' : ' disabled'}>
							<label for="freqAnnual" class="chip" id="freqAnnualLabel"${annualByDefault ? '' : ' hidden'}>${esc(annualLabel)}</label>
							<input type="radio" name="paymentFrequency" id="freqOnce" value="once" class="freq-radio"${annualByDefault ? ' disabled' : ''}>
							<label for="freqOnce" class="chip" id="freqOnceLabel"${annualByDefault ? ' hidden' : ''}>${esc(t('detail.calc.paymentFrequency.once'))}</label>
						</div>
					</div>` : '';

    const totalRow = isTravel
        ? `<div class="step-row total"><div class="step-label">${esc(t('detail.calc.step.total'))}</div><div class="step-val" id="calcTotal">—</div></div>`
        : `<div class="step-row total"><div class="step-label" id="calcPeriodLabel">${esc(t('detail.calc.step.periodMonthly'))}</div><div class="step-val" id="calcPeriodTotal">—</div></div>`;

    // Same rows as the live sidebar: before-discount and discount for every type (hidden by
    // updateSidebar unless a discount applies), and the discount row carries its percent,
    // which this compact row has no sub-line to state otherwise.
    const sideBreakdown = `<div class="kv" id="sSubRow"><span class="k">${esc(t('detail.calc.step.beforeDiscount'))}</span><span class="v" id="sSub">—</span></div>
					<div class="kv" id="sDiscRow"><span class="k">${esc(t('detail.calc.step.discountWithPercent', {percent: policy.annual_discount_percent}))}</span><span class="v green" id="sDisc">—</span></div>
					${isTravel
        ? `<div class="kv total"><span class="k">${esc(t('detail.calc.step.total'))}</span><span class="v" id="sTotal">—</span></div>`
        : `<div class="kv" id="sTermRow"><span class="k" id="sTermLabel">—</span><span class="v" id="sTerm">—</span></div>
					<div class="kv total"><span class="k" id="sPeriodLabel">${esc(t('detail.calc.step.periodMonthly'))}</span><span class="v" id="sPeriod">—</span></div>`}`;

    // Logged in: Buy SUBMITS the page's GET form, so the calculator's selection (term, plan,
    // risk options — every control carries a name) travels to payment.html in the query
    // string, as on the live page. There is no price field: checkout re-prices from these.
    // Guest: the hint first, then a btn-light button that goes to login and comes back here
    // afterwards — the live page's /login?next= link.
    const buyBlock = session
        ? `<input type="hidden" name="slug" value="${esc(policy.slug)}">
				<button type="submit" class="btn btn-primary btn-block btn-lg side-buy">${esc(t('detail.buyPolicy'))}</button>`
        : `<div class="side-note">${esc(t('detail.loginToBuyHint'))}</div>
				<a class="btn btn-light btn-block btn-lg side-buy side-buy-guest" href="login.html?next=${encodeURIComponent(C.policyHref(policy))}">${esc(t('detail.buyPolicy'))}</a>`;
    const details = localize(policy, 'details');
    const basePriceLabel = isTravel
        ? t('detail.basePricePerDays', {days: baseTerm.perDays})
        : t('detail.basePriceMonthly');

    document.title = `${localize(policy, 'title')} — InsureNow`;

    // A plain GET form, not a link with a hardcoded query string: Buy has to carry whatever
    // the customer selected in the calculator through to checkout (views/policy-detail.ejs).
    root.innerHTML = `
	<form class="wrap detail-grid" method="get" action="payment.html">
		<div class="detail-main">

			<div class="card">
				<div class="pd-head">
					${C.logoTile(company)}
					<div>
						<div class="pd-company">${esc(localize(company, 'name'))} · ★ ${Number(company.rating).toFixed(1)}</div>
						<h1 class="pd-name">${esc(localize(policy, 'title'))}</h1>
					</div>
				</div>
				${C.typePill(type)}
				${details ? `<p class="pd-desc">${esc(details)}</p>` : ''}
				<div class="pd-stats">
					<div><div class="s-v">${esc(formatCoverage(policy.max_coverage_amount))}</div><div class="s-k">${esc(t('policy.maxCoverage'))}</div></div>
					<div><div class="s-v">${esc(formatDurationRange(policy.min_duration_days, policy.max_duration_days))}</div><div class="s-k">${esc(t('detail.durationRange'))}</div></div>
					<div><div class="s-v">${esc(formatAmd(policy.base_price))}</div><div class="s-k">${esc(basePriceLabel)}</div></div>
				</div>
			</div>

			<div class="card">
				<h2 class="cov-title">${esc(t('detail.whatsCovered'))}</h2>
				<ul class="cov-list">${covered.map(coverageItem).join('')}</ul>
				<h2 class="cov-title mt">${esc(t('detail.notCovered'))}</h2>
				<ul class="cov-list">${excluded.map(coverageItem).join('')}</ul>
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
			<div class="card">
				<div class="side-price serif"><span id="sidePrice">—</span> <small>${esc(t('detail.currency'))}</small></div>
				<div class="side-note" id="sideNote">${esc(t(allowsFrequency ? 'detail.sideNoteMonthly' : 'detail.sideNote'))}</div>

				<div class="side-breakdown">
					${sideBreakdown}
				</div>

				${buyBlock}
				<button type="button" class="btn btn-outline btn-block js-compare-toggle"
					data-policy-id="${policy.id}" data-policy-type-id="${policy.policy_type_id}"
					data-add-label="${esc(t('detail.addToCompare'))}">${esc(t('detail.addToCompare'))}</button>

				<ul class="side-perks">
					<li>${esc(t('detail.perks.recalculated'))}</li>
					<li>${esc(t('detail.perks.cancellation'))}</li>
				</ul>
			</div>
		</aside>
	</form>`;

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
        // Before-discount and discount rows exist for every type; shown only when a
        // discount actually comes off (never for Travel, monthly, or paying in full).
        document.getElementById('sSubRow').hidden = !result.discountEligible;
        document.getElementById('sSub').textContent = fmtExact.format(result.subtotal);
        document.getElementById('sDiscRow').hidden = !result.discountEligible;
        if (result.discountEligible) document.getElementById('sDisc').textContent = '−' + fmtExact.format(result.discountAmount);
        const sTotal = document.getElementById('sTotal');
        if (sTotal) sTotal.textContent = fmt0.format(result.total);
        if (!result.period) return;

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
