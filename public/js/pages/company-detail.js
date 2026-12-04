// company-detail.js
// The page is fully server-rendered (controllers/companyController.js) — the company
// and its policies all arrive in the HTML, so there is nothing to fetch on load.
//
// Task 15 — customer reviews. Three things here, all progressive enhancement over plain
// HTML forms that already work without this file:
//
//   1. Edit Review / Cancel: once a customer has reviewed this company, the page shows
//      their review read-only and renders the (prefilled) form hidden. Edit swaps the
//      two; Cancel swaps them back and resets the form to the saved review.
//   2. Save / delete without a page reload: the review forms are sent with fetch() to the
//      same URLs they normally post to. The server is unchanged — it answers exactly as
//      it would a normal submit (a redirect back to this page, or the page re-rendered
//      with field errors on a 400), and fetch follows that redirect, so the response is
//      the freshly rendered page. Only the parts a review changes are swapped in from
//      it: the hero's rating badge and "Reviews: N", the "Company · ★ rating" line on
//      each policy card, and the reviews section. Not the cards themselves —
//      compareSelection.js binds their "Compare +" buttons once, on load, and would lose
//      them. Anything unexpected (a 403, a 500, the network) falls back to a normal
//      submit, so the user always gets the real outcome.
//   3. Arriving at #reviews with a normal page load: jump straight there instead of
//      animating down from the top (see the bottom of this file).
//
// The handlers are delegated from document, because (2) replaces the very elements
// they'd otherwise be bound to.

(function () {
    const REVIEW_FORM = 'form[action$="/review"], form[action$="/review/delete"]';
    // Everything on the page that depends on the company's reviews — swapped pairwise,
    // old node for new, in document order.
    const SWAPPED = ['.co-hero .rating-badge', '.co-hero .co-meta', '.co-main .pc-company', '#reviews'];

    function showForm(open) {
        const view = document.getElementById('myReviewView');
        const formWrap = document.getElementById('reviewFormWrap');
        if (!view || !formWrap) return;
        view.hidden = open;
        formWrap.hidden = !open;
    }

    document.addEventListener('click', (event) => {
        if (event.target.closest('#reviewEditToggle')) {
            showForm(true);
            // Focus the checked star, so keyboard users land in the form they just opened.
            const checked = document.querySelector('#reviewForm input[name="stars"]:checked');
            if (checked) checked.focus();
        } else if (event.target.closest('#reviewEditCancel')) {
            // Reset to the saved review, so a half-made change doesn't linger the next
            // time Edit is pressed.
            document.getElementById('reviewForm').reset();
            showForm(false);
            document.getElementById('reviewEditToggle').focus();
        }
    });

    document.addEventListener('submit', async (event) => {
        const form = event.target.closest(REVIEW_FORM);
        if (!form) return;
        // Only reached once the browser's own checks (e.g. a star picked) have passed — an
        // invalid form never fires submit.
        event.preventDefault();

        const buttons = form.querySelectorAll('button[type="submit"]');
        const external = form.id ? document.querySelectorAll(`button[form="${form.id}"]`) : [];
        const allButtons = [...buttons, ...external];
        allButtons.forEach((button) => { button.disabled = true; });

        let html;
        try {
            const response = await fetch(form.action, {
                method: 'POST',
                body: new URLSearchParams(new FormData(form)),
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                credentials: 'same-origin',
            });
            // 200 = saved (the redirect back to this page, followed); 400 = the same page
            // re-rendered with field errors. Anything else: let the browser handle it.
            if (!response.ok && response.status !== 400) throw new Error(String(response.status));
            html = await response.text();
        } catch {
            allButtons.forEach((button) => { button.disabled = false; });
            form.submit();
            return;
        }

        const fresh = new DOMParser().parseFromString(html, 'text/html');
        if (!fresh.getElementById('reviews')) {
            // Not the company page after all (e.g. the session expired and this is the
            // login page) — a real navigation shows it properly.
            form.submit();
            return;
        }
        SWAPPED.forEach((selector) => {
            const current = document.querySelectorAll(selector);
            const replacements = fresh.querySelectorAll(selector);
            if (current.length !== replacements.length) return;
            current.forEach((node, i) => node.replaceWith(document.importNode(replacements[i], true)));
        });

        // Put focus on whatever the customer would act on next — their saved review's
        // Edit button, the first field with an error, or the empty form after a delete —
        // and make sure it's on screen, since the card above it may have changed height.
        const next = document.querySelector('#reviews .field-error')
            ? document.querySelector('#reviewForm input[name="stars"]:checked, #reviewForm input[name="stars"], #reviewComment')
            : document.getElementById('reviewEditToggle') || document.querySelector('#reviewForm input[name="stars"]');
        const card = document.querySelector('.co-rv-action');
        if (card && card.getBoundingClientRect().top < 0) {
            card.scrollIntoView({ block: 'start', behavior: 'instant' });
        }
        if (next) next.focus({ preventScroll: true });
    });
})();

// Arriving at #reviews with a normal page load (a submit without JavaScript, or after the
// fallback above): jump straight to it. html carries scroll-behavior: smooth (base.css),
// so the browser's own scroll to the fragment would otherwise animate down from the top
// of the page — same reason cardForm.js scrolls to a field error with 'instant'.
// Page-local on purpose: the global rule stays smooth for in-page links like the hero's
// "Reviews: N".
(function () {
    if (location.hash !== '#reviews') return;
    const target = document.getElementById('reviews');
    if (target) target.scrollIntoView({ block: 'start', behavior: 'instant' });
})();
