// company-detail.js — renders company.html?slug=<slug> for any of the 5 companies, with its
// customer reviews (Task 15) — the browser-side version of the live
// controllers/companyController.js#loadCompanyDetail and views/company-detail.ejs.
//
// The reviews are data.js's copy of the seed. Who sees which review card follows the
// session, exactly as on the live page:
//   guest        -> "Log in to rate it"
//   admin        -> a link to the moderation table
//   customer     -> the form, but only for a company they bought from (the seed's purchases
//                   plus any made here); their own review shows read-only with Edit / Delete
//   otherwise    -> "You can rate this company once you have bought a policy from it."
// Saving or deleting a review updates this page the way the live one does (the rating badge,
// the "Company · ★" lines and the reviews section), but is not stored: reviews are the
// company's data, not the user's, and this demo only saves the user's own profile.
(function () {
	const D = window.InsureData;
	const C = window.Cards;
	const {t, formatDate, escapeHtml: esc} = window.I18n;

	const slug = new URLSearchParams(window.location.search).get('slug');
	const company = D.companies.find((c) => c.slug === slug);
	const root = document.getElementById('detailRoot');
	if (!company || !root) {
		window.location.replace('company-list.html');
		return;
	}

	const COMMENT_MAX = 1000; // utils/companyRating.js REVIEW_COMMENT_MAX
	const LIST_LIMIT = 20; // REVIEW_LIST_LIMIT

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

	// ---------------------------------------------------------------- the viewer
	const session = window.Auth.session();
	const viewer = session ? window.Auth.currentUser() : null;
	// In-memory copy: an edit or delete below changes this page only.
	let reviews = D.reviewsOfCompany(company.id).map((r) => Object.assign({}, r));

	// Bought at least one policy from this company — any status counts (canReviewCompany).
	function canReview() {
		if (!viewer) return false;
		if ((viewer.purchasedCompanyIds || []).includes(company.id)) return true;
		return window.Purchases.mine().some((p) => (D.policyById[p.policyId] || {}).company_id === company.id);
	}

	const reviewState = !viewer ? 'guest'
		: viewer.role === 'admin' ? 'admin'
			: (canReview() || reviews.some((r) => r.user_id === viewer.id)) ? 'eligible' : 'notEligible';
	let formOpen = false; // an existing review starts read-only; the form opens on Edit

	// ---------------------------------------------------------------- helpers
	const isoDate = (iso) => {
		const [y, m, d] = iso.split('-').map(Number);
		return formatDate(new Date(y, m - 1, d));
	};
	const todayIso = () => {
		const d = new Date();
		return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
	};

	// A review's author: a seeded customer (data.js), or an account here — Ruben's own name
	// and picture follow his profile edits.
	function author(userId) {
		const account = window.Auth.findUser(userId);
		return account || D.reviewAuthors[userId] || {first_name: '?', last_name: ''};
	}
	// "Ruben V." — first name and last initial (reviewAuthorName).
	const authorName = (a) => `${a.first_name} ${a.last_name ? `${a.last_name.charAt(0)}.` : ''}`.trim();

	// One review's stars: the given ones in the accent colour, the rest grey (review-stars.ejs).
	const stars = (n) => `<span class="rv-stars" role="img" aria-label="${esc(t('companies.reviews.starOption', {count: n}))}"><span class="rv-stars-on">${'★'.repeat(n)}</span><span class="rv-stars-off">${'★'.repeat(5 - n)}</span></span>`;

	// The cached aggregate the live app keeps on insurance_company: ROUND(AVG(stars), 1) and
	// COUNT(*) over the visible reviews. Written onto the shared company object, so every
	// "Company · ★" line built from it afterwards shows the same number.
	function recomputeRating() {
		company.rating_count = reviews.length;
		company.rating = reviews.length
			? Math.round((reviews.reduce((s, r) => s + r.stars, 0) / reviews.length) * 10) / 10
			: null;
	}

	// ---------------------------------------------------------------- the reviews section
	function summaryHtml() {
		if (!reviews.length) return `<div class="card co-empty co-rv-empty">${esc(t('companies.reviews.empty'))}</div>`;
		const total = reviews.length;
		const fill = Math.round((Number(company.rating) / 5) * 1000) / 10;
		const bars = [5, 4, 3, 2, 1].map((n) => {
			const count = reviews.filter((r) => r.stars === n).length;
			const percent = Math.round((count / total) * 1000) / 10;
			return `
				<div class="co-rv-bar-row" aria-label="${n} ★: ${count}" role="img">
					<span class="co-rv-bar-label" aria-hidden="true">${n}</span>
					<span class="co-rv-bar" aria-hidden="true"><span class="co-rv-bar-fill" style="width: ${percent}%"></span></span>
				</div>`;
		}).join('');
		return `
			<div class="card co-rv-summary">
				<div class="co-rv-score">
					<div class="co-rv-big">${esc(C.rating(company))}</div>
					<div class="co-rv-meter" role="img" aria-label="${esc(t('companies.reviews.starOption', {count: company.rating}))}">
						<span class="co-rv-meter-base" aria-hidden="true">★★★★★</span>
						<span class="co-rv-meter-fill" aria-hidden="true" style="width: ${fill}%">★★★★★</span>
					</div>
					<div class="co-rv-total">${esc(t('companies.reviews.count', {count: total}))}</div>
				</div>
				<div class="co-rv-bars">${bars}</div>
			</div>`;
	}

	function actionCardHtml() {
		if (reviewState === 'guest') {
			return `
				<p class="co-rv-note">${esc(t('companies.reviews.loginPrompt'))}</p>
				<a class="btn btn-primary btn-sm" href="login.html?next=${encodeURIComponent(`company.html?slug=${company.slug}`)}">${esc(t('nav.logIn'))}</a>`;
		}
		if (reviewState === 'admin') {
			return `
				<p class="co-rv-note">${esc(t('companies.reviews.adminNote'))}</p>
				<a class="btn btn-outline btn-sm" href="admin-company-edit.html#reviews">${esc(t('companies.reviews.adminLink'))}</a>`;
		}
		if (reviewState === 'notEligible') {
			return `<p class="co-rv-note">${esc(t('companies.reviews.notEligible'))}</p>`;
		}
		const mine = reviews.find((r) => r.user_id === viewer.id);
		const open = !mine || formOpen;
		const starOptions = [1, 2, 3, 4, 5].map((n) => `
						<label class="co-rv-star">
							<input type="radio" name="stars" value="${n}" required${mine && mine.stars === n ? ' checked' : ''}
								   aria-label="${esc(t('companies.reviews.starOption', {count: n}))}">
							<span>★ ${n}</span>
						</label>`).join('');
		return `
			${mine ? `
			<div id="myReviewView"${open ? ' hidden' : ''}>
				<div class="card-label">${esc(t('companies.reviews.editTitle'))}</div>
				<div class="co-rv-meta">
					${stars(mine.stars)}
					<span class="co-rv-date">${esc(isoDate(mine.created_at))}</span>
				</div>
				${mine.comment ? `<p class="co-rv-comment">${esc(mine.comment)}</p>` : ''}
				<div class="co-rv-buttons co-rv-mine-actions">
					<button class="btn btn-outline btn-sm" type="button" id="reviewEditToggle">${esc(t('companies.reviews.edit'))}</button>
					<button class="btn btn-outline btn-danger btn-sm" type="button" id="reviewDelete">${esc(t('companies.reviews.delete'))}</button>
				</div>
			</div>` : ''}
			<div id="reviewFormWrap"${open ? '' : ' hidden'}>
				<div class="card-label">${esc(t(mine ? 'companies.reviews.editFormTitle' : 'companies.reviews.formTitle'))}</div>
				<form id="reviewForm">
					<fieldset class="co-rv-fieldset">
						<legend class="co-rv-legend">${esc(t('companies.reviews.starsLabel'))}</legend>
						<div class="co-rv-stars">${starOptions}
						</div>
					</fieldset>
					<div class="field">
						<label for="reviewComment">${esc(t('companies.reviews.commentLabel'))}</label>
						<textarea id="reviewComment" name="comment" maxlength="${COMMENT_MAX}"
								  placeholder="${esc(t('companies.reviews.commentPlaceholder'))}">${esc(mine ? mine.comment || '' : '')}</textarea>
					</div>
					<div class="co-rv-buttons">
						<button class="btn btn-primary btn-sm" type="submit">${esc(t(mine ? 'companies.reviews.update' : 'companies.reviews.save'))}</button>
						${mine ? `<button class="btn btn-outline btn-sm" type="button" id="reviewEditCancel">${esc(t('companies.reviews.cancel'))}</button>` : ''}
					</div>
				</form>
			</div>`;
	}

	// Written reviews only (stars-only ones count in the summary, not here), newest first, and
	// not the viewer's own — that one sits in the card above.
	function listHtml() {
		const listed = reviews
			.filter((r) => r.comment && !(viewer && r.user_id === viewer.id))
			.sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id)
			.slice(0, LIST_LIMIT);
		if (!listed.length) return '';
		return `
			<div class="card co-rv-list">${listed.map((r) => {
			const a = author(r.user_id);
			const avatar = a.avatar
				? `<span class="co-rv-avatar has-photo" aria-hidden="true"><img src="${esc(a.avatar)}" alt="" width="36" height="36" loading="lazy"></span>`
				: `<span class="co-rv-avatar" aria-hidden="true">${esc((a.first_name || '?').charAt(0).toUpperCase())}</span>`;
			return `
				<article class="co-rv-item">
					<div class="co-rv-author-row">
						${avatar}
						<span class="co-rv-author">${esc(authorName(a))}</span>
					</div>
					<div class="co-rv-meta">
						${stars(r.stars)}
						<span class="co-rv-date">${esc(isoDate(r.created_at))}</span>
					</div>
					<p class="co-rv-comment">${esc(r.comment)}</p>
				</article>`;
		}).join('')}
			</div>`;
	}

	const reviewsSectionInner = () => `
		<h2 class="co-sec-title">${esc(t('companies.reviews.title'))}</h2>
		<p class="co-rv-sub">${esc(t('companies.reviews.subtitle'))}</p>
		${summaryHtml()}
		<div class="card co-rv-action">${actionCardHtml()}
		</div>
		${listHtml()}`;

	// "N active policies · Reviews: N" — the count sits next to the badge it explains.
	const metaHtml = () => `${esc(t('companies.activePolicies', {count: own.length}))} ·
					<a class="co-meta-link" href="#reviews">${esc(company.rating_count > 0
		? t('companies.reviews.count', {count: company.rating_count})
		: t('companies.reviews.noRating'))}</a>`;

	// ---------------------------------------------------------------- first paint
	document.title = `${name} — InsureNow`;
	root.innerHTML = `
	<div class="wrap">
		<div class="card co-hero">
			<div class="co-head">
				${C.logoTile(company, 'lg')}
				<div class="co-titles">
					<h1 class="serif">${esc(name)}</h1>
					<div class="co-meta">${metaHtml()}</div>
					${typeIds.length ? `<div class="co-tags">${typeIds.map((id) => `<span class="tag">${esc(C.typeName(D.typeById[id]))}</span>`).join('')}</div>` : ''}
				</div>
				<div class="rating-badge lg">★ ${esc(C.rating(company))}</div>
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

			<section class="co-reviews" id="reviews">${reviewsSectionInner()}
			</section>
		</div>
	</div>`;

	// After a save or delete: only what a review changes, as the live page swaps in — not the
	// policy cards themselves (main.js keeps their "Compare +" state).
	function refresh() {
		recomputeRating();
		root.querySelector('.co-hero .rating-badge').textContent = `★ ${C.rating(company)}`;
		root.querySelector('.co-hero .co-meta').innerHTML = metaHtml();
		root.querySelectorAll('.co-main .pc-company').forEach((el) => { el.innerHTML = C.companyLine(company); });
		document.getElementById('reviews').innerHTML = reviewsSectionInner();
	}

	// ---------------------------------------------------------------- Edit / Cancel / Save / Delete
	function showForm(open) {
		formOpen = open;
		const view = document.getElementById('myReviewView');
		const wrap = document.getElementById('reviewFormWrap');
		if (!view || !wrap) return;
		view.hidden = open;
		wrap.hidden = !open;
	}

	document.addEventListener('click', (event) => {
		if (event.target.closest('#reviewEditToggle')) {
			showForm(true);
			// Focus the checked star, so keyboard users land in the form they just opened.
			const checked = document.querySelector('#reviewForm input[name="stars"]:checked');
			if (checked) checked.focus();
		} else if (event.target.closest('#reviewEditCancel')) {
			// Reset to the saved review, so a half-made change doesn't linger next time.
			document.getElementById('reviewForm').reset();
			showForm(false);
			document.getElementById('reviewEditToggle').focus();
		} else if (event.target.closest('#reviewDelete')) {
			reviews = reviews.filter((r) => r.user_id !== viewer.id);
			formOpen = false;
			refresh();
		}
	});

	// Reached only once the browser's own checks (a star picked) pass — an invalid form never
	// fires submit. The comment's 1000-character cap is the textarea's maxlength.
	document.addEventListener('submit', (event) => {
		if (event.target.id !== 'reviewForm') return;
		event.preventDefault();
		const form = event.target;
		const value = Number(form.elements.stars.value);
		const comment = form.elements.comment.value.trim() || null; // empty is stored as NULL
		const mine = reviews.find((r) => r.user_id === viewer.id);
		if (mine) {
			// An edit keeps its place by created_at, like the live ON DUPLICATE KEY UPDATE.
			mine.stars = value;
			mine.comment = comment;
		} else {
			reviews.push({
				id: Math.max(0, ...D.reviews.map((r) => r.id)) + 1,
				company_id: company.id,
				user_id: viewer.id,
				stars: value,
				comment,
				created_at: todayIso(),
			});
		}
		formOpen = false;
		refresh();
		const edit = document.getElementById('reviewEditToggle');
		if (edit) edit.focus({preventScroll: true});
	});
})();

// Arriving at #reviews with a page load: jump straight there instead of animating down from the
// top (html has scroll-behavior: smooth) — the live company-detail.js does the same.
(function () {
	if (location.hash !== '#reviews') return;
	const target = document.getElementById('reviews');
	if (target) target.scrollIntoView({block: 'start', behavior: 'instant'});
})();
