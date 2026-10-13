const express = require('express');
const router = express.Router();

const { listCompanies, companyDetail, serveCompanyLogo } = require('../controllers/companyController');

router.get('/companies', listCompanies);
router.get('/companies/:id', companyDetail);
// Public, no auth — a company logo is marketing content shown on this same page's cards.
// Two segments after /companies/:id, so it never collides with the detail route above.
router.get('/companies/:id/logo', serveCompanyLogo);

module.exports = router;
