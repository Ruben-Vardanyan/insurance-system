// admin-company-edit.js — checks the picked logo, then swaps the "current logo" preview to
// it before upload, so the admin sees what they're about to save rather than the old logo
// until the form actually submits. Everything else on this page is a normal form POST.
//
// The check is the profile picture's (js/pages/profile.js): at most 2MB, and an image by
// its own first bytes, never its name or claimed type — the formats the live server
// accepts for a logo (controllers/companyController.js ALLOWED_LOGO_EXTENSIONS, matched by
// utils/fileSignature.js). A refused file is cleared from the input, with the reason under it.
(function () {
	const {t} = window.I18n;
	const input = document.getElementById('logo');
	const tile = document.querySelector('.admin-logo-current .logo-tile');
	const removeCheckbox = document.querySelector('input[name="removeLogo"]');
	const errorEl = document.getElementById('logoError');
	if (!input || !tile) return;

	const MAX_BYTES = 2 * 1024 * 1024; // middleware/uploadLogo.js limits.fileSize
	// The saved logo, put back when a pick is refused — the input is cleared then, so an
	// earlier pick's preview would show a logo that is no longer going to be submitted.
	const savedTile = Array.from(tile.childNodes, (node) => node.cloneNode(true));

	function detectImageType(bytes) {
		const at = (i, ...values) => values.every((v, k) => bytes[i + k] === v);
		if (at(0, 0xFF, 0xD8, 0xFF)) return 'jpg';
		if (at(0, 0x89, 0x50, 0x4E, 0x47)) return 'png';
		if (at(0, 0x47, 0x49, 0x46, 0x38)) return 'gif';
		if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return 'webp';
		if (at(0, 0x42, 0x4D)) return 'bmp';
		return null;
	}

	function showError(key) {
		input.value = '';
		tile.replaceChildren(...savedTile.map((node) => node.cloneNode(true)));
		if (!errorEl) return;
		errorEl.textContent = t(key);
		errorEl.hidden = false;
		input.setAttribute('aria-invalid', 'true');
	}

	function clearError() {
		if (errorEl) errorEl.hidden = true;
		input.removeAttribute('aria-invalid');
	}

	input.addEventListener('change', () => {
		const file = input.files && input.files[0];
		clearError();
		if (!file) return;
		if (file.size > MAX_BYTES) {
			showError('admin.companies.errors.logoTooLarge');
			return;
		}
		file.slice(0, 12).arrayBuffer().then((buf) => {
			if (!detectImageType(new Uint8Array(buf))) {
				showError('admin.companies.errors.logoInvalidType');
				return;
			}
			// Not URL.createObjectURL() — that produces a blob: URL, and this app's CSP
			// (helmet, server.js) sets img-src to 'self' data: only, no blob:. The browser
			// silently refuses to load it, rendering as a broken image with no console error
			// pointing at why. FileReader's data: URL is within the allowed sources.
			const reader = new FileReader();
			reader.onload = () => {
				const img = document.createElement('img');
				img.src = reader.result;
				img.alt = '';
				tile.replaceChildren(img);
			};
			reader.readAsDataURL(file);
			// Picking a new file supersedes "remove the current one" — uncheck it so the
			// two controls can't contradict each other in what's about to be submitted.
			if (removeCheckbox) removeCheckbox.checked = false;
		});
	});
})();

// Arriving at #reviews (the company page's "Moderate reviews" link): jump straight to it.
// html carries scroll-behavior: smooth (base.css), so the browser's own scroll to the fragment
// would otherwise animate down from the top of the page — same as the live
// public/js/pages/admin-company-edit.js.
(function () {
	if (location.hash !== '#reviews') return;
	const target = document.getElementById('reviews');
	if (target) target.scrollIntoView({block: 'start', behavior: 'instant'});
})();
