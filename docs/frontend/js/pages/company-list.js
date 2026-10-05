// company-list.js — search and type chips over the companies in data.js.
// Filters live in the URL (?q=&type=); order is rating DESC like the live app.
(function () {
    const D = window.InsureData;
    const C = window.Cards;
    const {t, escapeHtml: esc} = window.I18n;

    const query = new URLSearchParams(window.location.search);
    const q = (query.get('q') || '').trim();
    // parseInt, as the controller does: "?type=2abc" still means 2 there.
    const typeRaw = Number.parseInt(query.get('type'), 10);
    const typeId = Number.isInteger(typeRaw) && typeRaw > 0 ? typeRaw : null;

    const href = (type) => {
        const out = new URLSearchParams();
        if (q) out.set('q', q);
        if (type) out.set('type', type);
        const text = out.toString();
        return 'company-list.html' + (text ? '?' + text : '');
    };

    const matches = (company) => {
        if (q && !['am', 'en', 'ru'].some((l) => company['name_' + l].toLowerCase().includes(q.toLowerCase()))) return false;
        if (typeId && !D.policiesOfCompany(company.id).some((p) => p.policy_type_id === typeId)) return false;
        return true;
    };

    // ORDER BY c.rating DESC, c.name_am
    const results = D.companies.filter(matches).sort((a, b) => b.rating - a.rating || a.name_am.localeCompare(b.name_am));

    document.addEventListener('DOMContentLoaded', () => {
        document.getElementById('searchInput').value = q;
        document.getElementById('searchHidden').innerHTML = typeId ? `<input type="hidden" name="type" value="${typeId}">` : '';
        document.getElementById('typeChips').innerHTML =
            `<a class="chip${typeId ? '' : ' active'}" href="${href(null)}">${esc(t('companies.allTypes'))}</a>`
            + D.policyTypes.map((type) => `<a class="chip${typeId === type.id ? ' active' : ''}" href="${href(type.id)}">${C.TYPE_ICONS[type.key]} ${esc(C.typeName(type))}</a>`).join('');
        document.getElementById('companyGrid').innerHTML = results.map(C.companyCard).join('');
        document.getElementById('emptyNote').hidden = results.length > 0;
    });
})();
