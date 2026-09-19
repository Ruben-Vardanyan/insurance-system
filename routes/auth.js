const express = require('express');
const router = express.Router();

const { loginLimiter, registerLimiter, logoutLimiter } = require('../middleware/rateLimiters');
const { redirectIfAuthenticated } = require('../middleware/auth');
const {
    registerValidators,
    loginValidators,
    register,
    login,
    logout,
} = require('../controllers/authController');

// Guest-only, same reasoning as the GET routes in routes/pages.js: without this, an
// already-logged-in session could resubmit valid credentials for a different account (or
// register a brand-new one) and silently switch identity, since register()/login() both
// call req.session.regenerate() unconditionally.
router.post('/register', redirectIfAuthenticated, registerLimiter, registerValidators, register);
router.post('/login', redirectIfAuthenticated, loginLimiter, loginValidators, login);
router.post('/logout', logoutLimiter, logout);

module.exports = router;
