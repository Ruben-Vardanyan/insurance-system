const express = require('express');
const router = express.Router();

const { requireAuth } = require('../middleware/auth');
const {
    checkoutView,
    purchaseValidators,
    submitPurchase,
    confirmationView,
} = require('../controllers/purchaseController');

// Every route here is behind requireAuth: a purchase belongs to a user, and the
// confirmation page shows one specific customer's committed record.
router.get('/payment', requireAuth, checkoutView);
// State-changing, so POST — never GET (project rule). CSRF is applied globally in
// server.js, and views/payment.ejs carries the hidden _csrf field.
router.post('/purchase', requireAuth, purchaseValidators, submitPurchase);
router.get('/purchase/:id/confirmation', requireAuth, confirmationView);

module.exports = router;
