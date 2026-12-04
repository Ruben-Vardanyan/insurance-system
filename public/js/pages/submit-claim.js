// submit-claim.js
//
// Everything that matters (file type/size validation, ownership and status of the chosen
// policy) is re-checked server-side in controllers/claimController.js — nothing here is a
// security boundary. The policy itself was chosen on the previous step (/claims/new) and
// arrives as a hidden field, so there is no policy-switching to handle any more.

(function () {
    const fileInput = document.getElementById('files');
    const fileList = document.getElementById('fileList');
    const dropzone = document.querySelector('.dropzone');

    if (!fileInput || !fileList) return;

    const removeLabel = fileList.dataset.removeLabel || 'Remove';
    const invalidFileMessage = fileList.dataset.invalidFileMessage || null;
    const maxFilesMessage = fileList.dataset.maxFilesMessage || null;
    const fileListError = document.getElementById('fileListError');

    // Read off the server's own utils/claimLimits.js (views/submit-claim.ejs renders it as
    // this data attribute) rather than a second hardcoded copy that could drift from
    // middleware/upload.js's multer `files` limit and claimController.js's own check. 10 is
    // only the fallback for the attribute somehow being missing, not a real second source of
    // truth. "Kept" existing rows (edit mode's already-uploaded list, minus whichever are
    // marked for removal) count toward the total too, not just newly-picked ones.
    const MAX_FILES = Number.parseInt(fileList.dataset.maxFiles, 10) || 10;

    function existingKeptCount() {
        return document.querySelectorAll('.existing-file-remove-input:not(:checked)').length;
    }

    // Mirrors controllers/claimController.js's DOCUMENT_MIME_TYPES keys (plus jpeg/mov,
    // which detectFileType() folds into jpg/mp4) — purely a UX nicety so a wrong file
    // never even makes it into "Selected Files" instead of failing only once submitted.
    // detectFileType() on the server is what's actually authoritative: this list can't be,
    // since it can only ever look at a filename, which is exactly the thing this app
    // never trusts everywhere else it validates a file.
    const ALLOWED_EXTENSIONS = new Set([
        'jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'pdf', 'docx', 'xlsx', 'txt',
        'mp3', 'wav', 'ogg', 'mp4', 'mov', 'webm',
    ]);

    function fileExtension(name) {
        const dot = name.lastIndexOf('.');
        return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
    }

    // The input's FileList is read-only, and a fresh pick REPLACES it — so "add one more
    // file" and "remove that one" both need the selection rebuilt by hand. A DataTransfer
    // is the one object whose .files can be assigned back onto the input, which is where
    // the form submit reads them from; this array is the source of truth it's built from.
    let selected = [];

    // One object URL per not-yet-uploaded image, so the thumbnail can show the actual
    // picture instead of a generic icon — createObjectURL just references the already-
    // in-memory File, it doesn't read or copy its bytes, so this is cheap even for a large
    // photo. Object URLs otherwise live for the page's lifetime, so each one is revoked the
    // moment its file leaves `selected` (removed one at a time, or re-render() rebuilds the
    // list from a fresh pick) rather than left to leak.
    const previewUrls = new Map();
    function previewUrlFor(file) {
        if (!previewUrls.has(file)) {
            previewUrls.set(file, URL.createObjectURL(file));
        }
        return previewUrls.get(file);
    }
    function releasePreviewUrl(file) {
        const url = previewUrls.get(file);
        if (url) {
            URL.revokeObjectURL(url);
            previewUrls.delete(file);
        }
    }

    function sameFile(a, b) {
        return a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;
    }

    // Mirrors utils/format.js's splitFilenameExt() for files picked here before they ever
    // reach the server. Rendered as two elements below (.file-name-base/.file-name-ext,
    // base.css) rather than truncated to one string here: only the base is allowed to
    // shrink and ellipsize in CSS, so the extension can never be the part that gets cut —
    // a fixed-length single-string truncation was tried and dropped for exactly that
    // failure, on a card too narrow for even the shortened string.
    function splitFilenameExt(name) {
        const dot = name.lastIndexOf('.');
        if (dot <= 0 || dot === name.length - 1) return { base: name, ext: '' };
        return { base: name.slice(0, dot), ext: name.slice(dot) };
    }

    // Mirrors utils/icons.js's fileTypeCategory() for files picked here before they ever
    // reach the server. Purely cosmetic — file.type is the browser's own guess from the
    // extension, not a security check; the real one is detectFileType() on the server.
    // Feeds both the icon and the label below, same as the server-side version, so the
    // two can't drift out of sync with each other.
    function fileTypeCategory(mimeType) {
        if (!mimeType) return 'other';
        if (mimeType.startsWith('image/')) return 'image';
        if (mimeType.startsWith('audio/')) return 'audio';
        if (mimeType.startsWith('video/')) return 'video';
        if (mimeType === 'application/pdf') return 'pdf';
        if (mimeType.includes('spreadsheetml') || mimeType === 'application/vnd.ms-excel') return 'excel';
        if (mimeType.includes('wordprocessingml') || mimeType === 'application/msword') return 'word';
        if (mimeType === 'text/plain') return 'text';
        return 'other';
    }

    const FILE_TYPE_ICONS = {
        image: '🖼️', audio: '🎵', video: '🎬', excel: '📊', word: '📝', pdf: '📄', text: '📄', other: '📄',
    };
    function fileTypeIcon(mimeType) {
        return FILE_TYPE_ICONS[fileTypeCategory(mimeType)];
    }

    // Translated labels come from #fileList's own data-type-* attributes (views/submit-
    // claim.ejs), the same "server renders the strings, client just picks one" pattern
    // nav.ejs's #compareStrings already uses — this script has no access to t().
    function fileTypeLabel(mimeType) {
        return fileList.dataset[`type${capitalize(fileTypeCategory(mimeType))}`] || fileList.dataset.typeOther;
    }
    function capitalize(word) {
        return word.charAt(0).toUpperCase() + word.slice(1);
    }

    // A fixed "MB, one decimal" was showing "0.0MB" for anything under ~50KB (a short text
    // note, say) — technically correct, but useless: 72 bytes and 49,000 bytes both round
    // to the same "0.0MB". Scaling the unit to the size fixes that everywhere, not just at
    // this one boundary.
    function formatFileSize(bytes) {
        if (bytes < 1024) return `${bytes}B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
        // Two decimals here, not one: at one decimal a real 1.98MB file rounds to "2.0MB",
        // which reads as an exact 2MB rather than a rounded value.
        return `${(bytes / 1024 / 1024).toFixed(2)}MB`;
    }

    function syncInput() {
        const dt = new DataTransfer();
        selected.forEach((file) => dt.items.add(file));
        fileInput.files = dt.files;
    }

    function render() {
        fileList.innerHTML = '';
        selected.forEach((file, index) => {
            const row = document.createElement('div');
            row.className = 'file-row';
            row.innerHTML = `
                <div class="file-thumb"></div>
                <div class="file-meta">
                    <div class="file-name">
                        <span class="file-name-base"></span><span class="file-name-ext"></span>
                    </div>
                    <div class="file-sub"></div>
                </div>
                <div class="file-actions">
                    <button type="button" class="link-btn file-remove"></button>
                </div>
            `;
            const thumb = row.querySelector('.file-thumb');
            // Only for the formats ALLOWED_EXTENSIONS actually accepts as images (not every
            // file.type the browser might report as image/* — svg, for instance, isn't in
            // that list) — everything else keeps the generic type icon.
            if (fileTypeCategory(file.type) === 'image') {
                const img = document.createElement('img');
                img.src = previewUrlFor(file);
                img.alt = ''; // decorative: the filename is already shown as text next to it
                thumb.appendChild(img);
            } else {
                thumb.textContent = fileTypeIcon(file.type);
            }
            // file.name is whatever the OS file picker/drag gave it — not sanitized, so it
            // goes in via .title/.textContent, never interpolated into the innerHTML above.
            row.querySelector('.file-name').title = file.name;
            const { base, ext } = splitFilenameExt(file.name);
            row.querySelector('.file-name-base').textContent = base;
            row.querySelector('.file-name-ext').textContent = ext;
            // Type + size, no date: this file hasn't been uploaded yet, so it has no
            // "uploaded" date the way an already-saved document (claim-detail, and the
            // "currently uploaded" list above) does.
            row.querySelector('.file-sub').textContent = `${fileTypeLabel(file.type)} · ${formatFileSize(file.size)}`;
            const remove = row.querySelector('.file-remove');
            remove.textContent = removeLabel;
            remove.setAttribute('aria-label', `${removeLabel}: ${file.name}`);
            remove.addEventListener('click', () => {
                releasePreviewUrl(file);
                selected.splice(index, 1);
                if (fileListError) fileListError.textContent = '';
                syncInput();
                render();
            });
            fileList.appendChild(row);
        });
    }

    // Merge, don't replace: picking twice (or dropping after picking) adds to what's
    // already there. The same file chosen twice is kept once. A pick that would push the
    // total (kept existing rows + already-selected + this pick) past MAX_FILES stops
    // accepting right at the cap — the rest are rejected the same way a wrong file type
    // is, just with their own message anchored under the list instead of a toast, since
    // "you hit the limit" is worth leaving visible rather than letting it fade.
    function addFiles(files) {
        const rejectedType = [];
        let overCount = 0;
        // Existing rows aren't touched by anything in this loop, so the count is read once
        // rather than re-querying the DOM on every file in the batch.
        const keptCount = existingKeptCount();
        Array.from(files).forEach((file) => {
            if (!ALLOWED_EXTENSIONS.has(fileExtension(file.name))) {
                rejectedType.push(file.name);
                return;
            }
            if (selected.some((existing) => sameFile(existing, file))) {
                return;
            }
            if (keptCount + selected.length >= MAX_FILES) {
                overCount += 1;
                return;
            }
            selected.push(file);
        });
        // showToast is compareSelection.js's (loaded on every page, before this script) —
        // the same "one shared, transient message" this project already uses everywhere
        // instead of a browser-blocking alert().
        if (rejectedType.length && invalidFileMessage && typeof showToast === 'function') {
            showToast(invalidFileMessage.replace('{{name}}', rejectedType.join(', ')));
        }
        if (fileListError) {
            fileListError.textContent = overCount > 0 && maxFilesMessage ? maxFilesMessage : '';
        }
        syncInput();
        render();
    }

    // A click-chosen pick lands in the input first; fold it into the selection. Cancelling
    // the dialog is the trap: Chrome then fires change with an EMPTY list and has already
    // wiped the input — so an empty change must put the kept selection back, or the form
    // would submit with no files while the list on screen still shows them.
    fileInput.addEventListener('change', () => {
        if (fileInput.files.length) {
            addFiles(fileInput.files);
        } else {
            syncInput();
        }
    });

    // Drag and drop. Clicking is handled by the browser itself (the box IS the input's
    // <label>), but a dropped file needs script: without preventDefault() on dragover/drop
    // the browser's default is to navigate to the file.
    if (!dropzone) return;

    ['dragenter', 'dragover'].forEach((type) => {
        dropzone.addEventListener(type, (e) => {
            e.preventDefault();
            // preventDefault() alone is enough for Chrome to fire a real 'drop', but some
            // Windows/Chrome combinations only swap the OS cursor from "not allowed" to
            // "copy" — and reliably commit the drop with real files — once dropEffect is
            // set too. Cheap and correct to set on every dragover regardless.
            if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
            dropzone.classList.add('is-dragover');
        });
    });
    ['dragleave', 'drop'].forEach((type) => {
        dropzone.addEventListener(type, () => dropzone.classList.remove('is-dragover'));
    });
    dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        if (e.dataTransfer && e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
    });
})();

// Client-side mirror of controllers/claimController.js's validateClaimFields — the form
// carries novalidate (views/submit-claim.ejs) specifically so this can show the same
// message under the same field a rejected round trip would, instantly, and scroll to the
// first one. The server remains the one actually enforcing all of this; nothing here is a
// security boundary. Registered before the "confirm file removal" listener below so that,
// on a failed validation, stopImmediatePropagation() can stop that other listener from
// ALSO reacting to the same submit — otherwise a customer could see a field error and the
// "confirm removal" bar appear at once.
(function () {
    const form = document.getElementById('claimForm');
    if (!form) return;

    const messages = JSON.parse(form.dataset.messages || '{}');
    const dateInput = form.elements.incidentDate;
    const descInput = form.elements.description;
    const locInput = form.elements.incidentLocation;
    const amountInput = form.elements.estimatedAmount;
    // Read off the same data-max-amount attribute the input's own maxlength is derived
    // from (views/submit-claim.ejs), not a second hardcoded copy of
    // claimController.js's MAX_ESTIMATED_AMOUNT that could drift from the server's.
    const maxAmount = amountInput ? Number.parseInt(amountInput.dataset.maxAmount, 10) || 500000000 : 500000000;

    // Today's LOCAL date as 'YYYY-MM-DD', the form a date input's value has, so the two
    // compare as strings. new Date('YYYY-MM-DD') would parse as UTC midnight instead, which
    // made today's own date "the future" for the first hours of the day east of UTC.
    function localTodayIso() {
        const now = new Date();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        return `${now.getFullYear()}-${month}-${day}`;
    }

    function fieldWrap(input) {
        return input && input.closest('.field');
    }

    function showError(input, message) {
        const wrap = fieldWrap(input);
        if (!wrap) return;
        let error = wrap.querySelector('.field-error');
        if (!error) {
            error = document.createElement('p');
            error.className = 'field-error';
            wrap.appendChild(error);
        }
        error.textContent = message;
    }

    function clearError(input) {
        const wrap = fieldWrap(input);
        const error = wrap && wrap.querySelector('.field-error');
        if (error) error.remove();
    }

    // #claimFormError is always in the DOM (views/submit-claim.ejs), hidden when empty, so
    // a whole-form problem (nothing sits under one specific field) reuses the same element
    // a rejected round trip would have rendered, instead of building a second one.
    const formError = document.getElementById('claimFormError');
    function showFormError(message) {
        if (!formError) return;
        formError.textContent = message;
        formError.hidden = false;
    }
    function clearFormError() {
        if (!formError) return;
        formError.textContent = '';
        formError.hidden = true;
    }

    // Mirrors claimController.js's isClaimBlank: a draft may be incomplete but not EMPTY.
    // "Kept" existing rows (edit mode's already-uploaded list, minus whatever's marked for
    // removal) count as content too, same as the server-side version.
    function isDraftBlank() {
        const textEmpty = [dateInput, descInput, locInput, amountInput].every(
            (input) => !input || input.value.trim() === ''
        );
        if (!textEmpty) return false;
        const filesInput = form.elements.documents;
        const hasNewFiles = filesInput && filesInput.files && filesInput.files.length > 0;
        const hasKeptExisting = document.querySelectorAll('.existing-file-remove-input:not(:checked)').length > 0;
        return !hasNewFiles && !hasKeptExisting;
    }

    // Digits only, as the customer types — the "not a number field that allows an
    // exponent sign" rule lives here on the client and in validateClaimFields on the
    // server; the server's is the one that's actually authoritative.
    if (amountInput) {
        amountInput.addEventListener('input', () => {
            const stripped = amountInput.value.replace(/[^0-9]/g, '');
            if (stripped !== amountInput.value) amountInput.value = stripped;
            clearError(amountInput);
        });
    }
    [dateInput, descInput, locInput].forEach((input) => {
        if (input) input.addEventListener('input', () => clearError(input));
    });

    // Mirrors validateClaimFields field-by-field: required checks only when requireComplete
    // (skipped for "Save as Draft"), format/range checks always when a value is present.
    // Returns the first invalid field (DOM/visual order), or null if everything passes.
    function validate(requireComplete) {
        let firstInvalid = null;
        function fail(input, message) {
            showError(input, message);
            if (!firstInvalid) firstInvalid = input;
        }

        if (dateInput) {
            const value = dateInput.value.trim();
            if (requireComplete && !value) {
                fail(dateInput, messages.claimIncidentDateRequired);
            } else if (!value) {
                clearError(dateInput);
            } else if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value))) {
                fail(dateInput, messages.claimIncidentDateInvalid);
            } else if (value > localTodayIso()) {
                fail(dateInput, messages.claimIncidentDateFuture);
            } else {
                clearError(dateInput);
            }
        }

        if (amountInput) {
            const value = amountInput.value.trim();
            if (value === '') {
                clearError(amountInput);
            } else if (!/^\d+$/.test(value) || Number.parseInt(value, 10) < 1) {
                fail(amountInput, messages.claimEstimatedAmountInvalid);
            } else if (Number.parseInt(value, 10) > maxAmount) {
                fail(amountInput, messages.claimEstimatedAmountTooLarge);
            } else {
                clearError(amountInput);
            }
        }

        if (locInput) {
            const value = locInput.value.trim();
            if (requireComplete && !value) {
                fail(locInput, messages.claimIncidentLocationRequired);
            } else {
                clearError(locInput);
            }
        }

        if (descInput) {
            const value = descInput.value.trim();
            if (requireComplete && !value) {
                fail(descInput, messages.claimDescriptionRequired);
            } else {
                clearError(descInput);
            }
        }

        return firstInvalid;
    }

    form.addEventListener('submit', (event) => {
        // The "Save as Draft" button is the only submitter whose value is 'draft' — same
        // signal the server reads (req.body.intent) to decide requireComplete.
        const isDraftIntent = Boolean(event.submitter && event.submitter.value === 'draft');
        const firstInvalid = validate(!isDraftIntent);

        if (firstInvalid) {
            clearFormError();
            event.preventDefault();
            event.stopImmediatePropagation();
            firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
            firstInvalid.focus({ preventScroll: true });
            return;
        }

        // Every per-field check passed. A draft with nothing in it at all is still a
        // problem, just not one that sits under any single field.
        if (isDraftIntent && isDraftBlank()) {
            event.preventDefault();
            event.stopImmediatePropagation();
            showFormError(messages.claimDraftEmpty);
            formError.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
        }

        clearFormError();
    });
})();

// Edit mode's "already uploaded" rows — clicking Remove hides the row immediately, the
// same one-click feel as removing a not-yet-uploaded file above. The row's hidden
// checkbox (name="removeDocumentIds") is what the server actually reads; hiding the row
// rather than deleting it from the DOM keeps that checkbox — now checked — inside the
// form so its value still submits.
document.querySelectorAll('.existing-file-remove').forEach((button) => {
    button.addEventListener('click', () => {
        const row = button.closest('.file-row');
        const checkbox = row.querySelector('.existing-file-remove-input');
        if (checkbox) checkbox.checked = true;
        row.hidden = true;
        // Freeing up a slot always resolves whatever "too many files" message was showing.
        const fileListError = document.getElementById('fileListError');
        if (fileListError) fileListError.textContent = '';
    });
});

// Edit mode only: submitting with any existing file marked for removal is gated behind
// one more inline confirmation — removing an already-uploaded file is permanent, unlike a
// not-yet-uploaded pick that can just be re-added. No browser confirm(): the submit
// button's own click is intercepted once, the confirm bar takes over the actions row, and
// "Yes, update" resubmits programmatically rather than looping back through this handler.
(function () {
    const form = document.getElementById('claimForm');
    const actions = document.getElementById('claimActions');
    const confirmBox = document.getElementById('claimFileRemoveConfirm');
    const cancelBtn = document.getElementById('claimFileRemoveCancel');
    const continueBtn = document.getElementById('claimFileRemoveContinue');

    if (!form || !actions || !confirmBox || !cancelBtn || !continueBtn) return;

    let confirmed = false;

    form.addEventListener('submit', (e) => {
        if (confirmed) return;
        const hasRemovals = form.querySelectorAll('.existing-file-remove-input:checked').length > 0;
        if (!hasRemovals) return;
        e.preventDefault();
        actions.hidden = true;
        confirmBox.hidden = false;
    });

    cancelBtn.addEventListener('click', () => {
        confirmBox.hidden = true;
        actions.hidden = false;
    });

    continueBtn.addEventListener('click', () => {
        confirmed = true;
        if (form.requestSubmit) form.requestSubmit();
        else form.submit();
    });
})();

// Edit mode only (views/partials/claim-delete.ejs) — same toggle as claim-detail.js, no
// browser confirm() popup. Guarded on the elements existing since the create-mode form
// never renders this partial.
(function () {
    const toggle = document.getElementById('claimDeleteToggle');
    const cancel = document.getElementById('claimDeleteCancel');
    const confirmBox = document.getElementById('claimDeleteConfirm');

    if (!toggle || !cancel || !confirmBox) return;

    toggle.addEventListener('click', () => {
        toggle.hidden = true;
        confirmBox.hidden = false;
    });
    cancel.addEventListener('click', () => {
        confirmBox.hidden = true;
        toggle.hidden = false;
    });
})();
