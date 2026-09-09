// Customer-facing record numbers — the strings a customer quotes back on the phone.
//
// Both formats live here rather than next to the code that writes them, so the two
// cannot drift apart on padding width. They are the ONLY definitions of these formats.
//
// Both are stored on their row (purchased_policy.reference, claim.reference) rather than
// rebuilt at display time, so a number a customer reads out can actually be looked up.
// Both embed their row's AUTO_INCREMENT id, so neither can be written by the INSERT that
// creates the row — each is filled in by an UPDATE inside the same transaction (MySQL and
// MariaDB both forbid a generated expression over an AUTO_INCREMENT column).
//
// PADDING WIDENS, IT DOES NOT TRUNCATE. String(100000).padStart(5, '0') is '100000', so
// the format grows a character rather than losing one once ids pass the pad width. Two
// consequences, both load-bearing:
//   - NEVER `ORDER BY reference`. Lexicographically 'CLM-2026-00100' < 'CLM-2026-09999'
//     the moment widths differ, so ordering would silently scramble. Order by a date plus
//     the id instead — every list in this app does.
//   - Nothing may parse a fixed offset out of a reference (no SUBSTRING(reference, 10)).
//     The contract is "prefix, year, then AT LEAST five digits", not a fixed length.

const POLICY_REFERENCE_PAD = 5;
const CLAIM_REFERENCE_PAD = 5;

function formatPolicyReference(purchaseYear, purchasedPolicyId) {
    return `INS-${purchaseYear}-${String(purchasedPolicyId).padStart(POLICY_REFERENCE_PAD, '0')}`;
}

function formatClaimReference(submitYear, claimId) {
    return `CLM-${submitYear}-${String(claimId).padStart(CLAIM_REFERENCE_PAD, '0')}`;
}

module.exports = {
    POLICY_REFERENCE_PAD,
    CLAIM_REFERENCE_PAD,
    formatPolicyReference,
    formatClaimReference,
};
