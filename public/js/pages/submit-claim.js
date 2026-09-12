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
                <div class="file-thumb">📄</div>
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
            // file.name is whatever the OS file picker/drag gave it — not sanitized, so it
            // goes in via .title/.textContent, never interpolated into the innerHTML above.
            row.querySelector('.file-name').title = file.name;
            const { base, ext } = splitFilenameExt(file.name);
            row.querySelector('.file-name-base').textContent = base;
            row.querySelector('.file-name-ext').textContent = ext;
            row.querySelector('.file-sub').textContent = `${(file.size / 1024 / 1024).toFixed(1)}MB`;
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
        Array.from(files).forEach((file) => {
            if (!selected.some((existing) => sameFile(existing, file))) {
                selected.push(file);
            }
        });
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
