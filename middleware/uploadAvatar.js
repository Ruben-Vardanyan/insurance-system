const multer = require('multer');
const { AVATAR_MAX_BYTES } = require('../utils/avatar');

// Profile picture upload (Task 16). Same shape as middleware/uploadLogo.js: memoryStorage,
// because the file is never stored as sent — utils/avatar.js checks the real bytes and
// re-encodes them, and only that result is written to storage/uploads/avatars/.
const storage = multer.memoryStorage();

// Cheap, spoofable pre-filter on the browser's claimed type; utils/avatar.js's
// processAvatar() is the real check. No BMP: sharp can't decode it.
const ALLOWED_MIMETYPES = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);

const avatarMulter = multer({
    storage,
    fileFilter(req, file, cb) {
        if (!ALLOWED_MIMETYPES.has(file.mimetype)) {
            const err = new Error('Not a JPG, PNG, GIF or WebP image.');
            err.code = 'AVATAR_TYPE';
            return cb(err);
        }
        cb(null, true);
    },
    limits: { fileSize: AVATAR_MAX_BYTES, files: 1 },
}).single('avatar'); // matches views/profile.ejs's <input name="avatar">

// Unlike the admin logo upload (whose errors go to the generic error page), a profile
// picture is everyday customer UI: a too-big or wrong-type file should come back as a
// message on the profile page, not a 400 page. So the error is handed to the controller
// on req.avatarUploadError instead of next(err).
function uploadAvatar(req, res, next) {
    avatarMulter(req, res, (err) => {
        if (err) {
            req.avatarUploadError = err.code === 'LIMIT_FILE_SIZE' ? 'tooLarge' : 'invalidType';
        }
        next();
    });
}

module.exports = { uploadAvatar };
