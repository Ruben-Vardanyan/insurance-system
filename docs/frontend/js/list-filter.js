// list-filter.js — search box + filter chips on the sample list pages (claims-list, my-policies,
// payments, admin-claims, admin-users, admin-companies). The live pages filter in SQL from the
// URL (?q=&status=); here the rows are already on the page, so the same URL just hides the ones
// that don't match. Everything is configured in the markup:
//
//   <p data-filter-count data-i18n-params='{"count":7}'>   the "7 claims" subtitle, recounted
//   <form class="search-row">  <input name="q">           the search (?q=), pre-filled
//   <div class="chip-row" data-filter-param="status">     chips; each <a data-value="approved">,
//                                                         "All" has data-value=""
//   <tbody data-filter-list>                              its children are the items; each one
//       <tr data-status="approved" data-search="…">       may add extra search text (data-search)
//   <div data-filter-wrap>                                hidden when nothing matches…
//   <p data-filter-empty hidden>                          …and this shown instead
//   [data-filter-only="deleted"]                          shown only on that chip (admin-claims'
//                                                         "Is Deleted" column)
//   items with data-status="deleted" never show under "All" — a deleted claim is only listed on
//   the admin's Deleted chip, as live.
//
// Loaded after sample.js (rows already localised) and before main.js (which translates the
// recounted subtitle).
(function () {
	const list = document.querySelector('[data-filter-list]');
	if (!list) return;

	const params = new URLSearchParams(window.location.search);
	const q = (params.get('q') || '').trim();
	const chipRow = document.querySelector('[data-filter-param]');
	const param = chipRow ? chipRow.dataset.filterParam : null;
	const value = param ? (params.get(param) || '') : '';
	const page = window.location.pathname.split('/').pop() || 'index.html';

	// ---- the item list
	const needle = q.toLocaleLowerCase();
	let shown = 0;
	Array.from(list.children).forEach((item) => {
		const itemValue = param ? (item.dataset[param] || '') : '';
		const byChip = value ? itemValue === value : itemValue !== 'deleted';
		const text = `${item.textContent} ${item.dataset.search || ''}`.replace(/\s+/g, ' ').toLocaleLowerCase();
		const visible = byChip && (!needle || text.includes(needle));
		item.hidden = !visible;
		if (visible) shown += 1;
	});

	document.querySelectorAll('[data-filter-only]').forEach((el) => {
		el.hidden = el.dataset.filterOnly !== value;
	});

	const wrap = document.querySelector('[data-filter-wrap]');
	const empty = document.querySelector('[data-filter-empty]');
	if (wrap) wrap.hidden = shown === 0;
	if (empty) empty.hidden = shown !== 0;

	const count = document.querySelector('[data-filter-count]');
	if (count) count.dataset.i18nParams = JSON.stringify({count: shown});

	// ---- the controls keep each other: a chip keeps the search, the search keeps the chip
	const href = (next) => {
		const p = new URLSearchParams();
		if (q) p.set('q', q);
		if (param && next) p.set(param, next);
		const s = p.toString();
		return s ? `${page}?${s}` : page;
	};
	if (chipRow) {
		chipRow.querySelectorAll('a.chip').forEach((chip) => {
			const chipValue = chip.dataset.value || '';
			chip.setAttribute('href', href(chipValue));
			chip.classList.toggle('active', chipValue === value);
		});
	}

	const form = document.querySelector('form.search-row');
	if (form) {
		form.setAttribute('action', page);
		const input = form.querySelector('input[name="q"]');
		if (input) input.value = q;
		if (param && value) {
			const hidden = document.createElement('input');
			hidden.type = 'hidden';
			hidden.name = param;
			hidden.value = value;
			form.appendChild(hidden);
		}
	}

	// "Clear filters" links in the empty state go back to the unfiltered page.
	document.querySelectorAll('[data-filter-clear]').forEach((a) => a.setAttribute('href', page));
})();
