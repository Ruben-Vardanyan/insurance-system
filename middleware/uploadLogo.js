const multer = require('multer');

// memoryStorage, same reasoning as middleware/upload.js: the controller validates the
// real image bytes (utils/fileSignature.js) and picks the on-disk filename before
// anything is written to storage/uploads/companies/.
const storage = multer.memoryStorage();

// Cheap, spoofable pre-filter (client mimetype only) — detectFileType() on the actual
// buffer, run in the controller, is the real check. This set just needs to cover
// everything detectFileType() can recognize as an image.
const ALLOWED_MIMETYPES = new Set([
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
    'image/bmp',
    'image/x-ms-bmp', // some browsers send this instead of image/bmp for .bmp files
]);

// Unlike middleware/upload.js's claim documents (several optional files — silently
// dropping one bad one still leaves the others), this is a single required-context field:
// silently excluding it would leave the admin thinking their logo uploaded when nothing
// happened. Reject with a real error instead, caught by routes/admin.js's uploadLogo
// wrapper.
function fileFilter(req, file, cb) {
    if (!ALLOWED_MIMETYPES.has(file.mimetype)) {
        return cb(new Error('That file is not a valid image (jpg, png, gif, webp, or bmp).'));
    }
    cb(null, true);
}

const upload = multer({
    storage,
    fileFilter,
    limits: {
        // A company logo is a small marketing image, not claim evidence — no reason to
        // allow anywhere near the 50MB claim documents get.
        fileSize: 2 * 1024 * 1024,
        files: 1,
    },
});

// Field name matches views/admin-company-edit.ejs's <input name="logo">.
const companyLogoUpload = upload.single('logo');

module.exports = { companyLogoUpload };
