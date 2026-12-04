// sample.js — the static account/claim/admin pages carry wireframe sample data. This script
// renders that data in the visitor's language, from the same catalogue (data.js) the real
// pages use, so a sample row never says "Comprehensive Auto Shield" in an Armenian UI.
// Load after js/cards.js and before js/main.js (it runs once, at script time).
//
//   data-policy="2"          -> the policy's localised title
//   data-company="1"         -> the company's localised name
//   data-company-line="1"    -> "Ararat Insurance · ★ 4.7" as a link to the company page
//                               (a .tag becomes a "tag tag-link" pill, as in the live views)
//   data-type-pill="1"       -> "🚗 Auto"
//   data-initial="1"         -> the company's initial letter (logo tile)
//   data-rating="1"          -> "★ 4.7", the company's rating (average of its reviews, Task 15)
//   data-rating-count="1"    -> "3", how many reviews that average is over
//   data-rating-summary="1"  -> an input's value "★ 4.7 · Reviews: 3" (admin company form)
//   data-user-name="1"       -> the account's "First Last"     } from the account, so the
//   data-user-email="1"      -> its email                      } demo customer's own profile
//   data-user-contact="1"    -> "email · phone"                } edits show on the sample
//   data-user-avatar="1"     -> its picture or initial (Task 16) } pages too (js/store.js)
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

	// The live list searches match a policy title / company name in all three languages, not
	// just the one on screen (utils/purchasedPolicy.js, utils/paymentHistory.js) — so a list
	// item (js/list-filter.js) carries the other languages' names in its data-search too.
	const allLanguages = (row, field) => ['am', 'en', 'ru'].map((l) => row[`${field}_${l}`]).join(' ');
	const addSearchText = (el, text) => {
		const item = el.closest('[data-filter-list] > *');
		if (item) item.dataset.search = `${item.dataset.search || ''} ${text}`.trim();
	};

	document.querySelectorAll('[data-policy]').forEach((el) => {
		const policy = D.policyById[el.dataset.policy];
		addSearchText(el, allLanguages(policy, 'title'));
		el.textContent = C.policyTitle(policy);
	});
	document.querySelectorAll('[data-company]').forEach((el) => {
		el.textContent = C.companyName(D.companyById[el.dataset.company]);
	});
	// The forms open the company in a new tab, so a half-filled form isn't lost (live views).
	const FORM_PAGES = ['instalment-payment.html', 'submit-claim.html', 'claim-edit.html'];
	const onFormPage = FORM_PAGES.includes(window.location.pathname.split('/').pop());
	document.querySelectorAll('[data-company-line]').forEach((el) => {
		const company = D.companyById[el.dataset.companyLine];
		addSearchText(el, allLanguages(company, 'name'));
		// Inside a card that is itself a link (claim-select-policy.html): plain text, as the live
		// view keeps it — a link can't hold another link.
		if (el.closest('a')) {
			el.textContent = `${C.companyName(company)} · ★ ${C.rating(company)}`;
		} else if (el.classList.contains('tag')) {
			el.outerHTML = C.companyLine(company, {cls: el.className + ' tag-link', newTab: onFormPage});
		} else {
			el.innerHTML = C.companyLine(company, {newTab: onFormPage});
		}
	});
	document.querySelectorAll('[data-type-pill]').forEach((el) => {
		const type = D.typeById[el.dataset.typePill];
		el.textContent = `${C.TYPE_ICONS[type.key]} ${C.typeName(type)}`;
	});
	document.querySelectorAll('[data-initial]').forEach((el) => {
		el.innerHTML = C.logoInner(D.companyById[el.dataset.initial]);
	});
	document.querySelectorAll('[data-rating]').forEach((el) => {
		el.textContent = `★ ${C.rating(D.companyById[el.dataset.rating])}`;
	});
	document.querySelectorAll('[data-rating-count]').forEach((el) => {
		el.textContent = String(D.companyById[el.dataset.ratingCount].rating_count || 0);
	});
	document.querySelectorAll('[data-rating-summary]').forEach((el) => {
		const company = D.companyById[el.dataset.ratingSummary];
		el.value = `★ ${C.rating(company)} · ${window.I18n.t('companies.reviews.count', {count: company.rating_count || 0})}`;
	});

	const account = (id) => window.Auth.findUser(Number(id)) || {};
	document.querySelectorAll('[data-user-name]').forEach((el) => {
		const u = account(el.dataset.userName);
		el.textContent = `${u.first_name || ''} ${u.last_name || ''}`.trim();
	});
	document.querySelectorAll('[data-user-email]').forEach((el) => {
		el.textContent = account(el.dataset.userEmail).email || '';
	});
	document.querySelectorAll('[data-user-contact]').forEach((el) => {
		const u = account(el.dataset.userContact);
		el.textContent = [u.email, u.phone].filter(Boolean).join(' · ');
	});
	// The admin users list's avatar (.admin-user-avatar): the picture, or the initial.
	document.querySelectorAll('[data-user-avatar]').forEach((el) => {
		const u = account(el.dataset.userAvatar);
		el.classList.toggle('has-photo', !!u.avatar);
		el.innerHTML = u.avatar
			? `<img src="${esc(u.avatar)}" alt="" width="32" height="32" loading="lazy">`
			: esc((u.first_name || '?').charAt(0).toUpperCase());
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
