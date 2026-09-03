const express = require('express');
const router = express.Router();

const { listPolicies } = require('../controllers/policyController');

router.get('/policies', listPolicies);

module.exports = router;
