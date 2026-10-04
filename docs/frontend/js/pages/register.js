// register.js — validates the form, then Auth.register() creates a customer account
// (role is set in store.js, never read from the form) and signs it in.
(function () {
    const {t} = window.I18n;
    const form = document.getElementById('registerForm');
    const formError = document.getElementById('formError');

    const showError = (field, message) => {
        const el = form.querySelector(`[data-error-for="${field}"]`);
        if (!el) return;
        el.textContent = message;
        el.hidden = false;
    };

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        form.querySelectorAll('.field-error').forEach((el) => {
            el.hidden = true;
        });
        formError.hidden = true;

        const result = window.Auth.register({
            firstName: form.firstName.value,
            lastName: form.lastName.value,
            email: form.email.value,
            phone: form.phone.value,
            password: form.password.value,
            accepted: form.accepted.checked,
        });
        if (result.error) {
            showError(result.field, t(result.error));
            const input = form.elements[result.field];
            if (input) input.focus();
            return;
        }
        window.location.href = window.Auth.homeFor(window.Auth.session());
    });
})();
