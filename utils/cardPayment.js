// TAKING a card payment — the parts shared by checkout (Task 8) and the instalment
// payment on a purchased policy (Task 9.1).
//
// Extracted from controllers/purchaseController.js unchanged. The split from
// utils/purchaseRecord.js is by reason-to-change: that module is about reading a purchase
// back, this one is about charging a card. Neither is a grab bag.
const { body } = require('express-validator');
const { resolveLocale, translate } = require('../middleware/i18n');
const { normalizeCardNumber, isDigits, isLuhnValid, detectCardBrand } = require('./cardBrand');

// Checkout takes card payments only, so payment_method is a server-side constant — there
// is no method field on the form to trust. The ENUM still carries 'bank_transfer', 'cash'
// and 'online_wallet' because the seeded historical purchases use them and the confirmation
// page still has to label those rows; there is no reason to shrink a correct column.
const CARD_PAYMENT_METHOD = 'card';

// A real card payment is authorised by a gateway before anything is recorded, and that
// round trip takes a moment. Nothing here talks to a gateway (payments are simulated —
// docs/PRODUCTION-GAPS.md), so without this pause the "Pay" button and the confirmation
// page land in the same instant, which reads as though no payment was attempted at all.
const GATEWAY_DELAY_MS = 1500;

function simulateGatewayAuthorization() {
    return new Promise((resolve) => setTimeout(resolve, GATEWAY_DELAY_MS));
}

// express-validator resolves messages per-request off `req` — there is no res.locals.t
// available inside a validator chain. Same helper authController.js uses.
function tReq(req, key, params) {
    return translate(resolveLocale(req), key, params);
}

function fieldErrors(validationErrorArray) {
    const errors = {};
    for (const err of validationErrorArray) {
        if (!errors[err.path]) {
            errors[err.path] = err.msg;
        }
    }
    return errors;
}

// Card details are echoed back on a validation re-render EXCEPT the number and CVV: those
// are the two a page has no business redisplaying, and neither is ever stored or logged.
function cardFormView(body) {
    return {
        cardholderName: (body && body.cardholderName) || '',
        expiry: (body && body.expiry) || '',
    };
}

// The five card rules, split out of Task 8's purchaseValidators so the instalment form can
// reuse exactly them and nothing else. An instalment does NOT re-collect billing details:
// those were snapshotted onto purchased_policy.billing_details at the moment of sale
// (decision D27) and a later payment has no business rewriting that record.
const cardValidators = [
    body('cardholderName').trim().notEmpty()
        .withMessage((v, { req }) => tReq(req, 'validation.cardholderNameRequired')),
    // The card number is load-bearing — the network stored on payment.provider is derived
    // from it — so it is actually validated rather than waved through: digits only, a
    // plausible length, and a Luhn checksum to catch a mistyped digit.
    body('cardNumber').custom((value) => {
        const digits = normalizeCardNumber(value);
        return isDigits(digits) && digits.length >= 13 && digits.length <= 19 && isLuhnValid(digits);
    }).withMessage((v, { req }) => tReq(req, 'validation.cardNumberInvalid')),
    // A number that passes Luhn but matches no network we handle is rejected rather than
    // stored with a null or guessed brand.
    body('cardNumber').custom((value) => detectCardBrand(value) !== null)
        .withMessage((v, { req }) => tReq(req, 'validation.cardBrandUnsupported')),
    body('expiry').trim().matches(/^\d{2}\s*\/\s*\d{2}$/)
        .withMessage((v, { req }) => tReq(req, 'validation.expiryInvalid')),
    body('cvv').trim().matches(/^\d{3,4}$/)
        .withMessage((v, { req }) => tReq(req, 'validation.cvvInvalid')),
];

// Only these eight digits are ever kept, and only after the number has been validated and
// used to identify the network. The rest of the PAN, the expiry and the CVV go no further
// than the request that carried them.
function cardFragments(cardNumber) {
    const digits = normalizeCardNumber(cardNumber);
    return {
        first4: digits.slice(0, 4),
        last4: digits.slice(-4),
        brand: detectCardBrand(cardNumber),
    };
}

module.exports = {
    CARD_PAYMENT_METHOD,
    GATEWAY_DELAY_MS,
    simulateGatewayAuthorization,
    tReq,
    fieldErrors,
    cardFormView,
    cardValidators,
    cardFragments,
};
