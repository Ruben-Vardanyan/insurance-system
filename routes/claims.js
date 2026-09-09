const express = require('express');
const router = express.Router();
const multer = require('multer');

const { requireAuth, requireAdmin } = require('../middleware/auth');
const { claimDocumentsUpload } = require('../middleware/upload');
const {
    newClaimForm,
    submitClaim,
    listClaims,
    claimDetail,
    downloadDocument,
    adminClaimsList,
    updateClaimStatus,
} = require('../controllers/claimController');

// Wraps multer's callback-style middleware so a MulterError (bad file size/count) reaches
// the app's normal error handler as a 400, instead of falling through as an uncaught
// exception or a bare 500.
function upload(req, res, next) {
    claimDocumentsUpload(req, res, (err) => {
        if (err instanceof multer.MulterError) {
            err.status = 400;
            return next(err);
        }
        if (err) return next(err);
        next();
    });
}

// A claim belongs to a user, so every customer-facing route here is behind requireAuth.
router.get('/claims/new', requireAuth, newClaimForm);
// State-changing -> POST, never GET (project rule). CSRF is global (server.js);
// views/submit-claim.ejs carries the hidden _csrf field.
router.post('/claims', requireAuth, upload, submitClaim);
router.get('/claims', requireAuth, listClaims);
router.get('/claims/:id', requireAuth, claimDetail);
router.get('/claims/:claimId/documents/:docId', requireAuth, downloadDocument);

// Admin claim review (pulled forward from Task 11's own spec — see docs/BUILD_PLAN.md).
router.get('/admin/claims', requireAuth, requireAdmin, adminClaimsList);
router.post('/admin/claims/:id/status', requireAuth, requireAdmin, updateClaimStatus);

module.exports = router;
