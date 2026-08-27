const rateLimit = require('express-rate-limit');
const renderPage = require('../utils/renderPage');

// Renders the rate-limit message through the normal page/layout instead of
// express-rate-limit's default plain-text res.send(), so a throttled user still
// sees the branded login/register page instead of a blank page of raw text.
function rateLimitHandler(page, title) {
    return (req, res, next) => {
        res.status(429);
        renderPage(res, next, page, {
            title,
            activeNav: null,
            compareCount: 2,
            error: 'Too many attempts. Please try again in 15 minutes.',
            formData: req.body,
        });
    };
}

// Separate instances per route so hammering one doesn't lock out the others.
// 8 seeded accounts (Task 4) with unlimited password guesses would otherwise be an
// open invitation to brute-force.
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    handler: rateLimitHandler('login', 'Login'),
});

const registerLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    handler: rateLimitHandler('register', 'Register'),
});

const logoutLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
});

module.exports = { loginLimiter, registerLimiter, logoutLimiter };
