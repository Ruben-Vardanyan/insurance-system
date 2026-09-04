// policy-detail.js
//
// Live premium calculator. Recomputes on every input change through
// window.calculatePremium — the exact same shared/pricing.js module the server uses
// (loaded via views/layout.ejs's extraScripts hook, see controllers/policyController.js)
// — so this preview and the server's authoritative price at purchase time can never
// disagree about the formula, only about which inputs were chosen.
//
// The server recalculates again at purchase time regardless; nothing computed here is
// ever trusted as a price to charge.

document.addEventListener('DOMContentLoaded', function () {
    const calcCard = document.getElementById('calcCard');
    const stringsEl = document.getElementById('calcStrings');
    if (!calcCard || !stringsEl || typeof window.calculatePremium !== 'function') {
        return;
    }

    const policy = {
        policy_type_id: Number(calcCard.dataset.policyTypeId),
        base_price: Number(calcCard.dataset.basePrice),
        min_duration_days: Number(calcCard.dataset.minDurationDays),
        max_duration_days: Number(calcCard.dataset.maxDurationDays),
    };
    const strings = stringsEl.dataset;

    const durationSelect = document.getElementById('duration');
    const riskSelects = Array.from(document.querySelectorAll('.risk-input'));
    const stepsEl = document.getElementById('steps');
    const totalEl = document.getElementById('calcTotal');

    // What base_price is the price OF -- a year for the pro-rata types, the shortest trip
    // band for Travel. Read from shared/pricing.js rather than restated here, so the
    // label on step 1 can never disagree with the factor step 2 applies.
    const baseTerm = window.basePriceTerm(policy.policy_type_id);

    // The app's internal locale code isn't always the real BCP-47 tag ('am' is Armenian
    // here, not the ISO code for it — see utils/format.js) — same mapping, client-side.
    const LOCALE_TAGS = { am: 'hy-AM', en: 'en-US', ru: 'ru-RU' };
    const locale = document.documentElement.lang;
    const fmt0 = new Intl.NumberFormat(LOCALE_TAGS[locale] || LOCALE_TAGS.am, { maximumFractionDigits: 0 });
    // The rounding row's "before" value needs its own 2-decimal formatter — fmt0 would
    // make an already-round value (e.g. 99,970 -> 99,970) read as a no-op step, and
    // "before" itself carries float noise (e.g. 49525.00000000001) that must never print
    // raw. See docs/BUILD_PLAN.md Task 6.3.
    const fmt2 = new Intl.NumberFormat(LOCALE_TAGS[locale] || LOCALE_TAGS.am, { maximumFractionDigits: 2 });

    function interpolate(str, params) {
        return str.replace(/\{\{(\w+)\}\}/g, function (match, token) {
            return token in params ? String(params[token]) : match;
        });
    }

    function stepRow(opts) {
        const row = document.createElement('div');
        row.className = 'step-row' + (opts.modifier ? ' ' + opts.modifier : '');

        const nEl = document.createElement('div');
        nEl.className = 'step-n';
        nEl.textContent = opts.num || '';

        const labelEl = document.createElement('div');
        labelEl.className = 'step-label';
        labelEl.appendChild(document.createTextNode(opts.label));
        if (opts.sub) {
            const smallEl = document.createElement('small');
            smallEl.textContent = opts.sub;
            labelEl.appendChild(smallEl);
        }

        const opEl = document.createElement('div');
        opEl.className = 'step-op';
        opEl.textContent = opts.op || '';

        const valEl = document.createElement('div');
        valEl.className = 'step-val';
        valEl.textContent = opts.val;

        row.append(nEl, labelEl, opEl, valEl);
        return row;
    }

    function renderSteps(result) {
        let stepNum = 0;
        const rows = [];

        result.steps.forEach(function (step) {
            if (step.type === 'base') {
                stepNum += 1;
                rows.push(stepRow({
                    num: stepNum,
                    label: strings.base,
                    sub: interpolate(
                        baseTerm.banded ? strings.baseTermBand : strings.baseTermProRata,
                        { days: baseTerm.days }
                    ),
                    val: fmt0.format(step.value),
                }));
            } else if (step.type === 'duration') {
                stepNum += 1;
                const sub = step.proRata
                    ? interpolate(strings.durationProrata, { days: step.days })
                    : interpolate(strings.durationBand, { days: step.days, factor: step.factor.toFixed(1) });
                rows.push(stepRow({
                    num: stepNum,
                    label: strings.duration,
                    sub: sub,
                    op: '× ' + step.factor.toFixed(4),
                    val: fmt0.format(step.running),
                }));
            } else if (step.type === 'risk') {
                stepNum += 1;
                const select = document.getElementById(step.key);
                const labelEl = document.querySelector('label[for="' + step.key + '"]');
                rows.push(stepRow({
                    num: stepNum,
                    label: labelEl ? labelEl.textContent : step.key,
                    sub: select ? select.selectedOptions[0].textContent : String(step.option),
                    op: '× ' + step.factor.toFixed(2),
                    val: fmt0.format(step.running),
                }));
            } else if (step.type === 'subtotal') {
                rows.push(stepRow({ label: strings.subtotal, val: fmt0.format(step.value), modifier: 'subtotal' }));
            } else if (step.type === 'fee') {
                stepNum += 1;
                rows.push(stepRow({
                    num: stepNum, label: strings.fee, op: '+', val: fmt0.format(step.value), modifier: 'add',
                }));
            } else if (step.type === 'discount') {
                stepNum += 1;
                rows.push(stepRow({
                    num: stepNum,
                    label: strings.discount,
                    sub: step.eligible ? strings.discountEligibleSub : strings.discountIneligibleSub,
                    op: step.eligible ? '−' : '',
                    val: fmt0.format(step.value),
                    modifier: step.eligible ? 'discount' : 'muted',
                }));
            } else if (step.type === 'rounding') {
                stepNum += 1;
                rows.push(stepRow({
                    num: stepNum,
                    label: strings.rounding,
                    op: fmt2.format(step.before) + ' →',
                    val: fmt0.format(step.after),
                }));
            }
        });

        stepsEl.replaceChildren(...rows);
        // The total row is server-rendered outside <details> (views/policy-detail.ejs) so it
        // survives the panel being collapsed -- only its value is filled in here.
        totalEl.textContent = fmt0.format(result.total);
    }

    function updateSidebar(result) {
        document.getElementById('sidePrice').textContent = fmt0.format(result.total);
        document.getElementById('sSub').textContent = fmt0.format(result.subtotal);
        document.getElementById('sFee').textContent = fmt0.format(result.fee);
        document.getElementById('sDisc').textContent = result.discountEligible
            ? '−' + fmt0.format(result.discountAmount)
            : fmt0.format(0);
        document.getElementById('sTotal').textContent = fmt0.format(result.total);
    }

    function calculate() {
        const inputs = { days: Number(durationSelect.value) };
        riskSelects.forEach(function (select) {
            inputs[select.id] = select.value;
        });

        let result;
        try {
            result = window.calculatePremium(policy, inputs);
        } catch (err) {
            // Every option here comes from server-rendered, server-validated config (the
            // duration list is already filtered to this policy's own min/max — see
            // controllers/policyController.js), so calculatePremium should never actually
            // reject a selection made through this form. Caught defensively rather than
            // left to throw past this handler and blank the panel.
            return;
        }

        renderSteps(result);
        updateSidebar(result);
    }

    durationSelect.addEventListener('change', calculate);
    riskSelects.forEach(function (select) {
        select.addEventListener('change', calculate);
    });

    calculate();
});
