// TEMPORARY (Task 2) — remove this whole file and its mount in server.js during Task 12.
const express = require('express');
const router = express.Router();
const pool = require('../config/db');

router.get('/debug/db', async (req, res, next) => {
    try {
        const [rows] = await pool.query('SELECT COUNT(*) AS count FROM policy');
        res.json({ policyCount: rows[0].count });
    } catch (err) {
        next(err);
    }
});

module.exports = router;