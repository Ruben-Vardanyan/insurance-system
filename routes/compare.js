const express = require('express');
const router = express.Router();

const { compareView } = require('../controllers/compareController');

router.get('/compare', compareView);

module.exports = router;
