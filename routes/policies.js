const express = require('express');
const router = express.Router();

const { listPolicies, policyDetail } = require('../controllers/policyController');

router.get('/policies', listPolicies);
router.get('/policies/:id', policyDetail);

module.exports = router;
