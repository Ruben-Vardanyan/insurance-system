const express = require('express');
const router = express.Router();

const { listCompanies, companyDetail } = require('../controllers/companyController');

router.get('/companies', listCompanies);
router.get('/companies/:id', companyDetail);

module.exports = router;
