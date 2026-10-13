// login.js
// Client-side pre-check so an obviously malformed submission shows up instantly.
// Mirrors controllers/authController.js's loginValidators — the server is the
// authoritative check (and never reveals whether it was the email or the password).

document.addEventListener('DOMContentLoaded', () => {
    const form = document.querySelector('form[action="/login"]');
    if (!form) return;

    // Rendered server-side (login.ejs) via t(), in the viewer's current
    // locale — this file has no way to call t() itself.
    const messages = JSON.parse(form.dataset.messages || '{}');
    const card = form.closest('.auth-card');

    function showError(message) {
        let error = card.querySelector('.form-error');
        if (!error) {
            error = document.createElement('p');
            error.className = 'form-error';
            form.parentNode.insertBefore(error, form);
        }
        error.textContent = message;
    }

    function clearError() {
        const error = card.querySelector('.form-error');
        if (error) error.remove();
    }

    form.elements.email.addEventListener('input', clearError);
    form.elements.password.addEventListener('input', clearError);

    form.addEventListener('submit', (event) => {
        const email = form.elements.email.value.trim();
        const password = form.elements.password.value;

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            event.preventDefault();
            showError(messages.invalidEmail);
            return;
        }

        if (!password) {
            event.preventDefault();
            showError(messages.passwordRequired);
        }
    });
});
