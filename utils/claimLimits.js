// The two numeric limits on a claim's form, defined ONCE here and read by every layer that
// needs to check or display them — middleware/upload.js (multer's own `files` limit),
// controllers/claimController.js (the server-side re-check, and the value handed to
// views/submit-claim.ejs as a data-* attribute), and public/js/pages/submit-claim.js (the
// client-side pre-check, reading that attribute rather than holding its own copy). One
// number changed in one place, instead of three hand-kept-in-sync literals drifting apart.

// Raised from 5 to 10 during the Task 12 audit.
const MAX_CLAIM_DOCUMENTS = 10;

// estimated_amount is customer-reported, not authoritative (docs/db/insurance_db.sql's own
// comment on the column), but still bounded — nothing about a personal insurance claim is
// plausibly worth more than this, and it keeps a typo (an extra zero or two) from producing
// an absurd number that then shows up next to the claim everywhere it's displayed.
const MAX_ESTIMATED_AMOUNT = 500_000_000;

module.exports = { MAX_CLAIM_DOCUMENTS, MAX_ESTIMATED_AMOUNT };
