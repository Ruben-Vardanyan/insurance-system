const express = require('express');
const router = express.Router();

const { SUPPORTED_LOCALES } = require('../middleware/i18n');

const isProduction = Boolean(Number(process.env.IS_PRODUCTION));
const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;

// Only place in the app that changes the locale cookie. Never appears in the URL bar —
// it always redirects straight back to returnTo.
router.post('/lang', (req, res) => {
    const { code, returnTo } = req.body;

    if (!SUPPORTED_LOCALES.includes(code)) {
        return res.status(400).send('400 - Unsupported language');
    }

    res.cookie('locale', code, {
        httpOnly: true,
        sameSite: 'lax',
        secure: isProduction,
        maxAge: ONE_YEAR_MS,
    });

    // same-site relative path only — a leading "//" is protocol-relative and can send
    // the browser off-site, so it's rejected same as an absolute URL would be.
    const safeReturnTo = typeof returnTo === 'string' && returnTo.startsWith('/') && !returnTo.startsWith('//')
        ? returnTo
        : '/';

    res.redirect(safeReturnTo);
});

module.exports = router;
