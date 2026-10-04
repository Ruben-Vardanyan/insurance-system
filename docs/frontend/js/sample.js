// sample.js — the static account/claim/admin pages carry wireframe sample data. This script
// renders that data in the visitor's language, from the same catalogue (data.js) the real
// pages use, so a sample row never says "Comprehensive Auto Shield" in an Armenian UI.
// Load after js/cards.js and before js/main.js (it runs once, at script time).
//
//   data-policy="2"          -> the policy's localised title
//   data-company="1"         -> the company's localised name
//   data-company-line="1"    -> "Ararat Insurance · ★ 9.2"
//   data-type-pill="1"       -> "🚗 Auto"
//   data-initial="1"         -> the company's initial letter (logo tile)
//   data-date="2026-09-10"   -> localised long date
//   data-amd="45000"         -> "45 000 ֏"
//   data-coverage="10000000" -> "10M ֏"
//   data-policy-details="2"  -> the policy's localised description
//   data-coverage-list="2" data-covered="yes|no" -> the policy's covered / excluded feature <li>s
//   data-i18n-params values  -> "@date:2026-09-10", "@amd:45000", "@policy:2" are resolved
//                               before i18n.js interpolates them
(function () {
    const {formatAmd, formatCoverage, formatDate, localize, escapeHtml: esc} = window.I18n;
    const D = window.InsureData;
    const C = window.Cards;

    const localDate = (iso) => {
        const [y, m, d] = iso.split('-').map(Number);
        return formatDate(new Date(y, m - 1, d));
    };

    const RESOLVERS = {
        date: localDate,
        amd: (v) => formatAmd(Number(v)),
        coverage: (v) => formatCoverage(Number(v)),
        policy: (v) => C.policyTitle(D.policyById[v]),
        company: (v) => C.companyName(D.companyById[v]),
    };

    document.querySelectorAll('[data-policy]').forEach((el) => {
        el.textContent = C.policyTitle(D.policyById[el.dataset.policy]);
    });
    document.querySelectorAll('[data-company]').forEach((el) => {
        el.textContent = C.companyName(D.companyById[el.dataset.company]);
    });
    document.querySelectorAll('[data-company-line]').forEach((el) => {
        const company = D.companyById[el.dataset.companyLine];
        el.textContent = `${C.companyName(company)} · ★ ${Number(company.rating).toFixed(1)}`;
    });
    document.querySelectorAll('[data-type-pill]').forEach((el) => {
        const type = D.typeById[el.dataset.typePill];
        el.textContent = `${C.TYPE_ICONS[type.key]} ${C.typeName(type)}`;
    });
    document.querySelectorAll('[data-initial]').forEach((el) => {
        el.textContent = C.companyName(D.companyById[el.dataset.initial]).trim().charAt(0).toUpperCase();
    });
    document.querySelectorAll('[data-date]').forEach((el) => {
        el.textContent = localDate(el.dataset.date);
    });
    document.querySelectorAll('[data-amd]').forEach((el) => {
        el.textContent = formatAmd(Number(el.dataset.amd));
    });
    document.querySelectorAll('[data-coverage]').forEach((el) => {
        el.textContent = formatCoverage(Number(el.dataset.coverage));
    });

    document.querySelectorAll('[data-policy-details]').forEach((el) => {
        el.textContent = localize(D.policyById[el.dataset.policyDetails], 'details');
    });
    document.querySelectorAll('[data-coverage-list]').forEach((el) => {
        const wantCovered = el.dataset.covered === 'yes';
        el.innerHTML = D.getCoverage(Number(el.dataset.coverageList)).filter((row) => row.covered === wantCovered).map((row) => {
            const sub = row.covered ? D.formatCoverageState(row.state, window.I18n.locale, formatAmd) : '';
            return `<li><span class="icon-dot ${wantCovered ? 'yes' : 'no'}">${wantCovered ? '✓' : '✕'}</span><div><div class="cov-n">${esc(localize(row.feature, 'label'))}</div>${sub ? `<div class="cov-s">${esc(sub)}</div>` : ''}</div></li>`;
        }).join('');
    });

    document.querySelectorAll('[data-i18n-params]').forEach((el) => {
        let params;
        try {
            params = JSON.parse(el.dataset.i18nParams);
        } catch (e) {
            return;
        }
        for (const [key, value] of Object.entries(params)) {
            const m = typeof value === 'string' && value.match(/^@(\w+):(.+)$/);
            if (m && RESOLVERS[m[1]]) params[key] = RESOLVERS[m[1]](m[2]);
        }
        el.dataset.i18nParams = JSON.stringify(params);
    });
})();
