const express = require('express');
const router = express.Router();

const { requireAuth } = require('../middleware/auth');
const { cardValidators } = require('../utils/cardPayment');
const {
    listMyPolicies,
    myPolicyDetail,
    cancelPolicy,
    instalmentCheckout,
    submitInstalment,
} = require('../controllers/myPolicyController');

// A purchased policy belongs to one customer, so every route here is behind requireAuth
// and every query underneath re-asserts `pp.user_id = ?` in its WHERE clause.
router.get('/my-policies', requireAuth, listMyPolicies);
router.get('/my-policies/:id', requireAuth, myPolicyDetail);
// State-changing -> POST, never GET (project rule).
router.post('/my-policies/:id/cancel', requireAuth, cancelPolicy);
router.get('/my-policies/:id/pay', requireAuth, instalmentCheckout);
// State-changing -> POST, never GET (project rule). Not multipart, so the hidden _csrf
// field in the form is enough — csurf reads it off req.body.
router.post('/my-policies/:id/pay', requireAuth, cardValidators, submitInstalment);

module.exports = router;
