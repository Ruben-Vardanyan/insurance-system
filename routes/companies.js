const express = require('express');
const router = express.Router();

const { requireAuth } = require('../middleware/auth');
const { listCompanies, companyDetail, serveCompanyLogo } = require('../controllers/companyController');
const { saveReview, deleteReview } = require('../controllers/reviewController');

router.get('/companies', listCompanies);
router.get('/companies/:id', companyDetail);
// Task 15: a customer's own review of this company. POST + CSRF (the global csrf()
// middleware); eligibility and ownership are checked inside reviewController's transaction.
router.post('/companies/:id/review', requireAuth, saveReview);
router.post('/companies/:id/review/delete', requireAuth, deleteReview);
// Public, no auth — a company logo is marketing content shown on this same page's cards.
// Two segments after /companies/:id, so it never collides with the detail route above.
router.get('/companies/:id/logo', serveCompanyLogo);

module.exports = router;
