// Every card form in the app: checkout (Task 8) and the instalment payment on a
// purchased policy (Task 9.1). Loaded on both via layout.ejs's extraScripts local.
//
// The form is found by [data-card-form] and its submit button by [data-pay-button],
// rather than by checkout's own .pay-grid/.os-pay class names — the two pages have
// deliberately different layouts (one is a two-column checkout, the other a single narrow
// column) and behaviour must not be coupled to either one's grid.
//
// Display convenience only — the server re-derives everything it
// stores. The card network shown next to the field here is the same rule
// utils/cardBrand.js applies server-side, but it is the SERVER's answer that ends up in
// payment.provider; nothing this file computes is submitted or trusted.
//
// No pricing runs here either. The order summary is server-rendered from the same
// shared/pricing.js result the purchase itself is priced with.
(function () {
    const numberInput = document.getElementById('cnum');
    const brandLabel = document.getElementById('cardBrand');

    // Kept deliberately in step with utils/cardBrand.js. See that file for why ArCa is the
    // uncertain one (MII 9 is ISO 7812's national-assignment range, not a published ArCa
    // prefix) and why co-badged Armenian cards correctly read as Visa/MasterCard.
    function detectBrand(digits) {
        if (/^4/.test(digits)) return 'Visa';
        if (/^5[1-5]/.test(digits)) return 'MasterCard';
        if (digits.length >= 4) {
            const prefix = Number(digits.slice(0, 4));
            if (prefix >= 2221 && prefix <= 2720) return 'MasterCard';
        }
        if (/^3[47]/.test(digits)) return 'American Express';
        if (/^9/.test(digits)) return 'ArCa';
        return null;
    }

    // Amex groups 4-6-5; everything else in fours.
    function group(digits) {
        if (/^3[47]/.test(digits)) {
            return [digits.slice(0, 4), digits.slice(4, 10), digits.slice(10, 15)]
                .filter(Boolean).join(' ');
        }
        return (digits.match(/.{1,4}/g) || []).join(' ');
    }

    if (numberInput && brandLabel) {
        numberInput.addEventListener('input', () => {
            const digits = numberInput.value.replace(/\D/g, '').slice(0, 19);
            // Reformatting moves the caret to the end. Only rewrite when the value
            // actually changes, so typing mid-number isn't yanked to the end on every key.
            const formatted = group(digits);
            if (numberInput.value !== formatted) {
                numberInput.value = formatted;
            }
            brandLabel.textContent = digits.length >= 2 ? (detectBrand(digits) || '') : '';
        });
    }

    // A failed submit re-renders the whole page (POST -> 400 -> render), and the browser
    // drops the reader at the very top — so on a phone the message sits somewhere below
    // the fold and has to be hunted for. Take them straight to the first one instead.
    //
    // Focus rather than scroll alone: it puts the caret in the field that needs fixing,
    // announces the field to a screen reader, and scrolls it into view as a side effect.
    // scrollIntoView still runs first because focus() alone would leave the field wherever
    // the browser decides, often flush against the sticky header.
    const firstError = document.querySelector('.field-error');
    if (firstError) {
        const field = firstError.closest('.field');
        const input = field && field.querySelector('input, select, textarea');
        const target = input || firstError;

        // 'instant', not the default: html carries scroll-behavior: smooth, so the page
        // would otherwise animate down from the top on arrival, which reads as a glitch.
        target.scrollIntoView({ block: 'center', behavior: 'instant' });
        if (input) {
            input.focus({ preventScroll: true });
        }

        // Pair every message with its control for assistive tech, which the visual
        // red text alone does not do.
        document.querySelectorAll('.field-error').forEach((message) => {
            const owner = message.closest('.field');
            const control = owner && owner.querySelector('input, select, textarea');
            if (control) {
                control.setAttribute('aria-invalid', 'true');
            }
        });
    }

    // Prevents a double-charge from an impatient second click, and says what the wait is
    // for: the server pauses to simulate a card authorisation before it writes anything
    // (controllers/purchaseController.js), so without this the page just sits there.
    // Left until submit so a failed required-field check doesn't strand the button.
    const form = document.querySelector('[data-card-form]');
    const payButton = form && form.querySelector('[data-pay-button]');
    if (form && payButton) {
        form.addEventListener('submit', () => {
            payButton.disabled = true;
            payButton.classList.add('is-processing');
            const label = payButton.dataset.processing;
            if (label) payButton.textContent = label;
        });
    }
})();
