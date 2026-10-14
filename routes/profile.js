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
const { uploadAvatar: parseAvatarUpload } = require('../middleware/uploadAvatar');
const { uploadAvatar, removeAvatar, serveAvatar } = require('../controllers/avatarController');

router.get('/profile', requireAuth, showProfile);
router.post('/profile', requireAuth, profileValidators, updateProfile);
router.post('/profile/password', requireAuth, passwordValidators, updatePassword);
router.post('/profile/notifications', requireAuth, updatePreferences);
// Task 16 — profile picture. The upload form is multipart, so its CSRF token travels in the
// query string (csurf runs before multer has parsed the body) — same as the admin logo form.
router.post('/profile/avatar', requireAuth, parseAvatarUpload, uploadAvatar);
router.post('/profile/avatar/delete', requireAuth, removeAvatar);
// Public, no auth: pictures appear next to reviews, which guests can read.
router.get('/users/:id/avatar', serveAvatar);

module.exports = router;
