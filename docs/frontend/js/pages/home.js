// Home: type tiles, top companies (rating DESC) and the cheapest policy of each kind from data.js.
(function () {
    const D = window.InsureData;
    const C = window.Cards;
    const esc = window.I18n.escapeHtml;

    document.getElementById('typeGrid').innerHTML = D.policyTypes.map((type) => `
		<a class="type-tile" href="policy-browse.html?type=${type.id}">
			<div class="ti">${C.TYPE_ICONS[type.key]}</div>
			<div class="tl">${esc(C.typeName(type))}</div>
		</a>`).join('');

    const topCompanies = D.companies.slice().sort((a, b) => b.rating - a.rating).slice(0, 3);
    document.getElementById('companyGrid').innerHTML = topCompanies.map(C.companyCard).join('');

    // Six cards: the cheapest policy first, ties broken by company rating (the browse order).
    const topPolicies = D.policies.slice().sort((a, b) =>
        a.base_price - b.base_price || D.companyById[b.company_id].rating - D.companyById[a.company_id].rating || a.id - b.id).slice(0, 6);
    document.getElementById('policyGrid').innerHTML = topPolicies.map(C.policyCard).join('');
})();
