// layout.js — the one copy of the top bar, mobile drawer and footer.
// Pages contain <div id="site-header"></div> and <div id="site-footer"></div>; this fills
// them with the guest / customer / admin variant and keeps the Compare badge live.
// Markup and classes are the wireframes' own (css/base.css styles them).
(function () {
	const t = window.I18n.t;
	const esc = window.I18n.escapeHtml;
	const session = window.Auth.session();
	const isAdmin = !!session && session.role === 'admin';
	// The sample notifications still unread — "Mark as read" is remembered (js/store.js).
	const UNREAD_NOTIFICATIONS = window.Notifications.unreadCount();
	// Hidden at 0, like the live nav; js/notifications-read.js counts it down without a reload.
	const badge = () => `<span class="nav-badge js-notification-badge"${UNREAD_NOTIFICATIONS > 0 ? '' : ' hidden'}>${UNREAD_NOTIFICATIONS}</span>`;

	const LANGS = [
		{code: 'am', short: 'Հայ', name: 'Հայերեն'},
		{code: 'en', short: 'Eng', name: 'English'},
		{code: 'ru', short: 'Рус', name: 'Русский'},
	];
	const current = LANGS.find((l) => l.code === window.I18n.locale);

	const compareLabel = () => t('nav.compare', {count: window.Compare.count()});
	const link = (href, label, cls) => `<a${cls ? ` class="${cls}"` : ''} href="${href}">${esc(label)}</a>`;

	const langSwitcher = `
			<div class="lang-switcher">
				<button type="button" class="lang-trigger" aria-haspopup="listbox" aria-expanded="false">
					<span>${current.short}</span>
					<svg class="lang-chevron" viewBox="0 0 10 6" width="10" height="6" fill="none"><path d="M1 1L5 5L9 1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
				</button>
				<ul class="lang-menu" role="listbox" hidden>
					${LANGS.map((l) => `<li role="option" data-code="${l.code}" data-label="${l.short}"${l.code === current.code ? ' class="active"' : ''}>${l.name}</li>`).join('')}
				</ul>
			</div>`;

	const drawerLang = `
		<div class="drawer-lang">
			${[LANGS[1], LANGS[2], LANGS[0]].map((l) => `<button type="button" data-code="${l.code}"${l.code === current.code ? ' class="active"' : ''}>${l.short}</button>`).join('')}
		</div>`;

	const burger = `
		<button type="button" class="nav-burger" aria-label="${esc(t('nav.menu'))}" aria-controls="nav-drawer" aria-expanded="false">
			<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
		</button>`;

	function guestBar() {
		return `
		<div class="nav-links">
			${link('policy-browse.html', t('nav.policies'))}
			${link('company-list.html', t('nav.companies'))}
		</div>
		<div class="nav-actions">${langSwitcher}
			<a class="btn btn-compare js-compare-badge" href="compare.html">${esc(compareLabel())}</a>
			${link('login.html', t('nav.logIn'), 'btn btn-light')}
			${link('register.html', t('nav.signUp'), 'btn btn-primary')}
		</div>`;
	}

	function memberBar() {
		const initial = (session.firstName || session.email || '?').trim().charAt(0).toUpperCase();
		// The profile picture (Task 16) when the account has one, else the initial — the same
		// branch views/partials/nav.ejs takes on the session's avatarVersion.
		// Read from the account, not the session copy: a session saved before pictures existed
		// carries no avatar field.
		const account = window.Auth.currentUser();
		const photo = account ? account.avatar : session.avatar;
		const avatarButton = photo
			? `<button type="button" class="avatar has-photo" aria-haspopup="menu" aria-expanded="false" aria-label="${esc(t('nav.profile'))}"><img src="${esc(photo)}" alt="" width="40" height="40"></button>`
			: `<button type="button" class="avatar" aria-haspopup="menu" aria-expanded="false" aria-label="${esc(t('nav.profile'))}">${esc(initial)}</button>`;
		return `
		<div class="nav-links">
			${link('dashboard.html', t('nav.dashboard'))}
			${link('policy-browse.html', t('nav.policies'))}
			${link('company-list.html', t('nav.companies'))}
		</div>
		<div class="nav-actions">${langSwitcher}
			<a class="btn btn-compare js-compare-badge" href="compare.html">${esc(compareLabel())}</a>
			${link('claim-select-policy.html', t('nav.newClaim'), 'btn btn-light')}
			<a class="nav-bell" href="notifications.html" aria-label="${esc(t('nav.notificationsAria', {count: UNREAD_NOTIFICATIONS}))}">
				<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
				${badge()}
			</a>
			<div class="user-menu">
				${avatarButton}
				<div class="user-menu-panel" role="menu" hidden>
					<a role="menuitem" href="profile.html">${esc(t('nav.profile'))}</a>
					<a role="menuitem" href="my-policies.html">${esc(t('myPolicies.title'))}</a>
					<a role="menuitem" href="claims-list.html">${esc(t('claims.title'))}</a>
					<a role="menuitem" href="payments.html">${esc(t('nav.payments'))}</a>
					${isAdmin ? `<a role="menuitem" href="admin-dashboard.html">${esc(t('nav.admin'))}</a>` : ''}
					<div class="menu-divider"></div>
					<button role="menuitem" class="user-menu-danger js-logout" type="button">${esc(t('nav.logOut'))}</button>
				</div>
			</div>
		</div>`;
	}

	function drawer() {
		if (!session) {
			return `
		${link('index.html', t('nav.home'), 'drawer-link')}
		${link('policy-browse.html', t('nav.policies'), 'drawer-link')}
		${link('company-list.html', t('nav.companies'), 'drawer-link')}
		<a class="btn btn-compare drawer-btn js-compare-badge" href="compare.html">${esc(compareLabel())}</a>
		${drawerLang}
		${link('login.html', t('nav.logIn'), 'btn btn-light drawer-btn')}
		${link('register.html', t('nav.signUp'), 'btn btn-primary drawer-btn')}`;
		}
		return `
		${link('dashboard.html', t('nav.dashboard'), 'drawer-link')}
		${link('profile.html', t('nav.profile'), 'drawer-link')}
		${link('my-policies.html', t('myPolicies.title'), 'drawer-link')}
		${link('claims-list.html', t('claims.title'), 'drawer-link')}
		${link('payments.html', t('nav.payments'), 'drawer-link')}
		<a class="drawer-link drawer-link-notif" href="notifications.html">${esc(t('nav.notifications'))}${badge()}</a>

		<div class="menu-divider"></div>

		${link('policy-browse.html', t('nav.policies'), 'drawer-link')}
		${link('company-list.html', t('nav.companies'), 'drawer-link')}
		${isAdmin ? link('admin-dashboard.html', t('nav.admin'), 'drawer-link') : ''}

		<div class="menu-divider"></div>

		<a class="btn btn-compare drawer-btn js-compare-badge" href="compare.html">${esc(compareLabel())}</a>
		${link('claim-select-policy.html', t('nav.newClaim'), 'btn btn-light drawer-btn')}
		${drawerLang}
		<button type="button" class="drawer-btn drawer-logout js-logout">${esc(t('nav.logOut'))}</button>`;
	}

	const header = document.getElementById('site-header');
	if (header) {
		header.outerHTML = `
<nav class="topbar">
	<div class="topbar-inner">
		<a class="logo" href="index.html">InsureNow</a>
		${session ? memberBar() : guestBar()}
		${burger}
	</div>
	<div class="nav-backdrop"></div>
	<aside class="nav-drawer" id="nav-drawer">${drawer()}
	</aside>
</nav>`;
	}

	const footer = document.getElementById('site-footer');
	if (footer) {
		footer.outerHTML = `
<footer class="site-footer">
	<div class="footer-inner">
		<div class="footer-links">
			${link('privacy-policy.html', t('footer.privacyPolicy'))}
			${link('terms-of-service.html', t('footer.terms'))}
			${link('about.html', t('footer.about'))}
			${link('contact.html', t('footer.contact'))}
		</div>
		<div class="footer-copy">${esc(t('footer.copyright'))}</div>
	</div>
</footer>`;
	}

	// Live Compare badge: "Compare 2/3" follows the stored selection, on every page.
	function refreshCompareLabels() {
		const label = compareLabel();
		document.querySelectorAll('.js-compare-badge').forEach((el) => {
			el.textContent = label;
			el.classList.toggle('has-items', window.Compare.count() > 0);
		});
	}

	refreshCompareLabels();
	window.addEventListener('insurenow:compare', refreshCompareLabels);
})();
