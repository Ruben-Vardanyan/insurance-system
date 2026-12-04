// notifications-read.js — "Mark as read" on notifications.html and the dashboard's preview, the
// browser-side version of the live public/js/notificationActions.js: the row fades to read, its
// button goes, and every bell badge (top bar and drawer) counts down — no reload. The read state
// is remembered in localStorage (window.Notifications, js/store.js), so a row stays read after a
// reload and on the other page; clearing the site's storage brings them back unread.
// Rows carry data-notification-id; the two pages show the same sample notifications.
(function () {
	const N = window.Notifications;

	function markRowRead(row) {
		row.classList.add('is-read');
		const form = row.querySelector('.nt-read-form');
		if (form) form.remove();
	}

	// Already read on an earlier visit, or on the other page.
	document.querySelectorAll('.nt-row[data-notification-id]').forEach((row) => {
		if (N.isRead(row.dataset.notificationId)) markRowRead(row);
	});

	document.querySelectorAll('.nt-row[data-notification-id] .nt-read-form').forEach((form) => {
		form.addEventListener('submit', (event) => {
			event.preventDefault();
			const row = form.closest('.nt-row');
			N.markRead(row.dataset.notificationId);
			markRowRead(row);
			const unread = N.unreadCount();
			document.querySelectorAll('.js-notification-badge').forEach((badge) => {
				badge.textContent = String(unread);
				badge.hidden = unread <= 0;
			});
			const bell = document.querySelector('.nav-bell');
			if (bell) bell.setAttribute('aria-label', window.I18n.t('nav.notificationsAria', {count: unread}));
		});
	});
})();
