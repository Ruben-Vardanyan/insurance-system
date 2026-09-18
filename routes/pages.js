const express = require('express');
const router = express.Router();

const renderPage = require('../utils/renderPage');

// GET /dashboard moved to routes/dashboard.js in Task 10 — it is DB-backed now, not a
// static mockup.

// GET /profile and its POST routes moved to routes/profile.js in Task 10 — same reason.

router.get('/login', (req, res, next) => {
    renderPage(res, next, 'login', {
        title: res.locals.t('auth.loginTitle'),
        activeNav: null,
    });
});

router.get('/register', (req, res, next) => {
    renderPage(res, next, 'register', {
        title: res.locals.t('auth.registerTitle'),
        activeNav: null,
    });
});

router.get('/privacy-policy', (req, res, next) => {
    renderPage(res, next, 'privacy-policy', {
        title: 'Privacy Policy',
        activeNav: null,
        lastUpdated: 'January 15, 2025',
    });
});

// GET /payment and GET /confirmation moved to routes/purchase.js in Task 8 — they are
// DB-backed now, not static mockups.

// GET /claims/new and GET /claims/:id moved to routes/claims.js in Task 9 — they are
// DB-backed now, not static mockups.

module.exports = router;
