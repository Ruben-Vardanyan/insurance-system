// Checkout (Task 8). Progressive enhancement only: the method tiles are real radio
// inputs, so the form submits the right value with JS disabled — this just hides the
// brand row and card fields belonging to the method that ISN'T selected.
//
// No pricing runs here. The order summary is rendered server-side from the same
// shared/pricing.js result the purchase itself is priced with, so there is nothing on
// this page for the client to recompute or disagree about.
(function () {
    const methodRadios = document.querySelectorAll('.method-radio');
    if (methodRadios.length === 0) return;

    const providerGroups = document.querySelectorAll('.provider-group');
    const cardDetails = document.querySelectorAll('.card-details');

    function applyMethod(method) {
        providerGroups.forEach((group) => {
            const isActive = group.dataset.method === method;
            group.hidden = !isActive;
            // Disabled, not merely hidden: a hidden-but-enabled radio is still reachable
            // by keyboard and would submit a brand belonging to the other method — which
            // the server rejects, so the user would be corrected for something invisible.
            group.querySelectorAll('.provider-radio').forEach((radio) => {
                radio.disabled = !isActive;
                if (!isActive) radio.checked = false;
            });
        });

        cardDetails.forEach((block) => {
            block.hidden = block.dataset.method !== method;
        });
    }

    methodRadios.forEach((radio) => {
        radio.addEventListener('change', () => {
            if (radio.checked) applyMethod(radio.value);
        });
    });

    // Prevents a double-charge from an impatient second click. Left until submit so a
    // failed client-side required-field check doesn't strand the button disabled.
    const form = document.querySelector('.pay-grid');
    const payButton = form && form.querySelector('.os-pay');
    if (form && payButton) {
        form.addEventListener('submit', () => {
            payButton.disabled = true;
        });
    }
})();
