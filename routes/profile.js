const express = require('express');
const router = express.Router();

const { requireAuth } = require('../middleware/auth');
const {
    profileValidators,
    passwordValidators,
    showProfile,
    updateProfile,
    updatePassword,
    updatePreferences,
} = require('../controllers/profileController');

router.get('/profile', requireAuth, showProfile);
router.post('/profile', requireAuth, profileValidators, updateProfile);
router.post('/profile/password', requireAuth, passwordValidators, updatePassword);
router.post('/profile/notifications', requireAuth, updatePreferences);

module.exports = router;
