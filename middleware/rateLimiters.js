const rateLimit = require('express-rate-limit');
const renderPage = require('../utils/renderPage');

// Renders the rate-limit message through the normal page/layout instead of
// express-rate-limit's default plain-text res.send(), so a throttled user still
// sees the branded login/register page instead of a blank page of raw text.
function rateLimitHandler(page, titleKey) {
    return (req, res, next) => {
        res.status(429);
        renderPage(res, next, page, {
            title: res.locals.t(titleKey),
            activeNav: null,
            error: res.locals.t('validation.tooManyAttempts'),
            formData: req.body,
        });
    };
}

// Separate instances per route so hammering one doesn't lock out the others.
// 8 seeded accounts (Task 4) with unlimited password guesses would otherwise be an
// open invitation to brute-force. 20/15min (tightened during the Task 12 audit from an
// initial 100, which was too generous to meaningfully slow down guessing) still comfortably
// covers a real user fumbling their password a few times.
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    handler: rateLimitHandler('login', 'auth.loginTitle'),
});

const registerLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    handler: rateLimitHandler('register', 'auth.registerTitle'),
});

const logoutLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
});

module.exports = { loginLimiter, registerLimiter, logoutLimiter };
