// "Mark as read" without a full page reload/redirect — a plain <form> POST worked but threw
// away scroll position on every click, which is the whole reason this exists. Progressive
// enhancement: the form still POSTs to the real route and works with JS disabled
// (controllers/notificationController.js's markRead), this just intercepts the submit when
// JS is available and applies the result in place instead. Loaded globally in
// views/layout.ejs, since the same rows appear on both /dashboard and /notifications.
(function () {
    function markRowRead(form) {
        const row = form.closest('.nt-row');
        if (row) {
            row.classList.add('is-read');
        }
        form.remove();

        // The nav bell badge (top bar + drawer) shows a count read at page-load time —
        // decrement it locally rather than wait for notificationBadge.js's next 30s poll,
        // so the number the user just acted on updates immediately.
        document.querySelectorAll('.js-notification-badge').forEach((badge) => {
            const next = Math.max(0, (Number.parseInt(badge.textContent, 10) || 0) - 1);
            badge.textContent = next > 99 ? '99+' : String(next);
            badge.hidden = next <= 0;
        });
    }

    document.querySelectorAll('.nt-read-form').forEach((form) => {
        form.addEventListener('submit', (event) => {
            event.preventDefault();

            const button = form.querySelector('button');
            if (button) button.disabled = true;

            fetch(form.action, {
                method: 'POST',
                headers: { 'X-Requested-With': 'XMLHttpRequest' },
                body: new URLSearchParams(new FormData(form)),
            })
                .then((res) => {
                    if (!res.ok) throw new Error('mark-as-read failed');
                    markRowRead(form);
                })
                .catch(() => {
                    // Network hiccup or an expired CSRF token — fall back to the ordinary
                    // full-page submit rather than leave the button stuck disabled with
                    // nothing having happened.
                    if (button) button.disabled = false;
                    form.submit();
                });
        });
    });
})();
