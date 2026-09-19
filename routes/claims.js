const express = require('express');
const router = express.Router();
const multer = require('multer');

const { requireAuth, requireAdmin } = require('../middleware/auth');
const { claimDocumentsUpload } = require('../middleware/upload');
const {
    selectClaimPolicy,
    newClaimForm,
    submitClaim,
    editClaimForm,
    updateClaim,
    deleteClaim,
    listClaims,
    claimDetail,
    downloadDocument,
    previewDocument,
    adminClaimsList,
    updateClaimStatus,
    handleClaimUploadError,
} = require('../controllers/claimController');

// Wraps multer's callback-style middleware so a MulterError (too many files, or one over
// the size limit) re-renders the SAME claim form with a friendly message, same as every
// other claim-form problem, instead of falling through to the generic error page — this
// error happens before submitClaim/updateClaim ever run, so nothing else would catch it.
// mode tells handleClaimUploadError which of the two forms (and which id/policy) to rebuild.
function upload(mode) {
    return function (req, res, next) {
        claimDocumentsUpload(req, res, (err) => {
            if (err instanceof multer.MulterError) {
                return handleClaimUploadError(req, res, next, mode, err);
            }
            if (err) return next(err);
            next();
        });
    };
}

// A claim belongs to a user, so every customer-facing route here is behind requireAuth.
//
// Filing a claim is two steps (decision D40, as amended in Task 9.3): pick which active
// policy it is against, then fill in the incident on a form that already knows the policy.
// Both are GETs — nothing is written until the POST. `/claims/new/:policyId` has two
// segments after /claims, so it can never be caught by `/claims/:id` below.
router.get('/claims/new', requireAuth, selectClaimPolicy);
router.get('/claims/new/:policyId', requireAuth, newClaimForm);
// State-changing -> POST, never GET (project rule). CSRF is global (server.js); because
// this form is multipart, views/submit-claim.ejs sends _csrf in the action's query string
// rather than a hidden field — the view's own comment explains why a field can't work.
router.post('/claims', requireAuth, upload('create'), submitClaim);
router.get('/claims', requireAuth, listClaims);
// Editing/deleting a claim is only ever the owner's own call (decision D41) — both are
// re-verified in the controller's own WHERE clauses, same as everything else here. Two
// segments after /claims/:id, so neither collides with /claims/:id below.
router.get('/claims/:id/edit', requireAuth, editClaimForm);
router.post('/claims/:id/edit', requireAuth, upload('edit'), updateClaim);
router.post('/claims/:id/delete', requireAuth, deleteClaim);
router.get('/claims/:id', requireAuth, claimDetail);
router.get('/claims/:claimId/documents/:docId', requireAuth, downloadDocument);
router.get('/claims/:claimId/documents/:docId/preview', requireAuth, previewDocument);

// Admin claim review (pulled forward from Task 11's own spec — see docs/BUILD_PLAN.md).
router.get('/admin/claims', requireAuth, requireAdmin, adminClaimsList);
router.post('/admin/claims/:id/status', requireAuth, requireAdmin, updateClaimStatus);

module.exports = router;
