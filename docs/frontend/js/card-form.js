// card-form.js — card number grouping and network detection, shared by payment.html and
// instalment-payment.html. Display convenience only: nothing here is stored or submitted.
// Same rules as the real app's public/js/cardForm.js and utils/cardBrand.js.
(function () {
    const numberInput = document.getElementById('cnum');
    const brandLabel = document.getElementById('cardBrand');
    if (!numberInput || !brandLabel) return;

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

    numberInput.addEventListener('input', () => {
        const digits = numberInput.value.replace(/\D/g, '').slice(0, 19);
        const formatted = group(digits);
        if (numberInput.value !== formatted) numberInput.value = formatted;
        brandLabel.textContent = digits.length >= 2 ? (detectBrand(digits) || '') : '';
    });
})();
