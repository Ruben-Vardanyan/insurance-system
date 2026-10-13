// Home: type tiles, top companies and top policies from data.js — same selection rules as
// the real app's controllers/homeController.js.
(function () {
    const D = window.InsureData;
    const C = window.Cards;
    const esc = window.I18n.escapeHtml;

    // The tag text sits as a bare text node after the dot, exactly like views/home.ejs.
    // It cannot be a data-i18n <span>: `.hero-tag span` is the dot itself.
    document.getElementById('heroTag').append(window.t('home.heroTag'));

    document.getElementById('typeGrid').innerHTML = D.policyTypes.map((type) => `
		<a class="type-tile" href="policy-browse.html?type=${type.id}">
			<div class="ti">${C.TYPE_ICONS[type.key]}</div>
			<div class="tl">${esc(C.typeName(type))}</div>
		</a>`).join('');

    // ORDER BY c.rating DESC, c.name_am LIMIT 3
    const topCompanies = D.companies.slice()
        .sort((a, b) => b.rating - a.rating || a.name_am.localeCompare(b.name_am))
        .slice(0, 3);
    document.getElementById('companyGrid').innerHTML = topCompanies.map(C.companyCard).join('');

    // Decision D8: the cheapest policy of each type (one card per type tile above), plus the
    // cheapest runner-up across all types as a sixth card. Ties: cheaper, then better-rated
    // company, then lower id. Displayed in type order, so the runner-up sits beside its own type.
    const rating = (p) => D.companyById[p.company_id].rating;
    const rank = (a, b) => a.base_price - b.base_price || rating(b) - rating(a) || a.id - b.id;

    const ranked = [];
    D.policyTypes.forEach((type) => {
        D.policies.filter((p) => p.policy_type_id === type.id).sort(rank).slice(0, 2)
            .forEach((policy, i) => ranked.push({policy, rn: i + 1}));
    });

    const topPolicies = ranked
        .sort((a, b) => a.rn - b.rn || a.policy.base_price - b.policy.base_price || a.policy.id - b.policy.id)
        .slice(0, 6)
        .map((r) => r.policy)
        .sort((a, b) => a.policy_type_id - b.policy_type_id || a.base_price - b.base_price || a.id - b.id);
    document.getElementById('policyGrid').innerHTML = topPolicies.map(C.policyCard).join('');
})();
