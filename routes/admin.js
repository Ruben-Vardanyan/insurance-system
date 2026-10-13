const express = require('express');
const router = express.Router();

const { requireAuth, requireAdmin } = require('../middleware/auth');
const { companyLogoUpload } = require('../middleware/uploadLogo');
const {
    adminDashboard,
    adminUsersList,
    updateUserAccount,
    adminCompaniesList,
    adminCompanyEditForm,
    updateCompany,
} = require('../controllers/adminController');
const { toggleReviewVisibility } = require('../controllers/reviewController');

// Same MulterError -> next(err) wrapper routes/claims.js uses for claim documents, so a
// bad logo (too large, wrong field, or middleware/uploadLogo.js's own fileFilter
// rejecting a non-image) reaches the app's normal error handler as a 400 instead of a 500
// or an uncaught exception — every error this callback can receive is the client's fault.
function uploadLogo(req, res, next) {
    companyLogoUpload(req, res, (err) => {
        if (err) {
            err.status = 400;
            return next(err);
        }
        next();
    });
}

// Every route here is admin-only. /admin/claims and /admin/claims/:id/status already
// exist in routes/claims.js (Task 9, D35) and are untouched by this file.
router.get('/admin', requireAuth, requireAdmin, adminDashboard);

router.get('/admin/users', requireAuth, requireAdmin, adminUsersList);
router.post('/admin/users/:id', requireAuth, requireAdmin, updateUserAccount);

router.get('/admin/companies', requireAuth, requireAdmin, adminCompaniesList);
router.get('/admin/companies/:id/edit', requireAuth, requireAdmin, adminCompanyEditForm);
router.post('/admin/companies/:id', requireAuth, requireAdmin, uploadLogo, updateCompany);
// Task 15: hide/unhide one customer review (moderation). Recomputes the company's rating.
router.post('/admin/reviews/:id/visibility', requireAuth, requireAdmin, toggleReviewVisibility);

module.exports = router;
