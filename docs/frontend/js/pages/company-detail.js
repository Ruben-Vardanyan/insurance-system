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

    // ORDER BY pt.id, p.title_am — the live query's order, not data.js's. Policies of one
    // type are listed by Armenian title (Պ before Ս: "Auto Premium" before "Auto Standard").
    const own = D.policiesOfCompany(company.id).slice()
        .sort((a, b) => a.policy_type_id - b.policy_type_id || a.title_am.localeCompare(b.title_am));
    const typeIds = [...new Set(own.map((p) => p.policy_type_id))];
    const name = C.companyName(company);
    const host = company.site_url ? company.site_url.replace(/^https?:\/\//, '').replace(/\/$/, '') : '';
    const tel = company.phone ? company.phone.replace(/[^+\d]/g, '') : '';

    // Every contact column is nullable in the schema; render only the ones the company has.
    const contacts = [
        company.site_url && `<a class="co-c-item" href="${esc(company.site_url)}" rel="noopener noreferrer" target="_blank">🌐 ${esc(host)}</a>`,
        company.email && `<a class="co-c-item" href="mailto:${esc(company.email)}">✉️ ${esc(company.email)}</a>`,
        company.phone && `<a class="co-c-item" href="tel:${esc(tel)}">📞 ${esc(company.phone)}</a>`,
    ].filter(Boolean);

    document.title = `${name} — InsureNow`;

    root.innerHTML = `
	<div class="wrap">
		<div class="card co-hero">
			<div class="co-head">
				${C.logoTile(company, 'lg')}
				<div class="co-titles">
					<h1 class="serif">${esc(name)}</h1>
					<div class="co-meta">${esc(t('companies.activePolicies', {count: own.length}))}</div>
					${typeIds.length ? `<div class="co-tags">${typeIds.map((id) => `<span class="tag">${esc(C.typeName(D.typeById[id]))}</span>`).join('')}</div>` : ''}
				</div>
				<div class="rating-badge lg">★ ${Number(company.rating).toFixed(1)}</div>
			</div>
			${contacts.length ? `<div class="co-contact">${contacts.join('')}</div>` : ''}
		</div>

		<div class="co-body">
			<div class="co-main">
				<h2 class="co-sec-title">${esc(t('companies.policies'))}</h2>
				${own.length
        ? `<div class="policy-grid">${own.map(C.policyCard).join('')}</div>`
        : `<div class="card co-empty">${esc(t('companies.noPolicies'))}</div>`}
			</div>
		</div>
	</div>`;
})();
