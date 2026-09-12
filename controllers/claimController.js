const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');

const pool = require('../config/db');
const renderPage = require('../utils/renderPage');
const { policyTypeIcon } = require('../utils/icons');
const { formatCoverage, formatDate, splitFilenameExt } = require('../utils/format');
const { toCompanyTile } = require('./companyController');
const { getStatusId } = require('../utils/statusIds');
const { detectFileType } = require('../utils/fileSignature');
const { formatClaimReference } = require('../utils/references');
const {
    fetchPurchasedPolicies,
    fetchPurchasedPolicy,
    toPurchasedPolicyView,
    syncLapsedPurchasedPolicies,
} = require('../utils/purchasedPolicy');

// storage/uploads/claims/<claim_id>/ — outside public/, matches docs/BUILD_PLAN.md Task 9
// and the existing seed_data.sql paths. Never the client's filename or extension: both are
// generated server-side (see submitClaim).
const CLAIMS_UPLOAD_ROOT = path.join(__dirname, '..', 'storage', 'uploads', 'claims');

const CLAIM_STATUS_NAMES = ['submitted', 'reviewing', 'approved', 'rejected'];

function claimUploadDir(claimId) {
    return path.join(CLAIMS_UPLOAD_ROOT, String(claimId));
}

// ---------------------------------------------------------------------------
// Shared view-model builders
// ---------------------------------------------------------------------------

// The "Related Policy" facts panel on claim-detail. Reads the policy's OWN status — which
// may no longer be active by the time an old claim is viewed — never a hardcoded "active".
function toRelatedPolicy(row, { localize, t, locale }) {
    return {
        name: localize(row, 'title'),
        typePill: { icon: policyTypeIcon(row.policy_type_id), label: localize(row, 'type_name') },
        company: toCompanyTile(
            {
                id: row.company_id,
                name_am: row.company_name_am,
                name_en: row.company_name_en,
                name_ru: row.company_name_ru,
                rating: row.rating,
                logo_url: row.logo_url,
            },
            localize
        ),
        policyNumber: row.reference,
        statusName: row.pp_status_name,
        status: t(`status.${row.pp_status_name}`),
        maxCoverage: formatCoverage(row.max_coverage_amount, locale, t),
        validUntil: formatDate(row.end_date, locale),
    };
}

// ---------------------------------------------------------------------------
// GET /claims/new — step 1: pick the policy
// ---------------------------------------------------------------------------

// The same list /my-policies renders, narrowed to what can actually be claimed against.
// fetchPurchasedPolicies runs the lapse sync before it reads, so a policy whose term ended
// or whose instalment went unpaid this morning is already out of the list — not offered
// here and then refused on the next step. Active-only is decision D40 as amended (Task 9.3):
// a chooser that lists things you cannot choose is noise, and /my-policies is where a
// customer sees an expired policy with its status.
async function selectClaimPolicy(req, res, next) {
    const { localize, t, locale } = res.locals;

    try {
        const { rows } = await fetchPurchasedPolicies(req.session.user.id, { activeOnly: true });

        renderPage(res, next, 'claim-select-policy', {
            title: t('nav.newClaim'),
            activeNav: null,
            policies: rows.map((row) => toPurchasedPolicyView(row, { localize, t, locale })),
        });
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// GET /claims/new/:policyId — step 2: the incident form, policy already chosen
// ---------------------------------------------------------------------------

// Ownership is in fetchPurchasedPolicy's WHERE: another customer's id returns no row and
// lands on the ordinary 404, never a 403 that would confirm the policy exists. An OWNED
// but no-longer-active policy (a bookmarked link, or one that lapsed since the picker
// rendered) goes back to the picker rather than onto a form the POST would then reject.
// None of this is the security boundary — submitClaim re-checks both on the POST.
async function newClaimForm(req, res, next) {
    const { localize, t, locale } = res.locals;

    try {
        const policyId = Number.parseInt(req.params.policyId, 10);
        if (!Number.isInteger(policyId) || policyId <= 0) {
            return next();
        }

        const row = await fetchPurchasedPolicy(policyId, req.session.user.id);
        if (!row) {
            return next();
        }
        if (row.status_name !== 'active') {
            return res.redirect('/claims/new');
        }

        renderPage(res, next, 'submit-claim', {
            title: t('claims.new.formTitle'),
            activeNav: null,
            policy: toPurchasedPolicyView(row, { localize, t, locale }),
            documentChecklist: [
                t('claims.new.checklist.policeReport'),
                t('claims.new.checklist.photos'),
                t('claims.new.checklist.invoice'),
                t('claims.new.checklist.idCopy'),
                t('claims.new.checklist.witness'),
            ],
        });
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// POST /claims — THE TRANSACTION
// ---------------------------------------------------------------------------

async function submitClaim(req, res, next) {
    try {
        const purchasedPolicyId = Number.parseInt(req.body.purchasedPolicyId, 10);
        if (!Number.isInteger(purchasedPolicyId) || purchasedPolicyId <= 0) {
            const err = new Error('A policy must be selected.');
            err.status = 400;
            throw err;
        }

        // Same lapse check as newClaimForm — a policy submitted against right as it lapses
        // (term ended, or an instalment went unpaid moments ago) must be rejected here too.
        await syncLapsedPurchasedPolicies(req.session.user.id);

        // Ownership + eligibility, enforced in the query (WHERE user_id = ?), not by
        // fetching an unscoped row and checking a field afterwards.
        const [ownedRows] = await pool.query(
            `SELECT pp.id, s.name AS status_name
             FROM purchased_policy pp
             JOIN status s ON s.id = pp.status_id
             WHERE pp.id = ? AND pp.user_id = ?`,
            [purchasedPolicyId, req.session.user.id]
        );
        if (ownedRows.length === 0 || ownedRows[0].status_name !== 'active') {
            const err = new Error('That policy is not available to claim against.');
            err.status = 400;
            throw err;
        }

        const incidentDate = (req.body.incidentDate || '').trim();
        const description = (req.body.description || '').trim();
        if (!incidentDate || !description) {
            const err = new Error('Incident date and description are required.');
            err.status = 400;
            throw err;
        }
        // A native <input type="date"> always submits YYYY-MM-DD; anything else means the
        // field was tampered with or the browser fell back to free text.
        if (!/^\d{4}-\d{2}-\d{2}$/.test(incidentDate) || Number.isNaN(Date.parse(incidentDate))) {
            const err = new Error('Enter a valid incident date.');
            err.status = 400;
            throw err;
        }
        if (new Date(incidentDate) > new Date()) {
            const err = new Error('Incident date cannot be in the future.');
            err.status = 400;
            throw err;
        }

        const incidentLocation = (req.body.incidentLocation || '').trim() || null;

        let estimatedAmount = null;
        if (req.body.estimatedAmount && req.body.estimatedAmount.trim() !== '') {
            estimatedAmount = Number.parseFloat(req.body.estimatedAmount);
            if (!Number.isFinite(estimatedAmount) || estimatedAmount < 0) {
                const err = new Error('Enter a valid estimated claim amount.');
                err.status = 400;
                throw err;
            }
        }

        // Files arrive as buffers (middleware/upload.js's memoryStorage) — nothing is
        // written to disk yet. detectFileType() is the AUTHORITATIVE check: multer's
        // fileFilter only saw the client's mimetype claim, which is spoofable exactly
        // like the extension is.
        const files = req.files || [];
        const validatedFiles = files.map((file) => {
            const ext = detectFileType(file.buffer);
            if (!ext) {
                const err = new Error('One of the uploaded files is not a valid jpg, png, or pdf.');
                err.status = 400;
                throw err;
            }
            return { buffer: file.buffer, ext, originalName: file.originalname };
        });

        const submittedStatusId = await getStatusId('claim', 'submitted');

        // =====================================================================
        // THE TRANSACTION.
        //
        // Submitting a claim is not one write: it is the claim row, one claim_document
        // row per uploaded file, and a notification — all describing the same event.
        // Without a transaction, a crash between them leaves states no later request can
        // tell apart from a correct one:
        //   - claim without its documents -> a claim that looks filed with no evidence,
        //     indistinguishable from a customer who genuinely uploaded nothing.
        //   - claim + documents without a notification -> the customer never finds out
        //     their submission went through at all.
        // Files themselves can't be part of the MySQL transaction (the filesystem has no
        // concept of COMMIT/ROLLBACK), so they are written AFTER the claim row exists
        // (its id names the folder) but BEFORE commit — a write failure here still lands
        // in the catch below and rolls the DB back. On any failure, the catch also removes
        // whatever was written to disk, since rollback undoes the rows but not the files.
        // See docs/TRANSACTIONS.md.
        // =====================================================================
        const connection = await pool.getConnection();
        let claimId;
        try {
            await connection.beginTransaction();

            const [claimResult] = await connection.query(
                `INSERT INTO claim
                   (purchased_policy_id, incident_location, estimated_amount, description,
                    incident_date, status_id)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [purchasedPolicyId, incidentLocation, estimatedAmount, description, incidentDate, submittedStatusId]
            );
            claimId = claimResult.insertId;

            // The claim number, which embeds the id the INSERT just generated and so
            // cannot be written by that INSERT. Being in the same transaction is what
            // makes the two-step safe: either the row commits WITH its number, or neither
            // exists — same pattern purchaseController.js uses for a policy's reference.
            const reference = formatClaimReference(new Date().getFullYear(), claimId);
            await connection.query('UPDATE claim SET reference = ? WHERE id = ?', [reference, claimId]);

            for (const file of validatedFiles) {
                // The random name is what's used on disk and in file_path — never the
                // client's own filename, which would be a path-traversal hole. The
                // client's name is kept in file_name, for display only.
                const diskName = `${crypto.randomUUID()}.${file.ext}`;
                const filePath = `/uploads/claims/${claimId}/${diskName}`;
                const mimeType = { jpg: 'image/jpeg', png: 'image/png', pdf: 'application/pdf' }[file.ext];
                await connection.query(
                    `INSERT INTO claim_document (claim_id, file_path, file_name, mime_type)
                     VALUES (?, ?, ?, ?)`,
                    [claimId, filePath, file.originalName, mimeType]
                );
                file.diskPath = path.join(claimUploadDir(claimId), diskName);
            }

            await connection.query(
                `INSERT INTO notification (user_id, template_key, params)
                 VALUES (?, 'claim.submitted', JSON_OBJECT('purchasedPolicyId', ?))`,
                [req.session.user.id, purchasedPolicyId]
            );

            if (validatedFiles.length > 0) {
                await fs.mkdir(claimUploadDir(claimId), { recursive: true });
                await Promise.all(
                    validatedFiles.map((file) => fs.writeFile(file.diskPath, file.buffer))
                );
            }

            await connection.commit();

            // POST -> redirect -> GET, so a refresh cannot resubmit the claim.
            res.redirect(`/claims/${claimId}`);
        } catch (err) {
            await connection.rollback();
            // Rollback undoes the rows; it does nothing to the filesystem. Remove
            // whatever was written before the failure by hand.
            if (claimId) {
                await fs.rm(claimUploadDir(claimId), { recursive: true, force: true });
            }
            throw err;
        } finally {
            connection.release();
        }
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// GET /claims — the user's own claim history
// ---------------------------------------------------------------------------

async function listClaims(req, res, next) {
    const { localize, t, locale } = res.locals;

    try {
        const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';

        const conditions = ['pp.user_id = ?'];
        const params = [req.session.user.id];

        // Matches what the list actually SHOWS: the claim number and the policy title.
        // All three locale columns, not just the active one — same reasoning
        // utils/purchasedPolicy.js's fetchPurchasedPolicies gives for its own search.
        if (search) {
            conditions.push(`(
                c.reference LIKE ?
                OR p.title_am LIKE ? OR p.title_en LIKE ? OR p.title_ru LIKE ?
            )`);
            const like = `%${search}%`;
            params.push(like, like, like, like);
        }

        const [rows] = await pool.query(
            `SELECT c.id, c.reference, c.incident_date, c.claim_date, c.estimated_amount,
                    s.name AS status_name, p.title_am, p.title_en, p.title_ru
             FROM claim c
             JOIN status s ON s.id = c.status_id
             JOIN purchased_policy pp ON pp.id = c.purchased_policy_id
             JOIN policy p ON p.id = pp.policy_id
             WHERE ${conditions.join(' AND ')}
             ORDER BY c.claim_date DESC, c.id DESC`,
            params
        );

        renderPage(res, next, 'claims-list', {
            title: t('claims.title'),
            activeNav: null,
            search,
            totalCount: rows.length,
            claims: rows.map((row) => ({
                id: row.id,
                reference: row.reference,
                policyName: localize(row, 'title'),
                incidentDateLabel: formatDate(row.incident_date, locale),
                submittedDateLabel: formatDate(row.claim_date, locale),
                estimatedAmountLabel: row.estimated_amount != null ? formatCoverage(row.estimated_amount, locale, t) : null,
                statusName: row.status_name,
                statusLabel: t(`status.${row.status_name}`),
            })),
        });
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// GET /claims/:id
// ---------------------------------------------------------------------------

async function claimDetail(req, res, next) {
    const { localize, t, locale } = res.locals;

    try {
        const id = Number.parseInt(req.params.id, 10);
        if (!Number.isInteger(id) || id <= 0) {
            return next();
        }

        const isAdmin = req.session.user.role === 'admin';

        // Ownership enforced IN THE QUERY: a non-owner, non-admin session simply gets no
        // rows back, same as a nonexistent id — never a 403 that would confirm the claim
        // exists.
        const [rows] = await pool.query(
            `SELECT c.id, c.reference AS claim_reference, c.description, c.incident_date,
                    c.incident_location, c.estimated_amount,
                    c.claim_date, c.note, s.name AS status_name,
                    pp.id AS purchased_policy_id, pp.reference, pp.end_date, pp.user_id,
                    ps.name AS pp_status_name,
                    p.policy_type_id, p.title_am, p.title_en, p.title_ru, p.max_coverage_amount,
                    pt.name_am AS type_name_am, pt.name_en AS type_name_en, pt.name_ru AS type_name_ru,
                    co.id AS company_id, co.name_am AS company_name_am, co.name_en AS company_name_en,
                    co.name_ru AS company_name_ru, co.rating, co.logo_url
             FROM claim c
             JOIN status s ON s.id = c.status_id
             JOIN purchased_policy pp ON pp.id = c.purchased_policy_id
             JOIN status ps ON ps.id = pp.status_id
             JOIN policy p ON p.id = pp.policy_id
             JOIN policy_type pt ON pt.id = p.policy_type_id
             JOIN insurance_company co ON co.id = p.company_id
             WHERE c.id = ? AND (pp.user_id = ? OR ? = 'admin')`,
            [id, req.session.user.id, req.session.user.role]
        );

        if (rows.length === 0) {
            return next();
        }
        const row = rows[0];

        const [documents] = await pool.query(
            `SELECT id, file_name, mime_type, uploaded_at FROM claim_document WHERE claim_id = ? ORDER BY uploaded_at`,
            [id]
        );

        renderPage(res, next, 'claim-detail', {
            title: 'Claim Details',
            activeNav: null,
            isAdmin,
            claimStatusOptions: CLAIM_STATUS_NAMES.map((name) => ({ name, label: t(`status.${name}`) })),
            claim: {
                id: row.id,
                // NULL for a handful of claims filed before the reference generator was
                // wired up (Task 9.4) — the view falls back to #<id> for those.
                reference: row.claim_reference,
                description: row.description,
                incidentDateLabel: formatDate(row.incident_date, locale),
                submittedDateLabel: formatDate(row.claim_date, locale),
                incidentLocation: row.incident_location,
                estimatedAmountLabel: row.estimated_amount != null ? formatCoverage(row.estimated_amount, locale, t) : null,
                statusName: row.status_name,
                statusLabel: t(`status.${row.status_name}`),
                note: row.note,
                documents: documents.map((doc) => ({
                    id: doc.id,
                    fileName: doc.file_name,
                    // The full name is kept above for the download link's filename and the
                    // row's title="" tooltip; base/ext render as two elements (see
                    // .file-name-base/.file-name-ext in base.css) so CSS ellipsis can
                    // shorten the base to fit while the extension always stays visible.
                    fileNameParts: splitFilenameExt(doc.file_name),
                    summary: `${doc.mime_type || ''} · ${formatDate(doc.uploaded_at, locale)}`,
                })),
                relatedPolicy: toRelatedPolicy(row, { localize, t, locale }),
            },
        });
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// GET /claims/:claimId/documents/:docId
// ---------------------------------------------------------------------------

async function downloadDocument(req, res, next) {
    try {
        const claimId = Number.parseInt(req.params.claimId, 10);
        const docId = Number.parseInt(req.params.docId, 10);
        if (!Number.isInteger(claimId) || !Number.isInteger(docId)) {
            return next();
        }

        // This route is the sole way to reach an uploaded file — the ownership-or-admin
        // check happens here, in the query, before anything is read from disk.
        const [rows] = await pool.query(
            `SELECT cd.file_path, cd.file_name
             FROM claim_document cd
             JOIN claim c ON c.id = cd.claim_id
             JOIN purchased_policy pp ON pp.id = c.purchased_policy_id
             WHERE cd.id = ? AND cd.claim_id = ? AND (pp.user_id = ? OR ? = 'admin')`,
            [docId, claimId, req.session.user.id, req.session.user.role]
        );

        if (rows.length === 0) {
            return next();
        }

        const storageDir = path.join(__dirname, '..', 'storage');
        const fullPath = path.join(storageDir, rows[0].file_path);

        // res.download() sets Content-Disposition: attachment for us, so the file
        // downloads rather than renders inline in the browser.
        res.download(fullPath, rows[0].file_name, (err) => {
            if (err) next(err);
        });
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// GET /admin/claims
// ---------------------------------------------------------------------------

async function adminClaimsList(req, res, next) {
    const { localize, t, locale } = res.locals;

    try {
        const statusFilter = CLAIM_STATUS_NAMES.includes(req.query.status) ? req.query.status : null;

        const [rows] = await pool.query(
            `SELECT c.id, c.reference, c.incident_date, c.claim_date, s.name AS status_name,
                    p.title_am, p.title_en, p.title_ru,
                    u.first_name, u.last_name
             FROM claim c
             JOIN status s ON s.id = c.status_id
             JOIN purchased_policy pp ON pp.id = c.purchased_policy_id
             JOIN policy p ON p.id = pp.policy_id
             JOIN \`user\` u ON u.id = pp.user_id
             ${statusFilter ? 'WHERE s.name = ?' : ''}
             ORDER BY c.claim_date DESC`,
            statusFilter ? [statusFilter] : []
        );

        renderPage(res, next, 'admin-claims', {
            title: 'Admin — Claims',
            activeNav: 'Admin',
            statusFilter,
            statusOptions: CLAIM_STATUS_NAMES.map((name) => ({ name, label: t(`status.${name}`) })),
            claims: rows.map((row) => ({
                id: row.id,
                // NULL for claims filed before the reference generator was wired up
                // (Task 9.4) — the view falls back to #<id> for those.
                reference: row.reference,
                policyName: localize(row, 'title'),
                customerName: `${row.first_name} ${row.last_name}`,
                incidentDateLabel: formatDate(row.incident_date, locale),
                submittedDateLabel: formatDate(row.claim_date, locale),
                statusName: row.status_name,
                statusLabel: t(`status.${row.status_name}`),
            })),
        });
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// POST /admin/claims/:id/status — THE TRANSACTION
// ---------------------------------------------------------------------------

async function updateClaimStatus(req, res, next) {
    try {
        const id = Number.parseInt(req.params.id, 10);
        if (!Number.isInteger(id) || id <= 0) {
            return next();
        }

        const status = req.body.status;
        if (!CLAIM_STATUS_NAMES.includes(status)) {
            const err = new Error('Unknown claim status.');
            err.status = 400;
            throw err;
        }
        const note = (req.body.note || '').trim() || null;

        const [rows] = await pool.query(
            `SELECT c.purchased_policy_id, pp.user_id
             FROM claim c
             JOIN purchased_policy pp ON pp.id = c.purchased_policy_id
             WHERE c.id = ?`,
            [id]
        );
        if (rows.length === 0) {
            return next();
        }
        const { purchased_policy_id: purchasedPolicyId, user_id: ownerId } = rows[0];

        const statusId = await getStatusId('claim', status);

        // Two writes describing one event — the claim's new state, and telling its owner
        // about it — same reasoning as every other transaction in this project: without
        // one, a crash between them leaves a claim whose status changed with nobody told.
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();

            await connection.query(
                'UPDATE claim SET status_id = ?, note = ? WHERE id = ?',
                [statusId, note, id]
            );

            await connection.query(
                `INSERT INTO notification (user_id, template_key, params)
                 VALUES (?, 'admin.claim_status_changed', JSON_OBJECT('purchasedPolicyId', ?, 'status', ?))`,
                [ownerId, purchasedPolicyId, status]
            );

            await connection.commit();
            res.redirect(`/claims/${id}`);
        } catch (err) {
            await connection.rollback();
            throw err;
        } finally {
            connection.release();
        }
    } catch (err) {
        next(err);
    }
}

module.exports = {
    selectClaimPolicy,
    newClaimForm,
    submitClaim,
    listClaims,
    claimDetail,
    downloadDocument,
    adminClaimsList,
    updateClaimStatus,
};
