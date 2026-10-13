// confirmation.js — the receipt for confirmation.html?id=<purchase id>.
// The browser-side version of the live confirmationView + utils/purchaseRecord.js#buildReceipt.
// A receipt reports what was CHARGED, so every figure comes off the saved record — nothing
// is re-priced through js/pricing.js (decision D28): the catalogue is free to change after
// a sale, and a receipt must not change with it.
(function () {
	const D = window.InsureData;
	const C = window.Cards;
	const PD = window.PurchaseDates;
	const {t, formatAmd, formatCoverage, formatDate, escapeHtml: esc} = window.I18n;
	const root = document.getElementById('confRoot');

	const session = window.Auth.session();
	if (!session || !root) return; // guard.js is already redirecting to login

	// Owner-scoped lookup: another customer's purchase id simply finds nothing.
	const purchase = window.Purchases.getForUser(new URLSearchParams(window.location.search).get('id'), session.email);
	const policy = purchase && D.policyById[purchase.policyId];
	if (!policy) {
		window.location.replace(window.Auth.homeFor(session));
		return;
	}

	const company = D.companyById[policy.company_id];
	const type = D.typeById[policy.policy_type_id];
	const isTravel = policy.policy_type_id === PD.TRAVEL_POLICY_TYPE_ID;
	const termUnit = window.basePriceTerm(policy.policy_type_id).unit;
	const start = PD.fromIsoDate(purchase.startDate);
	const end = PD.fromIsoDate(purchase.endDate);
	const term = isTravel ? PD.daysBetween(start, end) : PD.monthsBetween(start, end);

	const total = Number(purchase.calculatedPrice);
	const discount = Number(purchase.discountAmount);
	const paid = Number(purchase.payment.amount);
	const periodKey = {
		monthly: 'detail.calc.step.periodMonthly',
		annual: 'detail.calc.step.periodAnnual',
		once: 'detail.calc.step.periodOnce',
	}[purchase.paymentFrequency];
	// Exact: the engine builds the total AS instalment × count.
	const periodCount = isTravel || paid <= 0 ? null : Math.round(total / paid);
	const cardMask = purchase.payment.first4 && purchase.payment.last4
		? `${purchase.payment.first4} •••• ${purchase.payment.last4}` : null;

	const kv = (k, v, vCls) => `<div class="kv"><span class="k">${esc(k)}</span><span class="v${vCls ? ' ' + vCls : ''}">${v}</span></div>`;
	const infoBox = (k, v, vCls) => `<div class="info-box"><div class="k">${esc(k)}</div><div class="v${vCls ? ' ' + vCls : ''}">${v}</div></div>`;

	root.innerHTML = `
		<div class="card conf-hero">
			<div class="conf-check">✓</div>
			<h1 class="serif">${esc(t('checkout.confirmedTitle'))}</h1>
			<p>${esc(t('checkout.confirmedSubtitle'))}</p>
			<div class="conf-ref">
				<div class="ref-k">${esc(t('checkout.policyReference'))}</div>
				<div class="ref-v">${esc(purchase.reference)}</div>
			</div>
			<div class="conf-cta">
				<a class="btn btn-primary btn-lg" href="dashboard.html">${esc(t('checkout.goToDashboard'))}</a>
			</div>
		</div>

		<div class="card">
			<div class="conf-policy">
				${C.logoTile(company)}
				<div>
					<div class="cp-company">${esc(C.companyName(company))} · ★ ${Number(company.rating).toFixed(1)}</div>
					<h2 class="cp-title">${esc(C.policyTitle(policy))}</h2>
				</div>
			</div>
			${C.typePill(type)}

			<div class="info-grid conf-info">
				${infoBox(t('checkout.status'), `● ${esc(t('status.' + purchase.statusName))}`, 'green')}
				${infoBox(t('checkout.startDate'), esc(formatDate(start)))}
				${infoBox(t('checkout.endDate'), esc(formatDate(end)))}
				${infoBox(t('checkout.duration'), esc(window.CalcConfig.durationLabel(term, termUnit)))}
				${infoBox(t('policy.maxCoverage'), esc(formatCoverage(policy.max_coverage_amount)))}
				${infoBox(t('checkout.claimResponse'), esc(t('checkout.claimResponseValue')))}
			</div>

			<div class="conf-pay">
				${kv(t('checkout.paymentMethod'), esc([t('checkout.method.card'), purchase.payment.provider, cardMask].filter(Boolean).join(' · ')))}
				${kv(t('checkout.paymentDate'), esc(formatDate(PD.fromIsoDate(purchase.payment.date))))}
				${discount > 0 ? kv(t('detail.calc.step.beforeDiscount'), esc(formatAmd(total + discount)))
		+ kv(t('detail.calc.step.discountWithPercent', {percent: Number(purchase.discountPercent)}), `−${esc(formatAmd(discount))}`, 'green') : ''}
				${kv(t('checkout.totalForTerm'), esc(formatAmd(total)))}
				${isTravel ? '' : kv(t(periodKey), `${esc(formatAmd(paid))} <small class="os-count">× ${periodCount}</small>`)}
				${kv(t('checkout.paidToday'), esc(formatAmd(paid)), 'accent')}
				${purchase.nextPaymentDate ? kv(t('checkout.nextPayment'), esc(formatDate(PD.fromIsoDate(purchase.nextPaymentDate)))) : ''}
			</div>
		</div>`;
})();
