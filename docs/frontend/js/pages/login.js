// login.js — checks the form, then Auth.login() against the demo accounts in localStorage.
(function () {
    const {t} = window.I18n;
    const form = document.getElementById('loginForm');
    const formError = document.getElementById('formError');

    // Only same-site pages like "payment.html" are allowed as a post-login target.
    const SAFE_NEXT = /^[\w-]+(\/[\w-]+)*\.html(\?[\w=&%.-]*)?(#[\w-]*)?$/;
    const next = new URLSearchParams(window.location.search).get('next');

    // One message above the form, as on the live login (public/js/pages/login.js): the
    // first problem only, and it clears the moment either field is edited.
    const showError = (message) => {
        formError.textContent = message;
        formError.hidden = false;
    };
    const clearError = () => {
        formError.hidden = true;
    };
    form.email.addEventListener('input', clearError);
    form.password.addEventListener('input', clearError);

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        clearError();

        const email = form.email.value.trim();
        const password = form.password.value;
        if (!window.Auth.EMAIL_RE.test(email)) {
            showError(t('validation.invalidEmail'));
            return;
        }
        if (!password) {
            showError(t('validation.passwordRequired'));
            return;
        }

        const user = window.Auth.login(email, password);
        if (!user) {
            showError(t('validation.invalidLogin'));
            return;
        }
        const session = window.Auth.session();
        window.location.href = next && SAFE_NEXT.test(next) ? next : window.Auth.homeFor(session);
    });
})();
