// admin-company-edit.js — swaps the "current logo" preview to the picked file before
// upload, so the admin sees what they're about to save rather than the old logo until
// the form actually submits. Everything else on this page is a normal form POST.
(function () {
    const input = document.getElementById('logo');
    const tile = document.querySelector('.admin-logo-current .logo-tile');
    const removeCheckbox = document.querySelector('input[name="removeLogo"]');
    if (!input || !tile) return;

    input.addEventListener('change', () => {
        const file = input.files && input.files[0];
        if (!file) return;
        // Not URL.createObjectURL() — that produces a blob: URL, and this app's CSP
        // (helmet, server.js) sets img-src to 'self' data: only, no blob:. The browser
        // silently refuses to load it, rendering as a broken image with no console error
        // pointing at why. FileReader's data: URL is within the allowed sources.
        const reader = new FileReader();
        reader.onload = () => {
            const img = document.createElement('img');
            img.src = reader.result;
            img.alt = '';
            tile.replaceChildren(img);
        };
        reader.readAsDataURL(file);
        // Picking a new file supersedes "remove the current one" — uncheck it so the
        // two controls can't contradict each other in what's about to be submitted.
        if (removeCheckbox) removeCheckbox.checked = false;
    });
})();

// Arriving at #reviews (the redirect after hiding or unhiding a review): jump straight to
// it. html carries scroll-behavior: smooth (base.css), so the browser's own scroll to the
// fragment would otherwise animate down from the top of the page on every hide/unhide — same
// reason cardForm.js scrolls to a field error with 'instant'. Page-local on purpose.
(function () {
    if (location.hash !== '#reviews') return;
    const target = document.getElementById('reviews');
    if (target) target.scrollIntoView({ block: 'start', behavior: 'instant' });
})();
