const express = require('express');
const router = express.Router();

const renderPage = require('../utils/renderPage');
const { formatDate } = require('../utils/format');
const { redirectIfAuthenticated } = require('../middleware/auth');

// Date the legal pages' copy last changed; formatted per locale at render time.
const LEGAL_LAST_UPDATED = '2026-10-15';

// GET /dashboard moved to routes/dashboard.js in Task 10 — it is DB-backed now, not a
// static mockup.

// GET /profile and its POST routes moved to routes/profile.js in Task 10 — same reason.

// Guest-only: an already-logged-in session gets sent to /dashboard rather than shown a
// login/register form it has no reason to submit (Task 12 audit finding).
router.get('/login', redirectIfAuthenticated, (req, res, next) => {
    renderPage(res, next, 'login', {
        title: res.locals.t('auth.loginTitle'),
        activeNav: null,
    });
});

router.get('/register', redirectIfAuthenticated, (req, res, next) => {
    renderPage(res, next, 'register', {
        title: res.locals.t('auth.registerTitle'),
        activeNav: null,
    });
});

router.get('/privacy-policy', (req, res, next) => {
    renderPage(res, next, 'privacy-policy', {
        title: res.locals.t('legal.privacy.title'),
        activeNav: null,
        lastUpdated: formatDate(LEGAL_LAST_UPDATED, res.locals.locale),
    });
});

router.get('/terms-of-service', (req, res, next) => {
    renderPage(res, next, 'terms-of-service', {
        title: res.locals.t('legal.terms.title'),
        activeNav: null,
        lastUpdated: formatDate(LEGAL_LAST_UPDATED, res.locals.locale),
    });
});

router.get('/about', (req, res, next) => {
    renderPage(res, next, 'about', {
        title: res.locals.t('legal.about.title'),
        activeNav: null,
    });
});

router.get('/contact', (req, res, next) => {
    renderPage(res, next, 'contact', {
        title: res.locals.t('legal.contact.title'),
        activeNav: null,
    });
});

// GET /payment and GET /confirmation moved to routes/purchase.js in Task 8 — they are
// DB-backed now, not static mockups.

// GET /claims/new and GET /claims/:id moved to routes/claims.js in Task 9 — they are
// DB-backed now, not static mockups.

module.exports = router;
