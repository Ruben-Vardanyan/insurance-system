// login.js — checks the form, then Auth.login() against the demo accounts in localStorage.
(function () {
    const {t} = window.I18n;
    const form = document.getElementById('loginForm');
    const formError = document.getElementById('formError');

    // Only same-site pages like "payment.html" are allowed as a post-login target.
    const SAFE_NEXT = /^[\w-]+(\/[\w-]+)*\.html(\?[\w=&%.-]*)?(#[\w-]*)?$/;
    const next = new URLSearchParams(window.location.search).get('next');

    const showError = (field, message) => {
        const el = form.querySelector(`[data-error-for="${field}"]`);
        el.textContent = message;
        el.hidden = false;
    };

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        form.querySelectorAll('.field-error').forEach((el) => {
            el.hidden = true;
        });
        formError.hidden = true;

        const email = form.email.value.trim();
        const password = form.password.value;
        let ok = true;
        if (!window.Auth.EMAIL_RE.test(email)) {
            showError('email', t('validation.invalidEmail'));
            ok = false;
        }
        if (!password) {
            showError('password', t('validation.passwordRequired'));
            ok = false;
        }
        if (!ok) return;

        const user = window.Auth.login(email, password);
        if (!user) {
            formError.textContent = t('validation.invalidLogin');
            formError.hidden = false;
            return;
        }
        const session = window.Auth.session();
        window.location.href = next && SAFE_NEXT.test(next) ? next : window.Auth.homeFor(session);
    });
})();
