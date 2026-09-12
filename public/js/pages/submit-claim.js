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
            row.querySelector('.file-thumb').textContent = fileTypeIcon(file.type);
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
                selected.splice(index, 1);
                syncInput();
                render();
            });
            fileList.appendChild(row);
        });
    }

    // Merge, don't replace: picking twice (or dropping after picking) adds to what's
    // already there. The same file chosen twice is kept once.
    function addFiles(files) {
        const rejected = [];
        Array.from(files).forEach((file) => {
            if (!ALLOWED_EXTENSIONS.has(fileExtension(file.name))) {
                rejected.push(file.name);
                return;
            }
            if (!selected.some((existing) => sameFile(existing, file))) {
                selected.push(file);
            }
        });
        // showToast is compareSelection.js's (loaded on every page, before this script) —
        // the same "one shared, transient message" this project already uses everywhere
        // instead of a browser-blocking alert().
        if (rejected.length && invalidFileMessage && typeof showToast === 'function') {
            showToast(invalidFileMessage.replace('{{name}}', rejected.join(', ')));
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
