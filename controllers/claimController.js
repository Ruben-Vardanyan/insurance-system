const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');

const pool = require('../config/db');
const renderPage = require('../utils/renderPage');
const { policyTypeIcon, fileTypeIcon, fileTypeLabel } = require('../utils/icons');
const { formatCoverage, formatDate, splitFilenameExt, formatFileSize } = require('../utils/format');
const { toIsoDate } = require('../utils/purchaseDates');
const { toCompanyTile } = require('./companyController');
const { getStatusId } = require('../utils/statusIds');
const { detectFileType } = require('../utils/fileSignature');
const { formatClaimReference } = require('../utils/references');
const { isNotificationEnabled } = require('../utils/notifications');
const { MAX_CLAIM_DOCUMENTS, MAX_ESTIMATED_AMOUNT } = require('../utils/claimLimits');
const { COLUMN_MAX, TEXT_MAX_CHARS } = require('../utils/columnLimits');
const {
    fetchPurchasedPolicies,
    fetchPurchasedPolicy,
    toPurchasedPolicyView,
    syncLapsedPurchasedPolicies,
} = require('../utils/purchasedPolicy');

// storage/ root, same one downloadDocument resolves file_path against — needed here too
// so updateClaim can remove a document's file from disk after its row is gone.
const STORAGE_ROOT = path.join(__dirname, '..', 'storage');

// claim_document doesn't store its own size (docs/db/insurance_db.sql wasn't changed for
// this — the value is already sitting right there in the file, so reading it at render
// time avoids a schema change). Missing file returns null rather than throwing, so a page
// still renders even if a document's file was somehow removed out from under its row.
async function documentFileSize(filePath) {
    try {
        const stats = await fs.stat(path.join(STORAGE_ROOT, filePath));
        return stats.size;
    } catch {
        return null;
    }
}

// The "type · size · uploaded date" summary row for a claim's documents — shared by
// claimDetail, editClaimForm, and re-rendering the edit form after a validation error, so
// the three don't drift into three slightly different versions of the same list.
async function buildDocumentViews(claimId, { t, locale }) {
    const [documents] = await pool.query(
        `SELECT id, file_name, file_path, mime_type, uploaded_at FROM claim_document WHERE claim_id = ? ORDER BY uploaded_at`,
        [claimId]
    );
    return Promise.all(
        documents.map(async (doc) => {
            const size = await documentFileSize(doc.file_path);
            const summaryParts = [fileTypeLabel(doc.mime_type, t)];
            if (size != null) summaryParts.push(formatFileSize(size));
            summaryParts.push(formatDate(doc.uploaded_at, locale));
            // doc.mime_type was set at upload time from utils/fileSignature.js's
            // detectFileType() reading the file's actual bytes, never the client's claimed
            // extension (see submitClaim/updateClaim) — so this is never fooled by, say, a
            // PDF renamed to "photo.png". previewDocument (below) re-checks the same column
            // itself before serving anything, so this flag is a display decision only, not
            // the security boundary.
            const isImage = Boolean(doc.mime_type && doc.mime_type.startsWith('image/'));
            return {
                id: doc.id,
                fileName: doc.file_name,
                fileNameParts: splitFilenameExt(doc.file_name),
                icon: fileTypeIcon(doc.mime_type),
                summary: summaryParts.join(' · '),
                isImage,
                previewUrl: isImage ? `/claims/${claimId}/documents/${doc.id}/preview` : null,
            };
        })
    );
}

// A claim can be edited or deleted only while it hasn't been looked at yet (decision D41,
// docs/BUILD_PLAN.md): 'draft' or 'submitted'. Locked the moment an admin moves it to
// reviewing/approved/rejected, because a later edit would invalidate the record the
// decision was judged on.
const EDITABLE_CLAIM_STATUSES = ['draft', 'submitted'];

// estimated_amount is DECIMAL(12,2) — mysql2 returns it as a string like "350000.00"
// (utils/format.js's own comment), never a JS number. The edit form's amount field is a
// plain digits-only text input (validateClaimFields' /^\d+$/), so pre-filling it with that
// raw string would put a decimal point in a field the customer never typed one into — and
// re-saving without touching it would then fail claimEstimatedAmountInvalid on a claim that
// hasn't actually changed. Rounds rather than truncates so ".50" doesn't silently lose half
// a dram — this only ever runs on values this app itself wrote, always whole AMD to begin
// with, so the .00 is a formatting artifact of the column type, not real precision.
function toAmountInputValue(decimalString) {
    if (decimalString == null) return '';
    return String(Math.round(Number(decimalString)));
}

// storage/uploads/claims/<claim_id>/ — outside public/, matches docs/BUILD_PLAN.md Task 9
// and the existing seed_data.sql paths. Never the client's filename or extension: both are
// generated server-side (see submitClaim).
const CLAIMS_UPLOAD_ROOT = path.join(__dirname, '..', 'storage', 'uploads', 'claims');

const CLAIM_STATUS_NAMES = ['submitted', 'reviewing', 'approved', 'rejected'];

// Keyed by the extension utils/fileSignature.js's detectFileType() returns — the DETECTED
// type, never the client's claimed one — so this is what actually gets written as
// claim_document.mime_type.
const DOCUMENT_MIME_TYPES = {
    jpg: 'image/jpeg',
    png: 'image/png',
    gif: 'image/gif',
    webp: 'image/webp',
    bmp: 'image/bmp',
    pdf: 'application/pdf',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    ogg: 'audio/ogg', // detectFileType can't tell Ogg audio from Ogg video by signature alone
    mp4: 'video/mp4',
    webm: 'video/webm',
    txt: 'text/plain',
};

// Spellings a real extension can arrive in that don't match one of DOCUMENT_MIME_TYPES'
// own keys — used only for the empty-file fallback below, so an empty "photo.jpeg" or
// "clip.mov" isn't rejected on a technicality neither detectFileType() nor a real upload
// ever cared about (jpg/jpeg and mp4/mov are already the same detected type either way).
const EXTENSION_ALIASES = { jpeg: 'jpg', mov: 'mp4' };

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
            mode: 'create',
            policy: toPurchasedPolicyView(row, { localize, t, locale }),
            documentChecklist: documentChecklistItems(t),
            maxDocuments: MAX_CLAIM_DOCUMENTS,
            maxEstimatedAmount: MAX_ESTIMATED_AMOUNT,
            maxIncidentDate: toIsoDate(new Date()),
        });
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// Shared by submitClaim and updateClaim
// ---------------------------------------------------------------------------

// incidentDate/description/incidentLocation/estimatedAmount — the fields both the new-claim
// form and the edit form post. Collects every field's error into one map (like every other
// form's `errors` local, e.g. authController.js's fieldErrors) instead of throwing on the
// first thing wrong, so a customer sees every problem at once, not one at a time.
//
// requireComplete=false is the draft path (D38): incidentDate/description may be left
// blank entirely (chk_claim_complete permits that for status 'draft'), but anything that
// IS filled in still has to be well-formed — a draft is allowed to be incomplete, never
// allowed to hold garbage.
function validateClaimFields(body, { requireComplete = true, t }) {
    const errors = {};
    const incidentDate = (body.incidentDate || '').trim();
    const description = (body.description || '').trim();

    if (requireComplete && !incidentDate) {
        errors.incidentDate = t('validation.claimIncidentDateRequired');
    }
    if (requireComplete && !description) {
        errors.description = t('validation.claimDescriptionRequired');
    } else if (description.length > TEXT_MAX_CHARS) {
        errors.description = t('validation.tooLong', { max: TEXT_MAX_CHARS });
    }

    if (incidentDate && !errors.incidentDate) {
        // A native <input type="date"> always submits YYYY-MM-DD; anything else means the
        // field was tampered with or the browser fell back to free text.
        if (!/^\d{4}-\d{2}-\d{2}$/.test(incidentDate) || Number.isNaN(Date.parse(incidentDate))) {
            errors.incidentDate = t('validation.claimIncidentDateInvalid');
        } else if (incidentDate > toIsoDate(new Date())) {
            // Compared as 'YYYY-MM-DD' strings against TODAY'S LOCAL date, which sort the
            // same way the dates do. Not new Date(incidentDate) > new Date(): that parses the
            // string as UTC midnight, 04:00 in Armenia, so from 00:00 to 04:00 today's own
            // date read as the future. Same "today" as chk_claim_incident_date's
            // DATE(claim_date), which the DB server also takes in local time.
            errors.incidentDate = t('validation.claimIncidentDateFuture');
        }
    }

    const incidentLocation = (body.incidentLocation || '').trim();
    if (requireComplete && !incidentLocation) {
        errors.incidentLocation = t('validation.claimIncidentLocationRequired');
    } else if (incidentLocation.length > COLUMN_MAX.incidentLocation) {
        errors.incidentLocation = t('validation.tooLong', { max: COLUMN_MAX.incidentLocation });
    }

    // A plain text field on the client (views/submit-claim.ejs), not <input type="number">
    // — a number input's own "e"/"+"/"-" exponent syntax has no meaning for a claim amount
    // and public/js/pages/submit-claim.js already strips anything but digits as the
    // customer types. Digits-only here is the server-side mirror of that same rule, checked
    // independently rather than trusted from the client.
    let estimatedAmount = null;
    const estimatedAmountRaw = (body.estimatedAmount || '').trim();
    if (estimatedAmountRaw !== '') {
        if (!/^\d+$/.test(estimatedAmountRaw)) {
            errors.estimatedAmount = t('validation.claimEstimatedAmountInvalid');
        } else {
            estimatedAmount = Number.parseInt(estimatedAmountRaw, 10);
            // "0" is digits too, but a claim for nothing isn't an estimate — leaving the
            // field blank is how a customer says "not sure". The DB refuses it as well
            // (chk_claim_estimated_amount), so this keeps it a field error, not a 500.
            if (estimatedAmount < 1) {
                errors.estimatedAmount = t('validation.claimEstimatedAmountInvalid');
            } else if (estimatedAmount > MAX_ESTIMATED_AMOUNT) {
                errors.estimatedAmount = t('validation.claimEstimatedAmountTooLarge');
            }
        }
    }

    if (Object.keys(errors).length > 0) {
        const err = new Error('Claim field validation failed.');
        err.status = 400;
        err.fieldErrors = errors;
        throw err;
    }

    return {
        incidentDate: incidentDate || null,
        description: description || null,
        incidentLocation: incidentLocation || null,
        estimatedAmount,
    };
}

// Files arrive as buffers (middleware/upload.js's memoryStorage) — nothing is written to
// disk yet. detectFileType() is the AUTHORITATIVE check: multer's fileFilter only saw the
// client's mimetype claim, which is spoofable exactly like the extension is.
//
// There's no single form field a file error belongs to (the dropzone is one input backing
// a variable-length file list), so this throws a translated, form-wide message rather than
// a fieldErrors entry — same "err.message read by the catch block" shape validateClaimFields
// used before this file, just for the one kind of problem that isn't field-shaped.
function validateClaimFiles(files, t) {
    return files.map((file) => {
        // An empty file has no bytes to sniff at all — there's no content signature to be
        // "authoritative" about, for anyone, ever. Rather than reject it outright (Windows'
        // own "New > Word Document" leaves a genuinely empty .docx placeholder on disk
        // until Word actually saves into it, and it's the owner's call that a customer
        // should still be able to attach one), fall back to the extension the client sent
        // — checked against the same allow-list every OTHER file's DETECTED type has to be
        // in, so this still can't be used to sneak an arbitrary extension through, only an
        // empty file claiming to be one of the types this app already accepts.
        if (file.buffer.length === 0) {
            const dot = file.originalname.lastIndexOf('.');
            const rawExt = dot > 0 ? file.originalname.slice(dot + 1).toLowerCase() : '';
            const ext = EXTENSION_ALIASES[rawExt] || rawExt;
            if (!DOCUMENT_MIME_TYPES[ext]) {
                const err = new Error(t('validation.claimFileEmptyUnknownType', { name: file.originalname }));
                err.status = 400;
                throw err;
            }
            return { buffer: file.buffer, ext, originalName: fitFileName(file.originalname) };
        }

        const ext = detectFileType(file.buffer);
        if (!ext) {
            const err = new Error(t('validation.claimFileInvalid', { name: file.originalname }));
            err.status = 400;
            throw err;
        }
        return { buffer: file.buffer, ext, originalName: fitFileName(file.originalname) };
    });
}

// claim_document.file_name is for display only (the file on disk is named by a UUID), so a
// client filename longer than the column is shortened rather than refused — the customer
// can't easily rename a file from inside the upload dialog, and refusing would lose the
// whole submission over a label. The base name loses its end; the extension is kept so the
// shortened name still says what kind of file it is.
function fitFileName(name) {
    const max = COLUMN_MAX.documentFileName;
    // Array.from counts code points, which is what VARCHAR counts — .length would count
    // an emoji twice and cut it in half
    if (Array.from(name).length <= max) return name;
    const { base, ext } = splitFilenameExt(name);
    const extChars = Array.from(ext);
    if (extChars.length >= max) return Array.from(name).slice(0, max).join('');
    return Array.from(base).slice(0, max - extChars.length - 1).join('') + '…' + ext;
}

// A draft is allowed to be incomplete but not empty (see the comment where this is called,
// in submitClaim and updateClaim) — "at least one of: incident date, description, incident
// location, estimated amount, or a file that will still be attached after this save."
// keptExistingFileCount is 0 in create mode (there's nothing to keep yet); updateClaim
// passes the count of already-uploaded documents that AREN'T being removed in this same
// save, so re-saving a draft that already has evidence attached is never blocked on this.
function isClaimBlank({ incidentDate, description, incidentLocation, estimatedAmount, newFileCount, keptExistingFileCount = 0 }) {
    return !incidentDate
        && !description
        && !incidentLocation
        && estimatedAmount == null
        && newFileCount === 0
        && keptExistingFileCount === 0;
}

// The document checklist is static and shown on both the new and edit forms.
function documentChecklistItems(t) {
    return [
        t('claims.new.checklist.policeReport'),
        t('claims.new.checklist.photos'),
        t('claims.new.checklist.invoice'),
        t('claims.new.checklist.idCopy'),
        t('claims.new.checklist.witness'),
    ];
}

// Re-renders views/submit-claim.ejs with the customer's own input intact plus a friendly,
// translated error — the same "formData + errors" recovery every other form in the app
// gives (see authController.js's register/login) — instead of falling through to the
// generic error page. Used by submitClaim and updateClaim's catch blocks.
//
// mode 'create' rebuilds the policy view submitClaim itself never fetched (newClaimForm did,
// on the earlier GET); mode 'edit' rebuilds everything editClaimForm's GET assembles, keyed
// off claimId instead of policyId. Either way, if the underlying policy/claim can no longer
// be shown at all (tampered id, lapsed policy, claim locked since the form loaded), this
// sends the customer back to a page that IS still valid rather than rendering a broken one.
async function renderClaimFormError(req, res, next, { mode, purchasedPolicyId, claimId, error, errors }) {
    const { localize, t, locale } = res.locals;
    const documentChecklist = documentChecklistItems(t);

    if (mode === 'create') {
        const policyRow = await fetchPurchasedPolicy(purchasedPolicyId, req.session.user.id);
        if (!policyRow || policyRow.status_name !== 'active') {
            return res.redirect('/claims/new');
        }

        res.status(400);
        return renderPage(res, next, 'submit-claim', {
            title: t('claims.new.formTitle'),
            activeNav: null,
            mode: 'create',
            policy: toPurchasedPolicyView(policyRow, { localize, t, locale }),
            documentChecklist,
            maxDocuments: MAX_CLAIM_DOCUMENTS,
            maxEstimatedAmount: MAX_ESTIMATED_AMOUNT,
            maxIncidentDate: toIsoDate(new Date()),
            error,
            errors,
            formData: req.body,
        });
    }

    const [claimRows] = await pool.query(
        `SELECT c.id, c.purchased_policy_id, c.is_deleted, s.name AS status_name
         FROM claim c
         JOIN status s ON s.id = c.status_id
         JOIN purchased_policy pp ON pp.id = c.purchased_policy_id
         WHERE c.id = ? AND pp.user_id = ?`,
        [claimId, req.session.user.id]
    );
    if (claimRows.length === 0) {
        return next();
    }
    const claimRow = claimRows[0];
    if (claimRow.is_deleted || !EDITABLE_CLAIM_STATUSES.includes(claimRow.status_name)) {
        return res.redirect(`/claims/${claimId}`);
    }

    const policyRow = await fetchPurchasedPolicy(claimRow.purchased_policy_id, req.session.user.id);
    if (!policyRow) {
        return next();
    }
    const documentViews = await buildDocumentViews(claimId, { t, locale });

    // Always 400: the guard just above already redirected away for any status outside
    // EDITABLE_CLAIM_STATUSES, so by construction this only ever renders for a claim
    // that's still draft or submitted — never the 409 "locked" case (see updateClaim's
    // own catch, which handles that one directly instead of through this function).
    res.status(400);
    return renderPage(res, next, 'submit-claim', {
        title: t('claims.new.editTitle'),
        activeNav: null,
        mode: 'edit',
        policy: toPurchasedPolicyView(policyRow, { localize, t, locale }),
        documentChecklist,
        maxDocuments: MAX_CLAIM_DOCUMENTS,
        maxEstimatedAmount: MAX_ESTIMATED_AMOUNT,
        maxIncidentDate: toIsoDate(new Date()),
        claim: {
            id: claimRow.id,
            statusName: claimRow.status_name,
            canManage: true,
            documents: documentViews,
        },
        error,
        errors,
        formData: req.body,
    });
}

// Called from routes/claims.js's multer wrapper when multer itself rejects the upload
// (too many files, or one over the size limit) — BEFORE submitClaim/updateClaim ever run,
// since multer's own error short-circuits the route entirely. Without this, that error fell
// through to the generic error page instead of the same form + friendly message every other
// claim-form problem gets; text fields are already in req.body by this point because they
// appear earlier than the file input in the form's own field order, so multer has parsed
// them before it reaches (and rejects on) the file that trips the limit.
function handleClaimUploadError(req, res, next, mode, multerErr) {
    const { t } = res.locals;
    const error = multerErr.code === 'LIMIT_FILE_SIZE'
        ? t('validation.claimFileTooLarge')
        : t('validation.claimMaxDocuments');

    const claimId = Number.parseInt(req.params.id, 10);
    const purchasedPolicyId = Number.parseInt(req.body.purchasedPolicyId, 10);
    renderClaimFormError(req, res, next, { mode, purchasedPolicyId, claimId, error, errors: {} })
        .catch(next);
}

// ---------------------------------------------------------------------------
// POST /claims — THE TRANSACTION
// ---------------------------------------------------------------------------

async function submitClaim(req, res, next) {
    const { t } = res.locals;
    try {
        const purchasedPolicyId = Number.parseInt(req.body.purchasedPolicyId, 10);
        if (!Number.isInteger(purchasedPolicyId) || purchasedPolicyId <= 0) {
            return res.redirect('/claims/new');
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
            // A tampered hidden field or a policy that lapsed between the GET and this POST
            // — not a form mistake a customer can fix inline, so send them back to pick
            // again rather than render a form for a policy that's no longer valid.
            return res.redirect('/claims/new');
        }

        // Anything other than the literal 'draft' button is treated as a real submission —
        // a missing/tampered intent must never silently downgrade a submit into a draft.
        const isDraft = req.body.intent === 'draft';

        let incidentDate, description, incidentLocation, estimatedAmount, validatedFiles;
        try {
            ({ incidentDate, description, incidentLocation, estimatedAmount } = validateClaimFields(req.body, { requireComplete: !isDraft, t }));
            validatedFiles = validateClaimFiles(req.files || [], t);
        } catch (validationErr) {
            if (validationErr.status !== 400) throw validationErr;
            return renderClaimFormError(req, res, next, {
                mode: 'create',
                purchasedPolicyId,
                errors: validationErr.fieldErrors || {},
                error: validationErr.fieldErrors ? null : validationErr.message,
            });
        }

        // A draft may be incomplete (D38), but not EMPTY — chk_claim_complete only enforces
        // description+incidentDate for a real submission, so nothing in the schema stops a
        // customer from saving a claim with literally nothing in it. That produces a row on
        // their own claims list with no date, no description, nothing to show for itself.
        // "half-filled" is the schema comment's own words for what a draft is for; this is
        // the application-level version of that rule. Real submissions never reach this
        // check: requireComplete already forces incidentDate/description above.
        if (isDraft && isClaimBlank({ incidentDate, description, incidentLocation, estimatedAmount, newFileCount: validatedFiles.length })) {
            return renderClaimFormError(req, res, next, {
                mode: 'create',
                purchasedPolicyId,
                error: t('validation.claimDraftEmpty'),
                errors: {},
            });
        }

        const targetStatusId = await getStatusId('claim', isDraft ? 'draft' : 'submitted');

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
                [purchasedPolicyId, incidentLocation, estimatedAmount, description, incidentDate, targetStatusId]
            );
            claimId = claimResult.insertId;

            // The claim number embeds the id the INSERT just generated, so it cannot be
            // written by that INSERT — same two-step pattern purchaseController.js uses for
            // a policy's reference, either both commit or neither does. A draft skips this
            // entirely (D37): it hasn't been submitted, so it doesn't get a customer-facing
            // number yet — assigning one now would burn a number out of the sequence if the
            // draft is ever abandoned.
            if (!isDraft) {
                const reference = formatClaimReference(new Date().getFullYear(), claimId);
                await connection.query('UPDATE claim SET reference = ? WHERE id = ?', [reference, claimId]);
            }

            for (const file of validatedFiles) {
                // The random name is what's used on disk and in file_path — never the
                // client's own filename, which would be a path-traversal hole. The
                // client's name is kept in file_name, for display only.
                const diskName = `${crypto.randomUUID()}.${file.ext}`;
                const filePath = `/uploads/claims/${claimId}/${diskName}`;
                const mimeType = DOCUMENT_MIME_TYPES[file.ext];
                await connection.query(
                    `INSERT INTO claim_document (claim_id, file_path, file_name, mime_type)
                     VALUES (?, ?, ?, ?)`,
                    [claimId, filePath, file.originalName, mimeType]
                );
                file.diskPath = path.join(claimUploadDir(claimId), diskName);
            }

            // A draft is the customer's own in-progress work — they already know it's
            // sitting there, there's nothing to notify them of yet.
            if (!isDraft) {
                await connection.query(
                    `INSERT INTO notification (user_id, template_key, params)
                     VALUES (?, 'claim.submitted', JSON_OBJECT('purchasedPolicyId', ?))`,
                    [req.session.user.id, purchasedPolicyId]
                );
            }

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

// The customer's own list shows a draft alongside the four workflow statuses admin's own
// CLAIM_STATUS_NAMES covers — a customer's list includes their own unfinished drafts, the
// admin queue never does (they were never submitted for anyone to review).
const CUSTOMER_CLAIM_STATUS_NAMES = ['draft', ...CLAIM_STATUS_NAMES];

async function listClaims(req, res, next) {
    const { localize, t, locale } = res.locals;

    try {
        const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
        const statusFilter = CUSTOMER_CLAIM_STATUS_NAMES.includes(req.query.status) ? req.query.status : null;

        // "Policy's Claims (N)" on purchased-policy.ejs links here with ?policy=<id> — narrows
        // the list to that one purchased policy. fetchPurchasedPolicy's WHERE already scopes
        // by user_id, so a policy id that isn't this customer's own simply resolves to null
        // and the filter is silently dropped, same as an unknown ?status= value above.
        const policyIdParam = Number.parseInt(req.query.policy, 10);
        const filteredPolicy = Number.isInteger(policyIdParam) && policyIdParam > 0
            ? await fetchPurchasedPolicy(policyIdParam, req.session.user.id)
            : null;

        // is_deleted = FALSE: a withdrawn claim is never removed (D39, the admin-facing
        // audit trail), but it hides from the owner's own list the moment they withdraw it.
        const conditions = ['pp.user_id = ?', 'c.is_deleted = FALSE'];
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

        if (statusFilter) {
            conditions.push('s.name = ?');
            params.push(statusFilter);
        }

        if (filteredPolicy) {
            conditions.push('pp.id = ?');
            params.push(filteredPolicy.id);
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
            activeNav: 'MyClaims',
            search,
            statusFilter,
            statusOptions: CUSTOMER_CLAIM_STATUS_NAMES.map((name) => ({ name, label: t(`status.${name}`) })),
            filteredPolicy: filteredPolicy
                ? { id: filteredPolicy.id, name: localize(filteredPolicy, 'title') }
                : null,
            totalCount: rows.length,
            claims: rows.map((row) => ({
                id: row.id,
                reference: row.reference,
                policyName: localize(row, 'title'),
                incidentDateLabel: row.incident_date ? formatDate(row.incident_date, locale) : null,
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
        // exists. A deleted claim 404s for EVERYONE, admin included — this used to carve
        // out an exception for admins (the audit-trail read was the whole point of a soft
        // delete over D39), but that's been dropped: deleted claims are no longer opened
        // by anyone, only listed (still flagged, never linked — see admin-claims.ejs).
        const [rows] = await pool.query(
            `SELECT c.id, c.reference AS claim_reference, c.description, c.incident_date,
                    c.incident_location, c.estimated_amount,
                    c.claim_date, c.note, s.name AS status_name,
                    pp.id AS purchased_policy_id, pp.reference, pp.end_date, pp.user_id,
                    ps.name AS pp_status_name,
                    p.policy_type_id, p.title_am, p.title_en, p.title_ru, p.max_coverage_amount,
                    pt.name_am AS type_name_am, pt.name_en AS type_name_en, pt.name_ru AS type_name_ru,
                    co.id AS company_id, co.name_am AS company_name_am, co.name_en AS company_name_en,
                    co.name_ru AS company_name_ru, co.rating, co.logo_url,
                    u.first_name AS submitter_first_name, u.last_name AS submitter_last_name,
                    u.email AS submitter_email, u.phone AS submitter_phone,
                    u.country AS submitter_country, u.city AS submitter_city,
                    u.address AS submitter_address, u.id_document_number AS submitter_id_document_number
             FROM claim c
             JOIN status s ON s.id = c.status_id
             JOIN purchased_policy pp ON pp.id = c.purchased_policy_id
             JOIN status ps ON ps.id = pp.status_id
             JOIN policy p ON p.id = pp.policy_id
             JOIN policy_type pt ON pt.id = p.policy_type_id
             JOIN insurance_company co ON co.id = p.company_id
             JOIN \`user\` u ON u.id = pp.user_id
             WHERE c.id = ? AND (pp.user_id = ? OR ? = 'admin') AND c.is_deleted = FALSE`,
            [id, req.session.user.id, req.session.user.role]
        );

        if (rows.length === 0) {
            return next();
        }
        const row = rows[0];
        const isOwner = row.user_id === req.session.user.id;
        // Edit/delete are customer actions on their own claim, not something an admin does
        // from this page (admin has its own review form below) — decision D41's window,
        // AND-ed with actually owning the row. No is_deleted check needed here any more:
        // the query above already guarantees a deleted claim never reaches this line.
        const canManage = isOwner && EDITABLE_CLAIM_STATUSES.includes(row.status_name);

        const documentViews = await buildDocumentViews(id, { t, locale });

        renderPage(res, next, 'claim-detail', {
            title: t('claims.detail.title'),
            activeNav: null,
            isAdmin,
            // One-shot: set only by updateClaim's own redirect when the D41 edit-window
            // guard lost a race with an admin's status change, so the customer's rejected
            // save gets explained on the page they land on instead of vanishing silently.
            // Not persisted anywhere — a manually-typed/bookmarked ?locked=1 just shows the
            // same generic sentence a moment early, nothing it reveals isn't already on
            // this same page.
            notice: req.query.locked === '1' ? t('validation.claimLocked') : null,
            claimStatusOptions: CLAIM_STATUS_NAMES.map((name) => ({ name, label: t(`status.${name}`) })),
            claim: {
                id: row.id,
                // NULL for a handful of claims filed before the reference generator was
                // wired up (Task 9.4) — the view falls back to #<id> for those.
                reference: row.claim_reference,
                description: row.description,
                incidentDateLabel: row.incident_date ? formatDate(row.incident_date, locale) : null,
                submittedDateLabel: formatDate(row.claim_date, locale),
                incidentLocation: row.incident_location,
                estimatedAmountLabel: row.estimated_amount != null ? formatCoverage(row.estimated_amount, locale, t) : null,
                statusName: row.status_name,
                statusLabel: t(`status.${row.status_name}`),
                note: row.note,
                canManage,
                documents: documentViews,
                relatedPolicy: toRelatedPolicy(row, { localize, t, locale }),
                // Who filed this — visible to the reviewer only. The owner already knows
                // their own name/email/phone (it's their claim); an admin reviewing it from
                // the queue had this in the list (adminClaimsList's own u.first_name/
                // last_name join) but lost it the moment they opened one claim to act on it.
                customer: isAdmin
                    ? {
                        name: `${row.submitter_first_name} ${row.submitter_last_name}`,
                        email: row.submitter_email,
                        phone: row.submitter_phone,
                        // Filing a claim requires an owned purchased_policy, and buying one
                        // always writes these at checkout (D27) — but a row can still predate
                        // that (or have been edited directly), so this is NOT assumed present:
                        // empty parts are dropped rather than left as a leading/stray comma,
                        // and the view falls back to '—' if nothing is left at all.
                        address: [row.submitter_address, row.submitter_city, row.submitter_country]
                            .filter(Boolean)
                            .join(', ') || null,
                        idDocumentNumber: row.submitter_id_document_number || null,
                    }
                    : null,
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
        // check happens here, in the query, before anything is read from disk. is_deleted
        // = FALSE so a withdrawn claim's evidence is as inert as the claim itself — same
        // invariant claimDetail's own query already enforces (a deleted claim 404s for
        // everyone, admin included).
        const [rows] = await pool.query(
            `SELECT cd.file_path, cd.file_name
             FROM claim_document cd
             JOIN claim c ON c.id = cd.claim_id
             JOIN purchased_policy pp ON pp.id = c.purchased_policy_id
             WHERE cd.id = ? AND cd.claim_id = ? AND (pp.user_id = ? OR ? = 'admin') AND c.is_deleted = FALSE`,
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
// GET /claims/:claimId/documents/:docId/preview
// ---------------------------------------------------------------------------

// A SEPARATE route from downloadDocument, not a query flag on it, so the two can never be
// confused: downloadDocument always forces a download regardless of type, this one only
// ever serves an image, inline, for the "Currently Uploaded" list and claim-detail's own
// document rows to show a real thumbnail instead of the generic type icon.
//
// mime_type is read from claim_document, never re-derived from the client's original
// filename or the on-disk path's extension — it was already set at upload time from
// utils/fileSignature.js's detectFileType() reading the file's actual bytes (see
// submitClaim/updateClaim), so a PDF renamed to "photo.png" was stored as
// mime_type='application/pdf' and simply cannot reach the startsWith('image/') branch
// below, no matter what its original filename claimed. Anything that isn't an
// already-verified image 404s here, same as a row that doesn't exist or isn't this
// customer's own — this route has exactly one job.
async function previewDocument(req, res, next) {
    try {
        const claimId = Number.parseInt(req.params.claimId, 10);
        const docId = Number.parseInt(req.params.docId, 10);
        if (!Number.isInteger(claimId) || !Number.isInteger(docId)) {
            return next();
        }

        // Same ownership-or-admin check as downloadDocument, in the query, before anything
        // is read from disk — including is_deleted = FALSE, so a bookmarked preview URL
        // can't keep showing a withdrawn claim's image after claim-detail and the edit
        // form have both stopped being reachable for it.
        const [rows] = await pool.query(
            `SELECT cd.file_path, cd.mime_type
             FROM claim_document cd
             JOIN claim c ON c.id = cd.claim_id
             JOIN purchased_policy pp ON pp.id = c.purchased_policy_id
             WHERE cd.id = ? AND cd.claim_id = ? AND (pp.user_id = ? OR ? = 'admin') AND c.is_deleted = FALSE`,
            [docId, claimId, req.session.user.id, req.session.user.role]
        );

        if (rows.length === 0 || !rows[0].mime_type || !rows[0].mime_type.startsWith('image/')) {
            return next();
        }

        const fullPath = path.join(STORAGE_ROOT, rows[0].file_path);
        res.type(rows[0].mime_type);
        res.sendFile(fullPath, (err) => {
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
        // 'deleted' isn't a real status — a deleted claim keeps whatever status it had
        // (submitted/reviewing/approved/rejected) at the moment it was withdrawn, per
        // D39. So it's filtered on c.is_deleted directly, not joined against `status`
        // like every other chip here.
        const rawFilter = req.query.status;
        const isDeletedFilter = rawFilter === 'deleted';
        const statusFilter = isDeletedFilter || CLAIM_STATUS_NAMES.includes(rawFilter) ? rawFilter : null;

        // status != 'draft' unconditionally, not just when no filter is picked: a draft is
        // the customer's own unfinished work, never submitted for review, so it's excluded
        // from the admin queue outright — CLAIM_STATUS_NAMES already can't select it as an
        // explicit filter either.
        //
        // Deleted claims now appear ONLY behind the dedicated "Deleted" chip — every other
        // view (the default "All" included) excludes them outright, rather than mixing
        // them in with a badge next to still-actionable ones. This supersedes D39's
        // original "always visible, flagged" audit-trail approach.
        const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';

        const conditions = ["s.name != 'draft'"];
        const params = [];
        if (isDeletedFilter) {
            conditions.push('c.is_deleted = TRUE');
        } else {
            conditions.push('c.is_deleted = FALSE');
            if (statusFilter) {
                conditions.push('s.name = ?');
                params.push(statusFilter);
            }
        }
        // Same fields and shape as listClaims' own search (customer's /claims) — claim
        // number and policy title, matched across all three locale columns so a search
        // works whatever language the policy was titled in, not just the viewer's own.
        if (search) {
            conditions.push('(c.reference LIKE ? OR p.title_am LIKE ? OR p.title_en LIKE ? OR p.title_ru LIKE ?)');
            const like = `%${search}%`;
            params.push(like, like, like, like);
        }

        const [rows] = await pool.query(
            `SELECT c.id, c.reference, c.incident_date, c.claim_date, c.is_deleted, s.name AS status_name,
                    p.title_am, p.title_en, p.title_ru,
                    u.first_name, u.last_name
             FROM claim c
             JOIN status s ON s.id = c.status_id
             JOIN purchased_policy pp ON pp.id = c.purchased_policy_id
             JOIN policy p ON p.id = pp.policy_id
             JOIN \`user\` u ON u.id = pp.user_id
             WHERE ${conditions.join(' AND ')}
             ORDER BY c.claim_date DESC`,
            params
        );

        renderPage(res, next, 'admin-claims', {
            title: 'Admin — Claims',
            activeNav: 'Admin',
            search,
            statusFilter,
            // The Is Deleted column only ever has anything in it on this one filter —
            // every other view's rows are already is_deleted = FALSE by construction
            // (see the WHERE clause above), so the column would be a column of "—" the
            // rest of the time.
            isDeletedFilter,
            statusOptions: [
                ...CLAIM_STATUS_NAMES.map((name) => ({ name, label: t(`status.${name}`) })),
                // Reuses the same word the badge itself already shows (claims.detail.
                // withdrawn) rather than a second, possibly-drifting translation of
                // "Deleted".
                { name: 'deleted', label: t('claims.detail.withdrawn') },
            ],
            claims: rows.map((row) => ({
                id: row.id,
                // NULL for claims filed before the reference generator was wired up
                // (Task 9.4) — the view falls back to #<id> for those.
                reference: row.reference,
                policyName: localize(row, 'title'),
                customerName: `${row.first_name} ${row.last_name}`,
                incidentDateLabel: row.incident_date ? formatDate(row.incident_date, locale) : null,
                submittedDateLabel: formatDate(row.claim_date, locale),
                statusName: row.status_name,
                statusLabel: t(`status.${row.status_name}`),
                // Withdrawn claims are never removed (D39) so admins keep an audit trail —
                // flagged here rather than filtered out, so the queue doesn't silently act
                // on one a customer has since taken back.
                isDeleted: !!row.is_deleted,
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
        if (note && note.length > TEXT_MAX_CHARS) {
            const err = new Error(res.locals.t('validation.tooLong', { max: TEXT_MAX_CHARS }));
            err.status = 400;
            throw err;
        }

        // is_deleted = FALSE: a deleted claim is inert everywhere now (claimDetail's own
        // WHERE 404s it for everyone, admin included) — without this guard here too, a
        // stale review form or a replayed/bookmarked POST could still change status and
        // fire a notification on a claim nobody can even open any more.
        const [rows] = await pool.query(
            `SELECT c.purchased_policy_id, c.status_id, pp.user_id
             FROM claim c
             JOIN purchased_policy pp ON pp.id = c.purchased_policy_id
             WHERE c.id = ? AND c.is_deleted = FALSE`,
            [id]
        );
        if (rows.length === 0) {
            return next();
        }
        const { purchased_policy_id: purchasedPolicyId, status_id: currentStatusId, user_id: ownerId } = rows[0];

        const statusId = await getStatusId('claim', status);
        // The form always resubmits both fields together, so saving a note-only edit with
        // the status dropdown left untouched still POSTs the claim's current status right
        // back. Only a REAL change is a "your claim's status changed to X" event worth
        // telling the owner about — comparing against the row's own status_id (not the
        // form's hidden previous-value, which a stale re-render could get wrong) is what
        // notified() below is actually gated on.
        const statusActuallyChanged = statusId !== currentStatusId;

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

            // Only on a REAL status change (see statusActuallyChanged above) — a note-only
            // edit must not tell the owner their status "changed to submitted" when it was
            // already submitted. Gated by their own 'Claim status updates' toggle (Task 10)
            // — this is something an admin did TO them, unlike claim.submitted above (their
            // own action, always sent). Read through `connection`, not `pool`, so this is
            // part of the same transaction as the status UPDATE rather than a second
            // checked-out connection mid-transaction.
            if (statusActuallyChanged && await isNotificationEnabled(connection, ownerId, 'claimStatus')) {
                await connection.query(
                    `INSERT INTO notification (user_id, template_key, params)
                     VALUES (?, 'admin.claim_status_changed', JSON_OBJECT('purchasedPolicyId', ?, 'status', ?))`,
                    [ownerId, purchasedPolicyId, status]
                );
            }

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

// ---------------------------------------------------------------------------
// GET /claims/:id/edit — same form as /claims/new/:policyId, pre-filled
// ---------------------------------------------------------------------------

// Ownership is in the WHERE (a non-owner gets the ordinary 404, never a 403). An owned
// claim outside the D41 edit window (locked by an admin, or already withdrawn) redirects
// to the detail page instead — ownership is already established at that point, so there is
// nothing left to hide by 404ing it too.
async function editClaimForm(req, res, next) {
    const { localize, t, locale } = res.locals;

    try {
        const id = Number.parseInt(req.params.id, 10);
        if (!Number.isInteger(id) || id <= 0) {
            return next();
        }

        const [claimRows] = await pool.query(
            `SELECT c.id, c.reference, c.description, c.incident_date, c.incident_location,
                    c.estimated_amount, c.purchased_policy_id, c.is_deleted, s.name AS status_name
             FROM claim c
             JOIN status s ON s.id = c.status_id
             JOIN purchased_policy pp ON pp.id = c.purchased_policy_id
             WHERE c.id = ? AND pp.user_id = ?`,
            [id, req.session.user.id]
        );
        if (claimRows.length === 0) {
            return next();
        }
        const claimRow = claimRows[0];
        if (claimRow.is_deleted || !EDITABLE_CLAIM_STATUSES.includes(claimRow.status_name)) {
            return res.redirect(`/claims/${id}`);
        }

        const policyRow = await fetchPurchasedPolicy(claimRow.purchased_policy_id, req.session.user.id);
        if (!policyRow) {
            return next();
        }

        const documentViews = await buildDocumentViews(id, { t, locale });

        renderPage(res, next, 'submit-claim', {
            title: t('claims.new.editTitle'),
            activeNav: null,
            mode: 'edit',
            policy: toPurchasedPolicyView(policyRow, { localize, t, locale }),
            documentChecklist: documentChecklistItems(t),
            maxDocuments: MAX_CLAIM_DOCUMENTS,
            maxEstimatedAmount: MAX_ESTIMATED_AMOUNT,
            maxIncidentDate: toIsoDate(new Date()),
            claim: {
                id: claimRow.id,
                statusName: claimRow.status_name,
                // The redirect above already guarantees is_deleted=FALSE and an editable
                // status by the time we reach this render, so this is always true here —
                // matching claimDetail's own canManage, which the Delete partial reads.
                canManage: true,
                // ISO 'YYYY-MM-DD', the only form <input type="date"> accepts as a value —
                // never the localized label the detail page shows.
                incidentDateIso: claimRow.incident_date ? toIsoDate(claimRow.incident_date) : '',
                estimatedAmount: toAmountInputValue(claimRow.estimated_amount),
                incidentLocation: claimRow.incident_location || '',
                description: claimRow.description || '',
                documents: documentViews,
            },
        });
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// POST /claims/:id/edit — THE TRANSACTION
// ---------------------------------------------------------------------------

// Edits touch two tables when a document is added or removed (claim + claim_document), so
// this gets the same transaction treatment as submitClaim — not the plain single-statement
// UPDATE deleteClaim uses below, which never touches claim_document at all.
async function updateClaim(req, res, next) {
    const { t } = res.locals;
    try {
        const id = Number.parseInt(req.params.id, 10);
        if (!Number.isInteger(id) || id <= 0) {
            return next();
        }

        // Ownership, enforced in the WHERE. This SELECT only decides whether to even
        // attempt the write and which existing documents are real; it is NOT the edit-
        // window check — that is re-verified atomically inside the transaction below, so
        // an admin's status change landing between this read and that write can't slip
        // an edit through (D41). status_name here is only used to pick which write below
        // applies — the transaction re-checks the real status_id atomically, same as ever.
        const [claimRows] = await pool.query(
            `SELECT c.id, pp.id AS purchased_policy_id, s.name AS status_name
             FROM claim c
             JOIN status s ON s.id = c.status_id
             JOIN purchased_policy pp ON pp.id = c.purchased_policy_id
             WHERE c.id = ? AND pp.user_id = ?`,
            [id, req.session.user.id]
        );
        if (claimRows.length === 0) {
            return next();
        }
        const { purchased_policy_id: purchasedPolicyId, status_name: currentStatusName } = claimRows[0];

        // Same 'draft' button as submitClaim — anything else is a real (or finalizing) save.
        const isDraftIntent = req.body.intent === 'draft';
        if (isDraftIntent && currentStatusName !== 'draft') {
            return renderClaimFormError(req, res, next, {
                mode: 'edit',
                claimId: id,
                error: t('validation.claimDraftOnlyDraft'),
                errors: {},
            });
        }
        // Submitting a currently-draft claim is the finalize transition: it needs the same
        // full validation, reference assignment and notification submitClaim gives a brand
        // new claim, just against an existing row instead of a fresh INSERT.
        const finalizing = !isDraftIntent && currentStatusName === 'draft';

        let incidentDate, description, incidentLocation, estimatedAmount, validatedFiles;
        try {
            ({ incidentDate, description, incidentLocation, estimatedAmount } = validateClaimFields(req.body, { requireComplete: !isDraftIntent, t }));
            validatedFiles = validateClaimFiles(req.files || [], t);
        } catch (validationErr) {
            if (validationErr.status !== 400) throw validationErr;
            return renderClaimFormError(req, res, next, {
                mode: 'edit',
                claimId: id,
                errors: validationErr.fieldErrors || {},
                error: validationErr.fieldErrors ? null : validationErr.message,
            });
        }

        const [existingDocs] = await pool.query(
            'SELECT id, file_path FROM claim_document WHERE claim_id = ?',
            [id]
        );
        const removeIdsRaw = Array.isArray(req.body.removeDocumentIds)
            ? req.body.removeDocumentIds
            : req.body.removeDocumentIds
            ? [req.body.removeDocumentIds]
            : [];
        // Never trust a client-supplied document id as-is — only ones that actually belong
        // to THIS claim are removed, same "ignore what doesn't check out" posture as
        // purchasedPolicyId elsewhere in this file.
        const removeIds = new Set(removeIdsRaw.map((v) => Number.parseInt(v, 10)));
        const docsToRemove = existingDocs.filter((doc) => removeIds.has(doc.id));

        const remainingCount = existingDocs.length - docsToRemove.length + validatedFiles.length;
        if (remainingCount > MAX_CLAIM_DOCUMENTS) {
            return renderClaimFormError(req, res, next, {
                mode: 'edit',
                claimId: id,
                error: t('validation.claimMaxDocuments'),
                errors: {},
            });
        }

        // Same "not EMPTY" rule submitClaim applies, but only for a plain draft re-save —
        // finalizing already forces incidentDate/description via requireComplete above, so
        // it can never be blank here. remainingCount already accounts for both files kept
        // from before this save and any newly added, so a draft that already has evidence
        // attached is never blocked on this, even if every text field is cleared out.
        if (isDraftIntent && isClaimBlank({ incidentDate, description, incidentLocation, estimatedAmount, newFileCount: 0, keptExistingFileCount: remainingCount })) {
            return renderClaimFormError(req, res, next, {
                mode: 'edit',
                claimId: id,
                error: t('validation.claimDraftEmpty'),
                errors: {},
            });
        }

        const [draftStatusId, submittedStatusId] = await Promise.all([
            getStatusId('claim', 'draft'),
            getStatusId('claim', 'submitted'),
        ]);
        // The status the row must currently be in for this write to be allowed — draft for
        // a plain draft re-save or a finalize, submitted for an ordinary update.
        const expectedStatusId = isDraftIntent || finalizing ? draftStatusId : submittedStatusId;

        const connection = await pool.getConnection();
        let newFilesWritten = false;
        try {
            await connection.beginTransaction();

            // The atomic guard (D41): re-checked HERE, inside the write, with an
            // affectedRows assertion — not as a prior SELECT — so a concurrent admin
            // status change can't race past it. Finalizing folds the draft->submitted
            // transition into this same UPDATE rather than a second statement.
            const setClauses = ['incident_date = ?', 'incident_location = ?', 'estimated_amount = ?', 'description = ?'];
            const setParams = [incidentDate, incidentLocation, estimatedAmount, description];
            if (finalizing) {
                // claim_date is what every page shows as "Submitted". A draft's row was
                // created whenever it was first saved, so the moment it is submitted is
                // now — the same CURRENT_TIMESTAMP a fresh submission gets from the
                // column's DEFAULT, and the same moment the reference's year comes from
                // below. Only here: a draft re-save or an edit of an already-submitted
                // claim keeps its date.
                setClauses.push('status_id = ?', 'claim_date = CURRENT_TIMESTAMP');
                setParams.push(submittedStatusId);
            }
            const [updateResult] = await connection.query(
                `UPDATE claim SET ${setClauses.join(', ')} WHERE id = ? AND status_id = ? AND is_deleted = FALSE`,
                [...setParams, id, expectedStatusId]
            );
            if (updateResult.affectedRows === 0) {
                const err = new Error('This claim can no longer be edited.');
                err.status = 409;
                throw err;
            }

            if (finalizing) {
                // Same two-step reference + notification submitClaim does for a fresh
                // submission (D37) — this claim just already had a row.
                const reference = formatClaimReference(new Date().getFullYear(), id);
                await connection.query('UPDATE claim SET reference = ? WHERE id = ?', [reference, id]);
                await connection.query(
                    `INSERT INTO notification (user_id, template_key, params)
                     VALUES (?, 'claim.submitted', JSON_OBJECT('purchasedPolicyId', ?))`,
                    [req.session.user.id, purchasedPolicyId]
                );
            }

            for (const doc of docsToRemove) {
                await connection.query('DELETE FROM claim_document WHERE id = ?', [doc.id]);
            }

            for (const file of validatedFiles) {
                const diskName = `${crypto.randomUUID()}.${file.ext}`;
                const filePath = `/uploads/claims/${id}/${diskName}`;
                const mimeType = DOCUMENT_MIME_TYPES[file.ext];
                await connection.query(
                    `INSERT INTO claim_document (claim_id, file_path, file_name, mime_type)
                     VALUES (?, ?, ?, ?)`,
                    [id, filePath, file.originalName, mimeType]
                );
                file.diskPath = path.join(claimUploadDir(id), diskName);
            }

            if (validatedFiles.length > 0) {
                await fs.mkdir(claimUploadDir(id), { recursive: true });
                await Promise.all(validatedFiles.map((file) => fs.writeFile(file.diskPath, file.buffer)));
                newFilesWritten = true;
            }

            await connection.commit();

            // Removed files are deleted from disk AFTER commit, best-effort: the database
            // is the source of truth for which documents exist, so an interruption here
            // can only leave an orphaned file behind, never a row pointing at a missing
            // one — the same asymmetry submitClaim's own comment describes, the other way
            // around.
            await Promise.all(
                docsToRemove.map((doc) => fs.rm(path.join(STORAGE_ROOT, doc.file_path), { force: true }))
            );

            res.redirect(`/claims/${id}`);
        } catch (err) {
            await connection.rollback();
            if (newFilesWritten) {
                await Promise.all(
                    validatedFiles
                        .filter((file) => file.diskPath)
                        .map((file) => fs.rm(file.diskPath, { force: true }))
                );
            }
            throw err;
        } finally {
            connection.release();
        }
    } catch (err) {
        // The atomic guard (D41) lost the race: an admin moved this claim past 'submitted'
        // (or withdrew it) between the form loading and this save. renderClaimFormError
        // can't be used here — its edit branch redirects away the moment the claim isn't
        // in EDITABLE_CLAIM_STATUSES any more, which is exactly what just happened, so it
        // would silently swallow this very message before ever rendering it. There is no
        // form left that's still valid to show the customer, only the claim's own (now
        // changed) detail page — ?locked=1 is a one-shot flag claimDetail reads once to
        // explain why the edit didn't go through, not a persistent claim/URL state.
        if (err.status === 409) {
            return res.redirect(`/claims/${Number.parseInt(req.params.id, 10)}?locked=1`);
        }
        next(err);
    }
}

// ---------------------------------------------------------------------------
// POST /claims/:id/delete — soft delete, NOT a transaction (D41)
// ---------------------------------------------------------------------------

// A single-table UPDATE is already atomic under InnoDB's autocommit — D41 is explicit that
// wrapping one statement in BEGIN/COMMIT is theatre, the same reasoning
// syncLapsedPurchasedPolicies gives for its own bulk UPDATE. Ownership AND the edit window
// are both enforced in this one WHERE, not by a prior SELECT, so this can't race an admin's
// status change either. affectedRows === 0 covers every reason this could fail — wrong
// owner, wrong id, already withdrawn, or locked past 'submitted' — and all of them get the
// same generic 404 rather than a message that would tell a non-owner which one it was.
async function deleteClaim(req, res, next) {
    try {
        const id = Number.parseInt(req.params.id, 10);
        if (!Number.isInteger(id) || id <= 0) {
            return next();
        }

        const [draftStatusId, submittedStatusId] = await Promise.all([
            getStatusId('claim', 'draft'),
            getStatusId('claim', 'submitted'),
        ]);

        const [result] = await pool.query(
            `UPDATE claim c
             JOIN purchased_policy pp ON pp.id = c.purchased_policy_id
             SET c.is_deleted = TRUE, c.deleted_at = NOW()
             WHERE c.id = ? AND pp.user_id = ? AND c.status_id IN (?, ?) AND c.is_deleted = FALSE`,
            [id, req.session.user.id, draftStatusId, submittedStatusId]
        );

        if (result.affectedRows === 0) {
            return next();
        }

        res.redirect('/claims');
    } catch (err) {
        next(err);
    }
}

module.exports = {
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
    handleClaimUploadError,
    adminClaimsList,
    updateClaimStatus,
};
