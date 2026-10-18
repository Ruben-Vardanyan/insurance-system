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
        annual_discount_percent: Number(calcCard.dataset.annualDiscountPercent),
    };
    const allowsPaymentFrequency = calcCard.dataset.allowsPaymentFrequency === 'true';
    // 'months' everywhere except Travel, which is sold in days -- decides which input name
    // calculatePremium expects. Server-rendered rather than re-derived from the type here.
    const termUnit = calcCard.dataset.termUnit;
    const strings = stringsEl.dataset;

    const durationSelect = document.getElementById('duration');
    const frequencyRadios = Array.from(document.querySelectorAll('.freq-radio'));
    const riskSelects = Array.from(document.querySelectorAll('.risk-input'));
    const stepsEl = document.getElementById('steps');
    const totalEl = document.getElementById('calcTotal');
    const periodTotalEl = document.getElementById('calcPeriodTotal');
    const periodLabelEl = document.getElementById('calcPeriodLabel');

    // What base_price is the price OF -- a month for the pro-rata types, the shortest trip
    // band for Travel. Read from shared/pricing.js rather than restated here, so the
    // label on step 1 can never disagree with the factor step 2 applies.
    const baseTerm = window.basePriceTerm(policy.policy_type_id);

    // The app's internal locale code isn't always the real BCP-47 tag ('am' is Armenian
    // here, not the ISO code for it — see utils/format.js) — same mapping, client-side.
    const LOCALE_TAGS = { am: 'hy-AM', en: 'en-US', ru: 'ru-RU' };
    const locale = document.documentElement.lang;
    // Chrome ships no Armenian number data, so hy-AM silently falls back to en-US ("25,000")
    // while the server-rendered figures on the same page (utils/format.js, Node with full ICU)
    // read "25 000" — the calculator changed format the moment it recalculated. Rebuild
    // CLDR's Armenian form from en-US output instead: digits grouped with a no-break space,
    // comma for decimals ("25 000", "34 285,71"), and 4-digit numbers left ungrouped (CLDR
    // minimumGroupingDigits = 2: "8000", but "12 500").
    function numberFormatter(maximumFractionDigits) {
        const tag = LOCALE_TAGS[locale] || LOCALE_TAGS.am;
        if (tag !== LOCALE_TAGS.am) {
            return new Intl.NumberFormat(tag, { maximumFractionDigits });
        }
        const grouped = new Intl.NumberFormat('en-US', { maximumFractionDigits });
        const plain = new Intl.NumberFormat('en-US', { maximumFractionDigits, useGrouping: false });
        return {
            format: function (n) {
                return (Math.abs(Number(n)) < 10000 ? plain : grouped).format(n)
                    .replace(/[,.]/g, function (c) { return c === ',' ? ' ' : ','; });
            },
        };
    }

    const fmt0 = numberFormatter(0);
    // The rows above the total are the EXACT, pre-rounding figures, so they keep their
    // fraction: a 30-day trip really is 34,285.71, and printing 34,286 there made the
    // subtotal look like it disagreed with the lines feeding it. Only rounded to whole
    // drams at the end, where fmt0 takes over. No minimumFractionDigits -- a term that
    // works out whole (540,000) has no fraction to show and shouldn't grow a ".00".
    const fmtExact = numberFormatter(2);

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

    function signedOp(delta) {
        return delta >= 0 ? '+' : '−';
    }

    // "1.20" -> "1.2", "1.11" stays "1.11", "1.00" -> "1.0" -- trims one trailing zero so a
    // round factor reads clean (1.0, 1.4) without hiding real precision on a rescaled one
    // (1.11, 2.57).
    function formatFactor(factor) {
        return factor.toFixed(2).replace(/(\.\d)0$/, '$1');
    }

    // The phrase-ready form of the selected term, inflected server-side where the language
    // needs it ("1 տարվա", completed by the template as "1 տարվա համար"). Falls back to the
    // dropdown's own text, which is what English and Russian use anyway.
    function selectedTermLabel() {
        const option = durationSelect.selectedOptions[0];
        return (option && option.dataset.termLabel) || (option ? option.textContent : '');
    }

    function periodLabelFor(frequency) {
        if (frequency === 'monthly') return strings.periodMonthly;
        if (frequency === 'once') return strings.periodOnce;
        return strings.periodAnnual;
    }

    // Annual only makes sense once the chosen term is a year or longer (shared/pricing.js
    // enforces the same 365-day line server-side); below that, "once" -- the whole (short)
    // term in a single payment -- is its place, never both, never neither. Re-run whenever
    // the duration changes so the two controls can never fall out of sync with each other
    // or with the engine that will reject a mismatched choice outright.
    function syncPaymentFrequencyAvailability() {
        const freqAnnual = document.getElementById('freqAnnual');
        const freqOnce = document.getElementById('freqOnce');
        if (!freqAnnual || !freqOnce) {
            return; // Travel: no plan choice at all.
        }
        const annualEligible = Number(durationSelect.value) >= 12; // months
        freqAnnual.disabled = !annualEligible;
        document.getElementById('freqAnnualLabel').hidden = !annualEligible;
        freqOnce.disabled = annualEligible;
        document.getElementById('freqOnceLabel').hidden = annualEligible;

        const checked = frequencyRadios.find(function (radio) { return radio.checked; });
        if (checked && checked.disabled) {
            document.getElementById('freqMonthly').checked = true;
        }
    }

    // Every line after the base price reads as a plain addition (a signed AMD amount you
    // can just sum), not a multiplication coefficient — the delta is exactly recoverable
    // from the running total each step already carries, so the underlying multiplicative
    // math in shared/pricing.js doesn't change to support this; only the display does.
    function renderSteps(result) {
        let stepNum = 0;
        let previousRunning = null;
        const rows = [];

        result.steps.forEach(function (step) {
            if (step.type === 'base') {
                stepNum += 1;
                previousRunning = step.value;
                rows.push(stepRow({
                    num: stepNum,
                    label: strings.base,
                    sub: baseTerm.unit === 'days'
                        ? interpolate(strings.baseTermPerDays, { days: baseTerm.perDays })
                        : strings.baseTermMonthly,
                    val: fmtExact.format(step.value),
                }));
            } else if (step.type === 'duration') {
                stepNum += 1;
                previousRunning = step.running;
                const sub = step.monthly
                    // Reuses the duration <select>'s own label rather than re-rendering the
                    // number, so it inflects correctly ("1 month", "20 years") without this
                    // file needing plural rules the project has nowhere else.
                    ? interpolate(strings.durationTerm, { term: selectedTermLabel() })
                    // Travel: spell out the day rate the trip is priced off.
                    : interpolate(strings.durationPerDay, { days: step.days, baseDays: step.baseDays });
                rows.push(stepRow({
                    num: stepNum,
                    label: strings.duration,
                    sub: sub,
                    // The term price REPLACES the base rate rather than adding to it: the
                    // base is "per month" (or per 7 days), and this line is what that rate
                    // comes to over the whole term -- 25,000/month for 3 months is 75,000,
                    // not "+50,000". The risk factors below then adjust that figure.
                    val: fmtExact.format(step.running),
                }));
            } else if (step.type === 'risk') {
                stepNum += 1;
                const delta = step.running - previousRunning;
                previousRunning = step.running;
                const select = document.getElementById(step.key);
                // Found via the enclosing .field, not label[for=key]: once main.js swaps a
                // calculator select for the custom listbox it re-points the label at the
                // trigger button, and a for=key lookup then matches nothing and falls back
                // to printing the raw input key ("ageBand") as the row's label.
                const field = select && select.closest('.field');
                const labelEl = field
                    ? field.querySelector('label')
                    : document.querySelector('label[for="' + step.key + '"]');
                const optionLabel = select ? select.selectedOptions[0].textContent : String(step.option);
                rows.push(stepRow({
                    num: stepNum,
                    label: labelEl ? labelEl.textContent : step.key,
                    sub: optionLabel + ' (' + formatFactor(step.factor) + ')',
                    op: signedOp(delta),
                    val: fmtExact.format(Math.abs(delta)),
                }));
            } else if (step.type === 'subtotal') {
                previousRunning = step.value;
                // Only worth a row when something is taken OFF it. With no discount this is
                // the same figure as the "Total for {term}" row below, and printing it twice
                // under the vaguer of the two names ("Subtotal" -- of what?) reads as an
                // extra step the customer has to reconcile. Where it does appear it is named
                // for the one job it does: the amount the discount comes off.
                if (!result.discountEligible) {
                    return;
                }
                rows.push(stepRow({
                    label: strings.beforeDiscount,
                    val: fmtExact.format(step.value),
                    modifier: 'subtotal',
                }));
            } else if (step.type === 'discount') {
                // Only shown once it's actually saving the customer something -- a
                // "Discount: 0" row with a hint to switch plans told nobody anything they
                // hadn't already decided by picking Monthly or Pay in full.
                if (!step.eligible) {
                    return;
                }
                stepNum += 1;
                previousRunning = step.running;
                rows.push(stepRow({
                    num: stepNum,
                    label: strings.discount,
                    sub: interpolate(strings.discountEligibleSub, { percent: step.percent }),
                    op: '−',
                    val: fmtExact.format(step.value),
                    modifier: 'discount',
                }));
            } else if (step.type === 'rounding') {
                // Repurposes the engine's rounding step (its .after IS result.total) to show
                // the whole-period total, labelled with the actual selected term ("Total for
                // 1 year") rather than a generic "whole period" -- reads the same text
                // already shown in the duration <select>, so the two can never disagree.
                // The sub-caption spells out the instalment arithmetic, which is also what
                // accounts for any gap from the subtotal above (under 1 ֏ a payment, since each
                // instalment is rounded to the whole dram): the term total is
                // the rounded instalment times the number of payments, not a separately
                // rounded figure.
                stepNum += 1;
                rows.push(stepRow({
                    num: stepNum,
                    label: interpolate(strings.totalForTerm, { term: selectedTermLabel() }),
                    // Only worth spelling out when there is more than one payment to
                    // multiply -- "1 × 44,380 ֏" beside a total of 44,380 explains nothing.
                    sub: result.period && result.period.count > 1
                        ? interpolate(strings.totalForTermSub, {
                            count: result.period.count,
                            amount: fmt0.format(result.period.amount),
                        })
                        : undefined,
                    val: fmt0.format(step.after),
                    modifier: 'subtotal',
                }));
            } else if (step.type === 'period') {
                // A single payment IS the term total shown on the row above -- repeating it
                // under a "Total per month" heading is the same figure twice. The fixed row
                // outside the panel still carries it, so nothing is lost.
                if (step.count === 1) {
                    return;
                }
                stepNum += 1;
                rows.push(stepRow({
                    num: stepNum,
                    label: periodLabelFor(step.frequency),
                    sub: interpolate(strings.periodCountSub, { count: step.count }),
                    val: fmt0.format(step.amount),
                    modifier: 'subtotal',
                }));
            }
        });

        stepsEl.replaceChildren(...rows);
        // The fixed row(s) are server-rendered outside <details> (views/policy-detail.ejs)
        // so they survive the panel being collapsed -- only their values are filled in here.
        // Travel has calcTotal only; every other type has calcPeriodTotal only (the
        // whole-period total moved inside the panel above, as the renamed 'rounding' step).
        if (totalEl) {
            totalEl.textContent = fmt0.format(result.total);
        }
        if (result.period && periodTotalEl) {
            periodTotalEl.textContent = fmt0.format(result.period.amount);
            periodLabelEl.textContent = periodLabelFor(result.period.frequency);
        }
    }

    function updateSidebar(result) {
        const heroAmount = result.period ? result.period.amount : result.total;
        document.getElementById('sidePrice').textContent = fmt0.format(heroAmount);
        // Exact figure, same as the panel's own row -- and shown on the same terms: it only
        // means something when a discount is coming off it.
        document.getElementById('sSubRow').hidden = !result.discountEligible;
        document.getElementById('sSub').textContent = fmtExact.format(result.subtotal);

        // Hidden rather than shown at 0 -- a discount line that never applies (monthly,
        // paying in full, or Travel) told a customer nothing they hadn't already decided
        // by picking that plan.
        document.getElementById('sDiscRow').hidden = !result.discountEligible;
        if (result.discountEligible) {
            document.getElementById('sDisc').textContent = '−' + fmtExact.format(result.discountAmount);
        }

        const sTotal = document.getElementById('sTotal');
        if (sTotal) {
            sTotal.textContent = fmt0.format(result.total);
        }

        if (result.period) {
            // Whole-term total, named for the term ("Total for 1 year"). Hidden when the
            // term is a single payment, where it would only restate the row beneath it.
            const termRow = document.getElementById('sTermRow');
            termRow.hidden = result.period.count === 1;
            if (!termRow.hidden) {
                document.getElementById('sTermLabel').textContent =
                    interpolate(strings.totalForTerm, { term: selectedTermLabel() });
                document.getElementById('sTerm').textContent = fmt0.format(result.total);
            }

            document.getElementById('sPeriod').textContent = fmt0.format(result.period.amount);
            document.getElementById('sPeriodLabel').textContent = periodLabelFor(result.period.frequency);
            let note = strings.sideNoteAnnual;
            if (result.period.frequency === 'monthly') note = strings.sideNoteMonthly;
            else if (result.period.frequency === 'once') note = strings.sideNoteOnce;
            document.getElementById('sideNote').textContent = note;
        }
    }

    function currentPaymentFrequency() {
        if (frequencyRadios.length === 0) {
            return 'once'; // Travel: no plan choice, always one payment.
        }
        const checked = frequencyRadios.find(function (radio) { return radio.checked; });
        return checked ? checked.value : 'monthly';
    }

    function calculate() {
        syncPaymentFrequencyAvailability();
        const inputs = { paymentFrequency: currentPaymentFrequency() };
        inputs[termUnit] = Number(durationSelect.value);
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
    frequencyRadios.forEach(function (radio) {
        radio.addEventListener('change', calculate);
    });
    riskSelects.forEach(function (select) {
        select.addEventListener('change', calculate);
    });

    calculate();
});
