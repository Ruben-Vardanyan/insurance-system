const express = require('express');
const router = express.Router();

const { loginLimiter, registerLimiter, logoutLimiter } = require('../middleware/rateLimiters');
const {
    registerValidators,
    loginValidators,
    register,
    login,
    logout,
} = require('../controllers/authController');

router.post('/register', registerLimiter, registerValidators, register);
router.post('/login', loginLimiter, loginValidators, login);
router.post('/logout', logoutLimiter, logout);

module.exports = router;
