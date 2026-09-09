const multer = require('multer');

// memoryStorage, not diskStorage: the destination folder is storage/uploads/claims/<claim_id>/,
// and claim_id doesn't exist until the claim row is INSERTed inside submitClaim's
// transaction. Buffering here lets the controller validate everything (ownership, field
// signatures) BEFORE writing anything to disk or opening the transaction.
const storage = multer.memoryStorage();

// This is a cheap, spoofable pre-filter (extension + client mimetype) purely to reject
// obviously-wrong files early. utils/fileSignature.js's detectFileType() on the actual
// buffer, run in the controller after upload completes, is the real check.
const ALLOWED_MIMETYPES = new Set(['image/jpeg', 'image/png', 'application/pdf']);

function fileFilter(req, file, cb) {
    cb(null, ALLOWED_MIMETYPES.has(file.mimetype));
}

const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024, // 5MB per file
        files: 5,
    },
});

// Field name matches views/submit-claim.ejs's <input name="documents" multiple>.
const claimDocumentsUpload = upload.array('documents', 5);

module.exports = { claimDocumentsUpload };
