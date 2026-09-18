const express = require('express');
const router = express.Router();

const { requireAuth } = require('../middleware/auth');
const { listPayments } = require('../controllers/paymentController');

router.get('/payments', requireAuth, listPayments);

module.exports = router;
