// register.js
// Client-side pre-check so obvious mistakes show up instantly, without a round trip.
// Mirrors controllers/authController.js's registerValidators — the server re-checks
// everything (including email uniqueness) and is the authoritative source of truth.

document.addEventListener('DOMContentLoaded', () => {
    const form = document.querySelector('form[action="/register"]');
    if (!form) return;

    // Rendered server-side (register.ejs) via t(), in the viewer's current
    // locale — this file has no way to call t() itself.
    const messages = JSON.parse(form.dataset.messages || '{}');

    // Same pattern as utils/nameRule.js: letters in any alphabet, with a space, hyphen or
    // apostrophe allowed between them.
    const NAME_PATTERN = /^[\p{L}\p{M}]+(?:[ '’-][\p{L}\p{M}]+)*$/u;
    const nameRule = (requiredMessage) => ({
        test: (v) => NAME_PATTERN.test(v.trim()),
        message: (v) => (v.trim() ? messages.invalidName : requiredMessage),
    });

    // `message` is a string, or a function of the value when a field can fail in more than
    // one way (a name: empty, or not letters).
    const rules = {
        firstName: nameRule(messages.firstNameRequired),
        lastName: nameRule(messages.lastNameRequired),
        email: { test: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()), message: messages.invalidEmail },
        phone: { test: (v) => /^[0-9+\-() ]{7,20}$/.test(v.trim()), message: messages.invalidPhone },
        password: { test: (v) => v.length >= 8, message: messages.passwordMinLength },
    };

    function fieldWrap(input) {
        // .check-field is the terms checkbox's wrapper (see register.css)
        return input.closest('.field, .check-field');
    }

    function showError(input, message) {
        const wrap = fieldWrap(input);
        if (!wrap) return;
        let error = wrap.querySelector('.field-error');
        if (!error) {
            error = document.createElement('p');
            error.className = 'field-error';
            wrap.appendChild(error);
        }
        error.textContent = message;
    }

    function clearError(input) {
        const wrap = fieldWrap(input);
        const error = wrap && wrap.querySelector('.field-error');
        if (error) error.remove();
    }

    // Clear a field's error as soon as the user starts fixing it.
    Object.keys(rules).forEach((name) => {
        const input = form.elements[name];
        if (input) input.addEventListener('input', () => clearError(input));
    });
    const acceptTermsInput = form.elements.acceptTerms;
    if (acceptTermsInput) acceptTermsInput.addEventListener('change', () => clearError(acceptTermsInput));

    form.addEventListener('submit', (event) => {
        let valid = true;

        for (const name of Object.keys(rules)) {
            const input = form.elements[name];
            if (!input) continue;
            const rule = rules[name];
            if (rule.test(input.value)) {
                clearError(input);
            } else {
                showError(input, typeof rule.message === 'function' ? rule.message(input.value) : rule.message);
                valid = false;
            }
        }

        if (acceptTermsInput) {
            if (acceptTermsInput.checked) {
                clearError(acceptTermsInput);
            } else {
                showError(acceptTermsInput, messages.acceptTermsRequired);
                valid = false;
            }
        }

        if (!valid) event.preventDefault();
    });
});
