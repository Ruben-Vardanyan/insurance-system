// The nav bell's unread-count badge (top bar + drawer), kept live without websockets —
// see docs/BUILD_PLAN.md Task 10's own stated decision: the notification table is the
// source of truth, a 30s poll gives the same perceived liveness for far less code. Loaded
// globally in views/layout.ejs, same as compareSelection.js, since the bell appears on
// every logged-in page, not just /dashboard or /notifications.
(function () {
    const badges = document.querySelectorAll('.js-notification-badge');
    // Logged-out pages render no badge element at all — nothing to poll for.
    if (badges.length === 0) return;

    const POLL_INTERVAL_MS = 30000;

    function render(count) {
        const display = count > 99 ? '99+' : String(count);
        badges.forEach((badge) => {
            badge.textContent = display;
            badge.hidden = count <= 0;
        });
    }

    function poll() {
        fetch('/api/notifications/unread-count', { headers: { Accept: 'application/json' } })
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
                if (data && typeof data.count === 'number') render(data.count);
            })
            // A failed poll (network hiccup, session expired) just leaves the last known
            // count showing — never worth surfacing as an error to the user.
            .catch(() => {});
    }

    setInterval(poll, POLL_INTERVAL_MS);
})();
