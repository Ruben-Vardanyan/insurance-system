// The four billing fields on `user`: country, city, address, id_document_number.
// Originally local to controllers/purchaseController.js (Task 8, checkout is billing +
// card) — extracted here in Task 10 once controllers/profileController.js needed the exact
// same four rules to edit the same four columns. Same extraction reasoning as
// utils/cardPayment.js's own split from purchaseController.js: shared once a second caller
// exists, not before.
const { body } = require('express-validator');
const { tReq } = require('./cardPayment');
const { COLUMN_MAX } = require('./columnLimits');

const billingValidators = [
    body('country').trim().notEmpty().withMessage((v, { req }) => tReq(req, 'validation.countryRequired'))
        .isLength({ max: COLUMN_MAX.country }).withMessage((v, { req }) => tReq(req, 'validation.tooLong', { max: COLUMN_MAX.country })),
    body('city').trim().notEmpty().withMessage((v, { req }) => tReq(req, 'validation.cityRequired'))
        .isLength({ max: COLUMN_MAX.city }).withMessage((v, { req }) => tReq(req, 'validation.tooLong', { max: COLUMN_MAX.city })),
    body('address').trim().notEmpty().withMessage((v, { req }) => tReq(req, 'validation.addressRequired'))
        .isLength({ max: COLUMN_MAX.address }).withMessage((v, { req }) => tReq(req, 'validation.tooLong', { max: COLUMN_MAX.address })),
    body('idDocumentNumber').trim().isLength({ min: 4, max: 50 })
        .withMessage((v, { req }) => tReq(req, 'validation.idDocumentRequired')),
];

module.exports = { billingValidators };
