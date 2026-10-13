const multer = require('multer');
const { MAX_CLAIM_DOCUMENTS } = require('../utils/claimLimits');

// memoryStorage, not diskStorage: the destination folder is storage/uploads/claims/<claim_id>/,
// and claim_id doesn't exist until the claim row is INSERTed inside submitClaim's
// transaction. Buffering here lets the controller validate everything (ownership, field
// signatures) BEFORE writing anything to disk or opening the transaction.
const storage = multer.memoryStorage();

// This is a cheap, spoofable pre-filter (extension + client mimetype) purely to reject
// obviously-wrong files early. utils/fileSignature.js's detectFileType() on the actual
// buffer, run in the controller after upload completes, is the real check — this set just
// needs to include whatever detectFileType() can recognize, so a genuine file of an
// accepted type never gets rejected here before it even reaches that real check.
const ALLOWED_MIMETYPES = new Set([
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
    'image/bmp',
    'image/x-ms-bmp', // some browsers send this instead of image/bmp for .bmp files
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
    'audio/mpeg',
    'audio/mp3', // some browsers send this instead of audio/mpeg for .mp3 files
    'audio/wav',
    'audio/x-wav', // ditto, for .wav
    'audio/ogg',
    'video/mp4',
    'video/quicktime', // .mov — detectFileType() reports it as 'mp4' (same ftyp container)
    'video/webm',
    'text/plain',
]);

function fileFilter(req, file, cb) {
    cb(null, ALLOWED_MIMETYPES.has(file.mimetype));
}

const upload = multer({
    storage,
    fileFilter,
    limits: {
        // Evidence can now be a short video or audio clip, not just a photo or a document —
        // a few seconds of phone video easily exceeds the 5MB this used to be. 50MB is
        // still small enough that MAX_CLAIM_DOCUMENTS of them stays a bounded amount of
        // storage per claim.
        fileSize: 50 * 1024 * 1024,
        files: MAX_CLAIM_DOCUMENTS,
    },
});

// Field name matches views/submit-claim.ejs's <input name="documents" multiple>.
const claimDocumentsUpload = upload.array('documents', MAX_CLAIM_DOCUMENTS);

module.exports = { claimDocumentsUpload };
