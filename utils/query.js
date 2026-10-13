// Small query-string normalizers shared by any controller that reads req.query
// directly. Extracted from controllers/policyController.js when
// compareController.js needed the exact same ?ids= parsing (Task 7) — two real
// call sites justify pulling these out rather than a third copy-paste.

// A checkbox group (or a repeated ?key=1&key=2) arrives as a bare string when
// exactly one value is present, and as an array when more than one is —
// normalize both shapes to an array.
function toArray(value) {
    if (value === undefined) return [];
    return Array.isArray(value) ? value : [value];
}

function toFiniteNumber(value) {
    const n = Number.parseFloat(value);
    return Number.isFinite(n) ? n : null;
}

module.exports = { toArray, toFiniteNumber };
