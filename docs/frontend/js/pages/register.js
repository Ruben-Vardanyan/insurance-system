// register.js — validates the form, then Auth.register() creates a customer account
// (role is set in store.js, never read from the form) and signs it in.
(function () {
    const {t} = window.I18n;
    const form = document.getElementById('registerForm');
    const formError = document.getElementById('formError');

    const errorFor = (field) => form.querySelector(`[data-error-for="${field}"]`);
    const showError = (field, message) => {
        const el = errorFor(field);
        if (!el) return;
        el.textContent = message;
        el.hidden = false;
    };
    const clearError = (field) => {
        const el = errorFor(field);
        if (el) el.hidden = true;
    };

    // Every field is checked at once and each shows its own error, as on the live register
    // page (public/js/pages/register.js) — not just the first problem found. Same rules as
    // Auth.register in store.js, which still runs afterwards (and alone knows about
    // duplicate emails).
    const rules = {
        firstName: [(v) => v.trim().length > 0, 'validation.firstNameRequired'],
        lastName: [(v) => v.trim().length > 0, 'validation.lastNameRequired'],
        email: [(v) => window.Auth.EMAIL_RE.test(v.trim()), 'validation.invalidEmail'],
        phone: [(v) => /^[0-9+\-() ]{7,20}$/.test(v.trim()), 'validation.invalidPhone'],
        password: [(v) => v.length >= 8, 'validation.passwordMinLength'],
    };

    // A field's error clears as soon as the user starts fixing it.
    Object.keys(rules).forEach((name) => form.elements[name].addEventListener('input', () => clearError(name)));
    form.acceptTerms.addEventListener('change', () => clearError('acceptTerms'));

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        formError.hidden = true;

        let valid = true;
        Object.keys(rules).forEach((name) => {
            const [test, key] = rules[name];
            if (test(form.elements[name].value)) {
                clearError(name);
            } else {
                showError(name, t(key));
                valid = false;
            }
        });
        if (form.acceptTerms.checked) {
            clearError('acceptTerms');
        } else {
            showError('acceptTerms', t('validation.acceptTermsRequired'));
            valid = false;
        }
        if (!valid) return;

        const result = window.Auth.register({
            firstName: form.firstName.value,
            lastName: form.lastName.value,
            email: form.email.value,
            phone: form.phone.value,
            password: form.password.value,
            accepted: form.acceptTerms.checked,
        });
        if (result.error) {
            // Only the duplicate-email case can get here; the rules above caught the rest.
            showError(result.field === 'accepted' ? 'acceptTerms' : result.field, t(result.error));
            return;
        }
        window.location.href = window.Auth.homeFor(window.Auth.session());
    });
})();
