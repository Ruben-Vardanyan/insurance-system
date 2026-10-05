// card-form.js — card number grouping and network detection, shared by payment.html and
// instalment-payment.html, plus the card rules checkout validates with.
// Same rules as the real app's public/js/cardForm.js (the live label) and utils/cardBrand.js
// (normalise, Luhn, detect — what the server validates and stores the network from).
(function () {
	// Strips spaces and dashes — people type card numbers in groups.
	const normalize = (value) => String(value || '').replace(/[\s-]/g, '');

	// The Luhn checksum every card number satisfies: catches a mistyped digit.
	function isLuhnValid(digits) {
		let sum = 0;
		let double = false;
		for (let i = digits.length - 1; i >= 0; i -= 1) {
			let value = digits.charCodeAt(i) - 48;
			if (double) {
				value *= 2;
				if (value > 9) value -= 9;
			}
			sum += value;
			double = !double;
		}
		return sum % 10 === 0;
	}

	// The network name, or null when no rule matches — never a guess. ArCa sits on MII 9, the
	// ISO 7812 national-assignment range (see utils/cardBrand.js for why that is the uncertain one).
	function detectBrand(value) {
		const digits = normalize(value);
		if (!/^\d+$/.test(digits)) return null;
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

	// utils/cardPayment.js's two card-number rules: digits only, 13–19 long, Luhn-valid.
	function isValidNumber(value) {
		const digits = normalize(value);
		return /^\d+$/.test(digits) && digits.length >= 13 && digits.length <= 19 && isLuhnValid(digits);
	}

	window.CardRules = {normalize, isLuhnValid, detectBrand, isValidNumber};

	const numberInput = document.getElementById('cnum');
	const brandLabel = document.getElementById('cardBrand');
	if (!numberInput || !brandLabel) return;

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
		// Only rewrite when the value changes, so typing mid-number keeps the caret in place.
		const formatted = group(digits);
		if (numberInput.value !== formatted) numberInput.value = formatted;
		brandLabel.textContent = digits.length >= 2 ? (detectBrand(digits) || '') : '';
	});
})();
