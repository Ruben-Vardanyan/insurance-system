// cards.js — the wireframes' card markup, built from data.js. Shared by Home, Browse,
// Companies and the company pages so a card looks and links the same everywhere.
(function () {
	const {t, localize, formatAmd, formatCoverage, formatDurationRange, escapeHtml: esc} = window.I18n;
	const D = window.InsureData;

	const TYPE_ICONS = {auto: '🚗', health: '🏥', life: '💼', property: '🏠', travel: '✈️'};

	const typeName = (type) => localize(type, 'name');
	const companyName = (company) => localize(company, 'name');
	const policyTitle = (policy) => localize(policy, 'title');
	const policyHref = (policy) => `policy.html?slug=${policy.slug}`;
	const companyHref = (company) => `company.html?slug=${company.slug}`;
	const initial = (company) => esc(companyName(company).trim().charAt(0).toUpperCase());
	// Average of the company's 1–5 star reviews (Task 15), or "—" with none yet — the live
	// app's utils/format.js formatRating.
	const rating = (company) => (company.rating === null || company.rating === undefined
		? '—' : Number(company.rating).toFixed(1));

	// "Company · ★ 4.7" as a link to the company page — every such line on the live site is
	// one (Task 15). newTab: on checkout / instalment / claim forms, so leaving to read about
	// the company doesn't lose a half-filled form (the live views' target="_blank").
	// cls: 'company-link' for a text line, 'tag tag-link' for a pill. sep: ' · ' or '<br/>'.
	function companyLine(company, opts) {
		const o = Object.assign({cls: 'company-link', sep: ' · ', newTab: false}, opts);
		return `<a class="${o.cls}" href="${companyHref(company)}"${o.newTab ? ' target="_blank" rel="noopener"' : ''}>${esc(companyName(company))}${o.sep}★ ${rating(company)}</a>`;
	}

	// The tile's content: the company logo when it has one, else its initial — the same
	// branch the real app's partials take on logo_url. alt is the name, as there.
	const logoInner = (company) => (company.logo
		? `<img src="${company.logo}" alt="${esc(companyName(company))}">`
		: initial(company));
	const logoTile = (company, size) => `<div class="logo-tile${size ? ` ${size}` : ''}">${logoInner(company)}</div>`;

	function priceFrom(policy) {
		const type = D.typeById[policy.policy_type_id];
		const key = type.key === 'travel' ? 'policy.priceFrom' : 'policy.priceFromMonthly';
		return t(key, {amount: formatAmd(policy.base_price)});
	}

	function typePill(type) {
		return `<div class="type-pill">${TYPE_ICONS[type.key]} ${esc(typeName(type))}</div>`;
	}

	function policyCard(policy) {
		const company = D.companyById[policy.company_id];
		const type = D.typeById[policy.policy_type_id];
		return `
<div class="policy-card">
	<div class="pc-head">
		${logoTile(company, 'sm')}
		<div class="pc-titles">
			<div class="pc-company">${companyLine(company)}</div>
			<div class="pc-name">${esc(policyTitle(policy))}</div>
		</div>
	</div>
	${typePill(type)}
	<div class="pc-stats">
		<div><div class="s-v">${esc(formatCoverage(policy.max_coverage_amount))}</div><div class="s-k">${esc(t('policy.maxCoverage'))}</div></div>
		<div><div class="s-v">${esc(formatDurationRange(policy.min_duration_days, policy.max_duration_days))}</div><div class="s-k">${esc(t('policy.duration'))}</div></div>
	</div>
	<div class="pc-foot">
		<div class="price">${esc(priceFrom(policy))}</div>
		<div class="pc-actions">
			<button type="button" class="btn btn-outline btn-sm js-compare-toggle" data-policy-id="${policy.id}" data-policy-type-id="${policy.policy_type_id}">${esc(t('policy.compare'))}</button>
			<a class="btn btn-primary btn-sm" href="${policyHref(policy)}">${esc(t('policy.view'))}</a>
		</div>
	</div>
</div>`;
	}

	function companyCard(company) {
		const own = D.policiesOfCompany(company.id);
		const typeIds = [...new Set(own.map((p) => p.policy_type_id))];
		const tags = typeIds.map((id) => `<span class="tag">${esc(typeName(D.typeById[id]))}</span>`).join('');
		return `
<a class="company-card" href="${companyHref(company)}">
	<div class="cc-top">
		${logoTile(company)}
		<div class="rating-badge">★ ${rating(company)}</div>
	</div>
	<div class="cc-name">${esc(companyName(company))}</div>
	<div class="cc-meta">${esc(t('companies.activePolicies', {count: own.length}))}</div>
	<div class="cc-tags">${tags}</div>
</a>`;
	}

	window.Cards = {
		TYPE_ICONS,
		typeName,
		companyName,
		policyTitle,
		policyHref,
		companyHref,
		rating,
		companyLine,
		logoInner,
		logoTile,
		priceFrom,
		typePill,
		policyCard,
		companyCard
	};
})();
