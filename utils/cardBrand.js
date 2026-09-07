// Card network detection from the number itself, plus a Luhn check.
//
// Checkout no longer asks which network a card is on — that is derivable from the first
// few digits (the IIN/BIN, ISO/IEC 7812), so asking is a question the form can answer for
// itself. The DETECTED brand is what gets stored in payment.provider; the number it was
// derived from is never stored, never logged, and never sent back to the page.
//
// Detection runs on the SERVER, off the submitted number. public/js/pages/payment.js runs
// the same rules for the live label next to the field, but that is a display convenience —
// nothing the browser reports is trusted or stored.

// Ranges below are the stable, published prefixes for each network.
//
// ArCa is the one to treat with care. It is Armenia's domestic card system, and MII 9 is
// the ISO 7812 range reserved for national assignment, which is where a domestic scheme
// like ArCa sits — but that is a range, not a published ArCa-specific prefix, and real
// Armenian banks also issue ArCa cards co-badged with Visa/Mastercard (those carry the
// international prefix and are correctly detected as Visa/Mastercard here). Before this
// mattered for real money it should be checked against an actual BIN table.
const BRANDS = [
    {
        name: 'Visa',
        matches: (digits) => /^4/.test(digits),
    },
    {
        name: 'MasterCard',
        // The classic 51–55 block plus the 2221–2720 range Mastercard added in 2017.
        matches: (digits) => /^5[1-5]/.test(digits) || inRange(digits, 4, 2221, 2720),
    },
    {
        name: 'American Express',
        matches: (digits) => /^3[47]/.test(digits),
    },
    {
        name: 'ArCa',
        matches: (digits) => /^9/.test(digits),
    },
];

// Whether the first `length` digits, read as a number, fall inside [min, max].
function inRange(digits, length, min, max) {
    if (digits.length < length) return false;
    const prefix = Number(digits.slice(0, length));
    return prefix >= min && prefix <= max;
}

// Strips spaces and dashes — people type card numbers in groups.
function normalizeCardNumber(value) {
    return String(value || '').replace(/[\s-]/g, '');
}

function isDigits(value) {
    return /^\d+$/.test(value);
}

// The Luhn checksum every card number satisfies. Catches a mistyped digit, which is what
// it is for — it says nothing about whether the card exists or has funds.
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

// The network name, or null when no rule matches — never a guess. The caller decides what
// an unrecognised card means; this module does not invent a brand for it.
function detectCardBrand(value) {
    const digits = normalizeCardNumber(value);
    if (!digits || !isDigits(digits)) return null;
    const brand = BRANDS.find((candidate) => candidate.matches(digits));
    return brand ? brand.name : null;
}

module.exports = {
    normalizeCardNumber,
    isDigits,
    isLuhnValid,
    detectCardBrand,
    SUPPORTED_BRANDS: BRANDS.map((b) => b.name),
};
