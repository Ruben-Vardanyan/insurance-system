// guard.js — loaded in <head> so a guest never sees a private page flash before the
// redirect. The rule comes from the script tag: <script src="js/guard.js" data-guard="auth">
// (auth = logged in, admin = admin role, guest = logged-out only). Mirrors middleware/auth.js.
(function () {
    const rule = document.currentScript && document.currentScript.dataset.guard;
    if (rule === 'auth') window.Auth.requireAuth();
    else if (rule === 'admin') window.Auth.requireAdmin();
    else if (rule === 'guest') window.Auth.redirectIfAuthenticated();
})();
