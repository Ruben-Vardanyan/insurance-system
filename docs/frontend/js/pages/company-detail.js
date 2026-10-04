// company-detail.js — renders company.html?slug=<slug> for any of the 5 companies.
(function () {
    const D = window.InsureData;
    const C = window.Cards;
    const {t, escapeHtml: esc} = window.I18n;

    const slug = new URLSearchParams(window.location.search).get('slug');
    const company = D.companies.find((c) => c.slug === slug);
    const root = document.getElementById('detailRoot');
    if (!company || !root) {
        window.location.replace('company-list.html');
        return;
    }

    const own = D.policiesOfCompany(company.id);
    const typeIds = [...new Set(own.map((p) => p.policy_type_id))];
    const name = C.companyName(company);
    const host = company.site_url.replace(/^https?:\/\//, '');
    const tel = company.phone.replace(/[^+\d]/g, '');

    document.title = `InsureNow — ${name}`;

    root.innerHTML = `
	<div class="wrap">
		<div class="card co-hero">
			<div class="co-head">
				<div class="logo-tile lg">${esc(name.trim().charAt(0).toUpperCase())}</div>
				<div class="co-titles">
					<h1 class="serif">${esc(name)}</h1>
					<div class="co-meta">${esc(t('companies.activePolicies', {count: own.length}))}</div>
					<div class="co-tags">${typeIds.map((id) => `<span class="tag">${esc(C.typeName(D.typeById[id]))}</span>`).join('')}</div>
				</div>
				<div class="rating-badge lg">★ ${Number(company.rating).toFixed(1)}</div>
			</div>
			<div class="co-contact">
				<a class="co-c-item" href="${esc(company.site_url)}" target="_blank" rel="noopener">🌐 ${esc(host)}</a>
				<a class="co-c-item" href="mailto:${esc(company.email)}">✉️ ${esc(company.email)}</a>
				<a class="co-c-item" href="tel:${esc(tel)}">📞 ${esc(company.phone)}</a>
			</div>
		</div>

		<div class="co-body">
			<div class="co-main">
				<h2 class="co-sec-title">${esc(t('nav.policies'))}</h2>
				<div class="policy-grid">${own.map(C.policyCard).join('')}</div>
			</div>
		</div>
	</div>`;
})();
