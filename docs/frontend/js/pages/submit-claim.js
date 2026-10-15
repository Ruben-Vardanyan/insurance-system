// submit-claim.js — the claim form's file picker, a copy of the live app's
// public/js/pages/submit-claim.js (the file part):
//   - pick files by clicking the box (it is the input's <label>) or by dropping them on it;
//   - each pick ADDS to the selection — the same file twice is kept once — up to 10 files
//     (utils/claimLimits.js MAX_CLAIM_DOCUMENTS), the rest refused with a message under the list.
//     On the edit form (claim-edit.html) the already-uploaded files still kept count too;
//   - a file whose extension isn't an accepted type is refused with a toast;
//   - each file gets a row: a real thumbnail for an image, an icon otherwise, its name, type and
//     size, and Remove.
// Nothing is uploaded — this demo has no server; the files only live in this page until it is
// left. (The live server then checks every file by its actual bytes; this list can only look
// at names, which is why it's a convenience, not a check.)
(function () {
	const {t} = window.I18n;
	const fileInput = document.getElementById('files');
	const fileList = document.getElementById('fileList');
	const dropzone = document.querySelector('.dropzone');
	const fileListError = document.getElementById('fileListError');
	if (!fileInput || !fileList) return;

	const MAX_FILES = 10;

	// Edit form only: the already-uploaded rows not marked for removal (js/pages/claim-edit.js).
	function existingKeptCount() {
		return document.querySelectorAll('.existing-file-remove-input:not(:checked)').length;
	}
	// controllers/claimController.js's DOCUMENT_MIME_TYPES keys, plus jpeg / mov.
	const ALLOWED_EXTENSIONS = new Set([
		'jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'pdf', 'docx', 'xlsx', 'txt',
		'mp3', 'wav', 'ogg', 'mp4', 'mov', 'webm',
	]);

	function fileExtension(name) {
		const dot = name.lastIndexOf('.');
		return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
	}

	// The input's FileList is read-only and a new pick REPLACES it, so the selection is kept
	// here and written back onto the input through a DataTransfer.
	let selected = [];

	// One object URL per picked image, so its row shows the picture itself; revoked as soon as
	// the file leaves the selection.
	const previewUrls = new Map();

	function previewUrlFor(file) {
		if (!previewUrls.has(file)) previewUrls.set(file, URL.createObjectURL(file));
		return previewUrls.get(file);
	}

	function releasePreviewUrl(file) {
		const url = previewUrls.get(file);
		if (url) {
			URL.revokeObjectURL(url);
			previewUrls.delete(file);
		}
	}

	const sameFile = (a, b) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;

	// utils/format.js splitFilenameExt: only the base may be cut short (CSS ellipsis), never the
	// extension.
	function splitFilenameExt(name) {
		const dot = name.lastIndexOf('.');
		if (dot <= 0 || dot === name.length - 1) return {base: name, ext: ''};
		return {base: name.slice(0, dot), ext: name.slice(dot)};
	}

	// utils/icons.js fileTypeCategory — from the browser's guess at the type, cosmetic only.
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

	// Scaled to the size, so a short text note isn't "0.0MB".
	function formatFileSize(bytes) {
		if (bytes < 1024) return `${bytes}B`;
		if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
		return `${(bytes / 1024 / 1024).toFixed(2)}MB`;
	}

	function toast(message) {
		let el = document.querySelector('.compare-toast');
		if (!el) {
			el = document.createElement('div');
			el.className = 'compare-toast';
			el.setAttribute('role', 'status');
			document.body.appendChild(el);
		}
		el.textContent = message;
		el.classList.add('show');
		clearTimeout(toast.timer);
		toast.timer = setTimeout(() => el.classList.remove('show'), 3000);
	}

	function syncInput() {
		const dt = new DataTransfer();
		selected.forEach((file) => dt.items.add(file));
		fileInput.files = dt.files;
	}

	function render() {
		const removeLabel = t('claims.new.removeFile');
		fileList.innerHTML = '';
		selected.forEach((file, index) => {
			const row = document.createElement('div');
			row.className = 'file-row';
			row.innerHTML = `
				<div class="file-thumb"></div>
				<div class="file-meta">
					<div class="file-name"><span class="file-name-base"></span><span class="file-name-ext"></span></div>
					<div class="file-sub"></div>
				</div>
				<div class="file-actions">
					<button type="button" class="link-btn file-remove"></button>
				</div>`;
			const category = fileTypeCategory(file.type);
			const thumb = row.querySelector('.file-thumb');
			if (category === 'image') {
				const img = document.createElement('img');
				img.src = previewUrlFor(file);
				img.alt = ''; // the name is right beside it
				thumb.appendChild(img);
			} else {
				thumb.textContent = FILE_TYPE_ICONS[category];
			}
			row.querySelector('.file-name').title = file.name;
			const {base, ext} = splitFilenameExt(file.name);
			row.querySelector('.file-name-base').textContent = base;
			row.querySelector('.file-name-ext').textContent = ext;
			row.querySelector('.file-sub').textContent = `${t(`claims.fileType.${category}`)} · ${formatFileSize(file.size)}`;
			const remove = row.querySelector('.file-remove');
			remove.textContent = removeLabel;
			remove.setAttribute('aria-label', `${removeLabel}: ${file.name}`);
			remove.addEventListener('click', () => {
				releasePreviewUrl(file);
				selected.splice(index, 1);
				fileListError.textContent = '';
				syncInput();
				render();
			});
			fileList.appendChild(row);
		});
	}

	// Merge, don't replace: picking twice (or dropping after picking) adds to the list.
	function addFiles(files) {
		const rejectedType = [];
		let overCount = 0;
		const keptCount = existingKeptCount();
		Array.from(files).forEach((file) => {
			if (!ALLOWED_EXTENSIONS.has(fileExtension(file.name))) {
				rejectedType.push(file.name);
				return;
			}
			if (selected.some((existing) => sameFile(existing, file))) return;
			if (keptCount + selected.length >= MAX_FILES) {
				overCount += 1;
				return;
			}
			selected.push(file);
		});
		if (rejectedType.length) toast(t('claims.new.invalidFileType', {name: rejectedType.join(', ')}));
		fileListError.textContent = overCount > 0 ? t('validation.claimMaxDocuments') : '';
		syncInput();
		render();
	}

	// Cancelling the file dialog fires change with an EMPTY list after the browser has already
	// cleared the input — put the kept selection back instead of losing it.
	fileInput.addEventListener('change', () => {
		if (fileInput.files.length) addFiles(fileInput.files);
		else syncInput();
	});

	// Drag and drop: without preventDefault() the browser would open the dropped file.
	if (!dropzone) return;
	['dragenter', 'dragover'].forEach((type) => {
		dropzone.addEventListener(type, (e) => {
			e.preventDefault();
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
