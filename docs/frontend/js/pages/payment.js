// payment.js — checkout for payment.html?slug=&duration=&paymentFrequency=&<risk inputs>.
// The browser-side version of the live app's controllers/purchaseController.js:
//   checkoutView   -> render(): price the selection, fill in the order summary
//   submitPurchase -> submit(): validate, "authorise" the card, record the purchase
// NEVER TRUST A PRICE FROM THE URL. Only the term, the plan and the risk options are read
// from it, and js/pricing.js (a copy of shared/pricing.js) prices them — exactly as the
// server does. An invalid selection is sent back to the policy page, as on the live site.
(function () {
	const D = window.InsureData;
	const C = window.Cards;
	const PD = window.PurchaseDates;
	const {t, formatAmd, formatDate, escapeHtml: esc} = window.I18n;

	const query = new URLSearchParams(window.location.search);
	const policy = D.policies.find((p) => p.slug === query.get('slug'));
	if (!policy) {
		window.location.replace('policy-browse.html');
		return;
	}
	const session = window.Auth.session();
	if (!session) return; // guard.js is already redirecting to login

	// ---- buildQuote: the request's selection -> validated inputs -> price ----
	// Booleans arrive as 'true'/'false'; stored as real booleans, like rating_inputs.
	const normalizeRiskValue = (v) => (v === 'true' ? true : v === 'false' ? false : v);

	function buildQuote() {
		const isTravel = policy.policy_type_id === PD.TRAVEL_POLICY_TYPE_ID;
		const config = window.CalcConfig.get(policy.policy_type_id);
		const term = Number.parseInt(query.get('duration'), 10);
		const inputs = isTravel ? {days: term} : {months: term};
		// Travel has no plan choice; 'monthly' by convention (the engine ignores it).
		inputs.paymentFrequency = isTravel ? 'monthly' : query.get('paymentFrequency');
		const ratingInputs = {};
		config.riskInputs.forEach((input) => {
			ratingInputs[input.key] = normalizeRiskValue(query.get(input.key));
			inputs[input.key] = ratingInputs[input.key];
		});
		// Throws (status 400) on an out-of-range term, unknown option, or a plan that
		// doesn't suit the term — see js/pricing.js's assertions.
		const pricing = window.calculatePremium(policy, inputs);
		return {term, isTravel, paymentFrequency: inputs.paymentFrequency, ratingInputs, pricing};
	}

	let quote;
	try {
		quote = buildQuote();
	} catch (err) {
		// A stale bookmark or a hand-edited URL: back to where the term and plan are chosen.
		window.location.replace(C.policyHref(policy));
		return;
	}

	const company = D.companyById[policy.company_id];
	const termUnit = window.basePriceTerm(policy.policy_type_id).unit;
	const {pricing} = quote;
	const startDate = PD.today();
	const endDate = PD.computeEndDate(startDate, quote.term, policy.policy_type_id);
	const nextPaymentDate = PD.computeNextPaymentDate(startDate, quote.paymentFrequency, pricing.period, policy.policy_type_id);
	// Charged today: one instalment for a multi-period plan, else the whole total.
	const chargedNow = pricing.period ? pricing.period.amount : pricing.total;

	// ---- the order summary (purchaseController.js#buildOrderSummary) ----
	// periodLabel names the recurring AMOUNT ("Total per month"); planLabel names the PLAN
	// ("Monthly") — two rows, two different labels.
	const periodLabelKey = {
		monthly: 'detail.calc.step.periodMonthly',
		annual: 'detail.calc.step.periodAnnual',
		once: 'detail.calc.step.periodOnce',
	}[quote.paymentFrequency];
	const planLabelKey = {
		monthly: 'detail.calc.paymentFrequency.monthly',
		annual: 'detail.calc.paymentFrequency.annualPlain',
		once: 'checkout.planOnce',
	}[quote.paymentFrequency];
	const showDiscount = pricing.discountEligible && pricing.discountAmount > 0;
	const kv = (k, v, cls) => `<div class="kv${cls ? ' ' + cls : ''}"><span class="k">${esc(k)}</span><span class="v">${v}</span></div>`;

	document.getElementById('orderSummary').innerHTML = `
		<h2 class="card-title">${esc(t('checkout.orderSummary'))}</h2>
		<div class="os-policy">
			${C.logoTile(company, 'sm')}
			<div>
				<div class="os-company">${esc(C.companyName(company))} · ★ ${Number(company.rating).toFixed(1)}</div>
				<div class="os-name">${esc(C.policyTitle(policy))}</div>
			</div>
		</div>
		${kv(t('checkout.startDate'), esc(formatDate(startDate)))}
		${kv(t('checkout.endDate'), esc(formatDate(endDate)))}
		${kv(t('checkout.duration'), esc(window.CalcConfig.durationLabel(quote.term, termUnit)))}
		${pricing.period ? kv(t('checkout.paymentPlan'), esc(t(planLabelKey))) : ''}
		<div class="os-gap"></div>
		${showDiscount ? kv(t('detail.calc.step.beforeDiscount'), esc(formatAmd(pricing.subtotal)))
		+ `<div class="kv"><span class="k">${esc(t('detail.calc.step.discountWithPercent', {percent: Number(policy.annual_discount_percent)}))}</span><span class="v green">−${esc(formatAmd(pricing.discountAmount))}</span></div>` : ''}
		${kv(t('checkout.totalForTerm'), esc(formatAmd(pricing.total)))}
		${pricing.period ? kv(t(periodLabelKey), `${esc(formatAmd(pricing.period.amount))} <small class="os-count">× ${pricing.period.count}</small>`) : ''}
		${kv(t('checkout.payingToday'), esc(formatAmd(chargedNow)), 'total')}
		${nextPaymentDate ? kv(t('checkout.nextPayment'), esc(formatDate(nextPaymentDate)), 'os-next') : ''}
		<button class="btn btn-primary btn-block btn-lg os-pay" type="submit" data-pay-button>${esc(t('checkout.pay'))}</button>
		<div class="os-trust">
			<span>${esc(t('checkout.trustSsl'))}</span>
			<span>${esc(t('checkout.trustRefund'))}</span>
			<span>${esc(t('checkout.trustInstant'))}</span>
		</div>
		<p class="os-terms">${esc(t('checkout.termsPrefix'))} <a href="terms-of-service.html">${esc(t('footer.terms'))}</a> ${esc(t('checkout.and'))} <a href="privacy-policy.html">${esc(t('footer.privacyPolicy'))}</a>.</p>`;

	// ---- the form: account name (read-only) and the billing details used last time ----
	const form = document.getElementById('payForm');
	const field = (name) => form.elements[name];
	document.getElementById('fname').value = `${session.firstName} ${session.lastName}`;
	const lastBilling = window.Purchases.billingFor(session.email) || {};
	['country', 'city', 'address', 'idDocumentNumber'].forEach((name) => {
		field(name).value = lastBilling[name] || '';
	});

	// ---- validation: utils/billingValidators.js + utils/cardPayment.js, in that order ----
	// First failing rule per field, same as the server's fieldErrors().
	const R = window.CardRules;
	const RULES = [
		['country', (v) => v.trim() !== '', 'validation.countryRequired'],
		['city', (v) => v.trim() !== '', 'validation.cityRequired'],
		['address', (v) => v.trim() !== '', 'validation.addressRequired'],
		['idDocumentNumber', (v) => v.trim().length >= 4 && v.trim().length <= 50, 'validation.idDocumentRequired'],
		['cardholderName', (v) => v.trim() !== '', 'validation.cardholderNameRequired'],
		['cardNumber', (v) => R.isValidNumber(v), 'validation.cardNumberInvalid'],
		['cardNumber', (v) => R.detectBrand(v) !== null, 'validation.cardBrandUnsupported'],
		['expiry', (v) => /^\d{2}\s*\/\s*\d{2}$/.test(v.trim()), 'validation.expiryInvalid'],
		['cvv', (v) => /^\d{3,4}$/.test(v.trim()), 'validation.cvvInvalid'],
	];

	function validate() {
		const errors = {};
		RULES.forEach(([name, ok, key]) => {
			if (!errors[name] && !ok(field(name).value)) errors[name] = t(key);
		});
		return errors;
	}

	// The same page the live server re-renders with errors: one message at the end of each
	// failing .field, the card number and CVV blanked (never redisplayed), and the reader
	// taken straight to the first problem (public/js/cardForm.js).
	function showErrors(errors) {
		form.querySelectorAll('.field-error').forEach((el) => el.remove());
		form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
		field('cardNumber').value = '';
		field('cvv').value = '';
		document.getElementById('cardBrand').textContent = '';

		Object.keys(errors).forEach((name) => {
			const input = field(name);
			const p = document.createElement('p');
			p.className = 'field-error';
			p.textContent = errors[name];
			input.closest('.field').appendChild(p);
			input.setAttribute('aria-invalid', 'true');
		});

		// The first message ON THE PAGE, not in rule order: the card section sits above
		// billing, so that is where the reader should land (public/js/cardForm.js).
		const input = form.querySelector('.field-error').closest('.field').querySelector('input');
		// 'instant': html carries scroll-behavior: smooth, which would animate the jump.
		input.scrollIntoView({block: 'center', behavior: 'instant'});
		input.focus({preventScroll: true});
	}

	// ---- submitPurchase ----
	const GATEWAY_DELAY_MS = 1500; // utils/cardPayment.js — the simulated authorisation

	form.addEventListener('submit', (e) => {
		e.preventDefault();
		const errors = validate();
		if (Object.keys(errors).length) {
			showErrors(errors);
			return;
		}

		// No double charge from an impatient second click, and the wait reads as work.
		const payButton = form.querySelector('[data-pay-button]');
		payButton.disabled = true;
		payButton.classList.add('is-processing');
		payButton.textContent = t('checkout.processing');

		const billing = {
			country: field('country').value.trim(),
			city: field('city').value.trim(),
			address: field('address').value.trim(),
			idDocumentNumber: field('idDocumentNumber').value.trim(),
		};
		const digits = R.normalize(field('cardNumber').value);

		setTimeout(() => {
			// The four writes of the live transaction, as one record: billing onto the account,
			// the purchase, its first payment. calculatedPrice is the WHOLE-TERM total from
			// js/pricing.js; the payment is the first instalment only.
			window.Purchases.saveBilling(session.email, billing);
			const saved = window.Purchases.add({
				userEmail: session.email,
				policyId: policy.id,
				startDate: PD.toIsoDate(startDate),
				endDate: PD.toIsoDate(endDate),
				statusName: 'active',
				calculatedPrice: pricing.total,
				ratingInputs: quote.ratingInputs,
				billingDetails: Object.assign({fullName: `${session.firstName} ${session.lastName}`}, billing),
				paymentFrequency: quote.paymentFrequency,
				discountPercent: pricing.discountEligible ? Number(policy.annual_discount_percent) : 0,
				discountAmount: pricing.discountAmount,
				nextPaymentDate: nextPaymentDate ? PD.toIsoDate(nextPaymentDate) : null,
				payment: {
					method: 'card',
					provider: R.detectBrand(digits),
					first4: digits.slice(0, 4),
					last4: digits.slice(-4),
					amount: chargedNow,
					date: PD.toIsoDate(startDate),
				},
			});
			// replace(), the static stand-in for the live POST -> redirect -> GET: Back from
			// the receipt does not land on a form that would buy the policy a second time.
			window.location.replace(`confirmation.html?id=${saved.id}`);
		}, GATEWAY_DELAY_MS);
	});
})();
