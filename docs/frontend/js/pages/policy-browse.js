// policy-browse.js — search, filters and paging over the catalogue in data.js.
// State lives in the URL (?q=&type=&minPrice=&maxPrice=&coverage=&minRating=&duration=&page=),
// exactly like the live app: the forms are plain GET forms, so Back and shared links work.
// Rules mirror controllers/policyController.js: 6 per page, cheapest first, ties by company rating.
(function () {
    const D = window.InsureData;
    const C = window.Cards;
    const {t, formatAmd, escapeHtml: esc} = window.I18n;

    const PAGE_SIZE = 6;
    const PRICE_MIN = 8000;
    const PRICE_MAX = 120000;
    const COVERAGE = {
        upto1m: (p) => p.max_coverage_amount <= 1000000,
        '1m10m': (p) => p.max_coverage_amount > 1000000 && p.max_coverage_amount <= 10000000,
        '10mplus': (p) => p.max_coverage_amount > 10000000,
    };
    const DURATION = {
        short: (p) => p.max_duration_days <= 90,
        annual: (p) => p.max_duration_days > 90 && p.max_duration_days <= 365,
        multi: (p) => p.max_duration_days > 365,
    };

    const query = new URLSearchParams(window.location.search);
    // utils/query.js#toFiniteNumber: parseFloat, so "9abc" reads as 9 there too.
    const num = (name) => {
        const v = Number.parseFloat(query.get(name));
        return Number.isFinite(v) ? v : null;
    };
    // parseInt, as the controller does: "?type=2abc" / "?page=2abc" still mean 2 there.
    const int = (name) => {
        const v = Number.parseInt(query.get(name), 10);
        return Number.isInteger(v) && v > 0 ? v : null;
    };
    const state = {
        q: (query.get('q') || '').trim(),
        type: int('type'),
        minPrice: num('minPrice') !== null && num('minPrice') > PRICE_MIN ? num('minPrice') : null,
        maxPrice: num('maxPrice') !== null && num('maxPrice') >= 0 && num('maxPrice') < PRICE_MAX ? num('maxPrice') : null,
        coverage: query.getAll('coverage').filter((k) => k in COVERAGE),
        minRating: num('minRating'),
        duration: query.getAll('duration').filter((k) => k in DURATION),
        page: int('page') || 1,
    };

    // Query string for a link: current filters with some overrides (null / [] drops the key).
    function qs(overrides) {
        const next = Object.assign({}, state, {page: null}, overrides);
        const out = new URLSearchParams();
        if (next.q) out.set('q', next.q);
        if (next.type) out.set('type', next.type);
        if (next.minPrice !== null) out.set('minPrice', next.minPrice);
        if (next.maxPrice !== null) out.set('maxPrice', next.maxPrice);
        next.coverage.forEach((v) => out.append('coverage', v));
        if (next.minRating !== null) out.set('minRating', next.minRating);
        next.duration.forEach((v) => out.append('duration', v));
        if (next.page) out.set('page', next.page); // page=1 included, like the live pager's links
        const text = out.toString();
        return 'policy-browse.html' + (text ? '?' + text : '');
    }

    function matches(policy) {
        const company = D.companyById[policy.company_id];
        const type = D.typeById[policy.policy_type_id];
        if (state.q) {
            const needle = state.q.toLowerCase();
            const haystack = ['am', 'en', 'ru'].flatMap((l) => [policy['title_' + l], company['name_' + l], type['name_' + l]]);
            if (!haystack.some((h) => h.toLowerCase().includes(needle))) return false;
        }
        if (state.type && policy.policy_type_id !== state.type) return false;
        if (state.minPrice !== null && policy.base_price < state.minPrice) return false;
        if (state.maxPrice !== null && policy.base_price > state.maxPrice) return false;
        if (state.coverage.length && !state.coverage.some((k) => COVERAGE[k](policy))) return false;
        if (state.minRating !== null && company.rating < state.minRating) return false;
        if (state.duration.length && !state.duration.some((k) => DURATION[k](policy))) return false;
        return true;
    }

    const results = D.policies.filter(matches).sort((a, b) =>
        a.base_price - b.base_price
        || D.companyById[b.company_id].rating - D.companyById[a.company_id].rating
        || a.id - b.id);
    const pages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
    const page = Math.min(state.page, pages);
    const shown = results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    const hidden = (name, value) => `<input type="hidden" name="${name}" value="${esc(value)}">`;

    // The search form re-sends the sidebar filters (and the type chip) so searching doesn't drop them.
    function searchHidden() {
        const out = [];
        if (state.type) out.push(hidden('type', state.type));
        if (state.minPrice !== null) out.push(hidden('minPrice', state.minPrice));
        if (state.maxPrice !== null) out.push(hidden('maxPrice', state.maxPrice));
        state.coverage.forEach((v) => out.push(hidden('coverage', v)));
        if (state.minRating !== null) out.push(hidden('minRating', state.minRating));
        state.duration.forEach((v) => out.push(hidden('duration', v)));
        return out.join('');
    }

    document.addEventListener('DOMContentLoaded', () => {
        document.getElementById('searchInput').value = state.q;
        document.getElementById('searchHidden').innerHTML = searchHidden();
        // The sidebar form re-sends q, type and the rating it doesn't edit itself.
        document.getElementById('filtersHidden').innerHTML =
            (state.q ? hidden('q', state.q) : '')
            + (state.type ? hidden('type', state.type) : '')
            + (state.minRating !== null ? hidden('minRating', state.minRating) : '');
        document.getElementById('foundCount').textContent = t('filters.count', {count: results.length});
        document.getElementById('priceLo').textContent = formatAmd(PRICE_MIN);
        document.getElementById('priceHi').textContent = formatAmd(PRICE_MAX);

        // Type chips are links, so the URL stays shareable.
        document.getElementById('typeChips').innerHTML =
            `<a class="chip${state.type ? '' : ' active'}" href="${qs({type: null})}">${esc(t('companies.allTypes'))}</a>`
            + D.policyTypes.map((type) => `<a class="chip${state.type === type.id ? ' active' : ''}" href="${qs({type: type.id})}">${C.TYPE_ICONS[type.key]} ${esc(C.typeName(type))}</a>`).join('');

        // Sidebar state.
        const form = document.getElementById('filtersPanel');
        const lo = state.minPrice !== null ? state.minPrice : PRICE_MIN;
        const hi = state.maxPrice !== null ? state.maxPrice : PRICE_MAX;
        form.querySelector('[name="minPrice"]').value = lo;
        form.querySelector('[name="maxPrice"]').value = hi;
        form.querySelector('[data-role="price-range-min"]').value = lo;
        form.querySelector('[data-role="price-range-max"]').value = hi;
        form.querySelectorAll('input[name="coverage"]').forEach((i) => {
            i.checked = state.coverage.includes(i.value);
        });
        form.querySelectorAll('input[name="duration"]').forEach((i) => {
            i.checked = state.duration.includes(i.value);
        });
        const clears = [{minPrice: null, maxPrice: null}, {coverage: []}, {minRating: null}, {duration: []}];
        form.querySelectorAll('.f-head .f-clear').forEach((a, i) => {
            a.href = qs(clears[i]);
        });
        // Reset keeps the plain href="policy-browse.html" from the markup: like the live
        // app's href="/policies", it drops everything, search and type chip included.

        // An active rating links to itself (it does not toggle off) — the live app's
        // buildHref({minRating: r}); the group's own "Clear" is how it is removed.
        document.getElementById('ratingRow').innerHTML = [7, 8, 9].map((r) =>
            `<a class="rating-btn${state.minRating === r ? ' active' : ''}" href="${qs({minRating: r})}">★ ${r}+</a>`).join('');

        // Results.
        document.getElementById('policyGrid').innerHTML = shown.map(C.policyCard).join('');
        document.getElementById('emptyNote').hidden = results.length > 0;
        if (pages > 1) {
            const pager = document.getElementById('pager');
            pager.hidden = false;
            pager.innerHTML = (page > 1 ? `<a class="pg" href="${qs({page: page - 1})}">←</a>` : '')
                + Array.from({length: pages}, (_, i) => i + 1)
                    .map((n) => `<a class="pg${n === page ? ' active' : ''}" href="${qs({page: n})}">${n}</a>`).join('')
                + (page < pages ? `<a class="pg" href="${qs({page: page + 1})}">→</a>` : '');
        }
        if (window.paintCompareButtons) window.paintCompareButtons();
    });
})();

document.addEventListener('DOMContentLoaded', () => {
    // Mobile filter toggle: collapsed by default at <=1020px (base.css), expanded via
    // this class — same technique as nav.ejs's drawer (a class, not the `hidden`
    // attribute, so the CSS max-height transition can actually run).
    const filtersToggle = document.getElementById('filtersToggle');
    const filtersPanel = document.getElementById('filtersPanel');
    if (filtersToggle && filtersPanel) {
        filtersToggle.addEventListener('click', () => {
            const open = !filtersPanel.classList.contains('open');
            filtersPanel.classList.toggle('open', open);
            filtersToggle.setAttribute('aria-expanded', String(open));
        });
    }

    const rangeGroup = document.querySelector('[data-price-range]');
    if (!rangeGroup) return;

    const numMin = document.querySelector('[data-role="price-num-min"]');
    const numMax = document.querySelector('[data-role="price-num-max"]');
    const rangeMin = document.querySelector('[data-role="price-range-min"]');
    const rangeMax = document.querySelector('[data-role="price-range-max"]');
    const fill = document.querySelector('[data-role="price-fill"]');

    const bounds = {min: Number(rangeMin.min), max: Number(rangeMin.max)};
    const clamp = (value) => Math.min(Math.max(value, bounds.min), bounds.max);

    // The track/thumbs are inset 8px on each side (policy-browse.css — keeps the thumb's
    // circle from ever needing to overhang past .dual-range's own edge), so 0%/100% of
    // raw container width is NOT where the handles actually sit. `calc()` with a unitless
    // fraction keeps the fill's edges pinned to the same 8px-inset track the thumbs move
    // along, at any container width, without hardcoding a pixel span.
    const updateFill = () => {
        const lo = Number(rangeMin.value);
        const hi = Number(rangeMax.value);
        const span = bounds.max - bounds.min;
        const fracLo = (lo - bounds.min) / span;
        const fracHi = (hi - bounds.min) / span;
        fill.style.left = `calc(8px + ${fracLo} * (100% - 16px))`;
        fill.style.width = `calc(${fracHi - fracLo} * (100% - 16px))`;
    };

    // Dragging either handle: the two can never cross, so the filter's own >= / <=
    // logic never sees an inverted range.
    rangeMin.addEventListener('input', () => {
        if (Number(rangeMin.value) > Number(rangeMax.value)) rangeMin.value = rangeMax.value;
        numMin.value = rangeMin.value;
        updateFill();
    });
    rangeMax.addEventListener('input', () => {
        if (Number(rangeMax.value) < Number(rangeMin.value)) rangeMax.value = rangeMin.value;
        numMax.value = rangeMax.value;
        updateFill();
    });

    // When both handles sit at (or near) the same value, whichever one was just grabbed
    // needs to render on top, or the other one blocks it from being dragged further.
    rangeMin.addEventListener('pointerdown', () => {
        rangeMin.style.zIndex = '2';
        rangeMax.style.zIndex = '1';
    });
    rangeMax.addEventListener('pointerdown', () => {
        rangeMax.style.zIndex = '2';
        rangeMin.style.zIndex = '1';
    });

    // Typing a number: corrected (clamped to the bounds, and to not cross the other
    // handle) only once the field is left, so a user isn't fighting the input mid-edit.
    const syncFromNumber = (input, isMin) => {
        if (input.value === '') return;
        let value = clamp(Number(input.value));
        if (isMin) {
            value = Math.min(value, Number(rangeMax.value));
            rangeMin.value = value;
        } else {
            value = Math.max(value, Number(rangeMin.value));
            rangeMax.value = value;
        }
        input.value = value;
        updateFill();
    };
    numMin.addEventListener('change', () => syncFromNumber(numMin, true));
    numMax.addEventListener('change', () => syncFromNumber(numMax, false));

    updateFill();
});
