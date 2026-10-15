// profile.js — the Profile page: the user's own data, saved in localStorage through
// window.Profile (js/store.js). The browser-side version of the live app's
// controllers/profileController.js (three forms) and avatarController.js (the picture):
//   1. Basic Information, Notification Preferences and Change Password each save on submit,
//      with the live validators' messages under the fields, then a short "Saved" toast.
//   2. The profile picture (Task 16): the edit badge opens a Change / Remove menu (or, with no
//      picture, the file picker). A picked file is checked by its bytes (JPG/PNG/GIF/WebP,
//      at most 2 MB), shown in a preview modal, and on Save re-encoded to a 256×256 WebP —
//      what sharp does on the server (utils/avatar.js), which also drops the photo's camera
//      and GPS metadata. Remove asks first in its own modal.
// Loaded before js/main.js, so the rows rendered here get main.js's toggle and
// password-eye handlers and its data-i18n pass.
(function () {
	const {t, escapeHtml: esc} = window.I18n;
	if (!window.Auth.currentUser()) return; // guard.js is already redirecting to login

	// ---------------------------------------------------------------- shared helpers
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

	function clearErrors(form) {
		form.querySelectorAll('.field-error').forEach((p) => p.remove());
		form.querySelectorAll('[aria-invalid]').forEach((i) => i.removeAttribute('aria-invalid'));
	}

	// errors: { fieldName: 'validation.key' } — one message under each field, focus on the first.
	function showErrors(form, errors) {
		let first = null;
		Object.keys(errors).forEach((name) => {
			const input = form.elements[name];
			if (!input) return;
			const p = document.createElement('p');
			p.className = 'field-error';
			p.textContent = t(errors[name]);
			input.closest('.field').appendChild(p);
			input.setAttribute('aria-invalid', 'true');
			if (!first) first = input;
		});
		if (first) first.focus();
	}

	const initial = (user) => (user.first_name || user.email || '?').trim().charAt(0).toUpperCase();

	// ---------------------------------------------------------------- the hero
	const nameEl = document.getElementById('profName');
	const contactEl = document.getElementById('profContact');
	const avatarWrap = document.getElementById('avatarWrap');
	const avatarError = document.getElementById('avatarError');
	const input = document.getElementById('avatarInput');
	const EDIT_ICON = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';

	// The same branches profile.ejs renders: with a picture, the badge is a <details> menu;
	// without one, it is a <label> for the file input.
	function renderHero() {
		const user = window.Auth.currentUser();
		nameEl.textContent = `${user.first_name} ${user.last_name}`;
		contactEl.innerHTML = `<span class="prof-contact-item">${esc(user.email)}</span>`
			+ (user.phone ? `<span class="prof-contact-sep" aria-hidden="true"> · </span><span class="prof-contact-item">${esc(user.phone)}</span>` : '');

		const photo = user.avatar;
		input.setAttribute('aria-label', t(photo ? 'profile.avatar.change' : 'profile.avatar.upload'));
		avatarWrap.innerHTML = `
			<span class="prof-avatar${photo ? ' has-photo' : ''}" id="profAvatar">${photo
				? `<img src="${esc(photo)}" alt="${esc(t('profile.avatar.alt'))}" width="104" height="104">`
				: `<span>${esc(initial(user))}</span>`}</span>
			${photo ? `
			<details class="prof-avatar-menu" id="avatarMenu">
				<summary class="prof-avatar-edit" aria-label="${esc(t('profile.avatar.edit'))}" title="${esc(t('profile.avatar.edit'))}">${EDIT_ICON}</summary>
				<div class="user-menu-panel prof-avatar-panel" role="menu">
					<label role="menuitem" for="avatarInput">${esc(t('profile.avatar.change'))}</label>
					<button role="menuitem" class="user-menu-danger" type="button" id="avatarRemoveAsk">${esc(t('profile.avatar.remove'))}</button>
				</div>
			</details>` : `
			<label class="prof-avatar-edit" for="avatarInput" title="${esc(t('profile.avatar.upload'))}">${EDIT_ICON}</label>`}`;
		document.getElementById('avatarRemoveImg').src = photo || '';
		wireMenu();
	}

	// The nav's avatar button too, so a new picture or name shows there at once (the live
	// app re-renders the whole page after a save; here only the parts that changed).
	function refreshNavAvatar() {
		const user = window.Auth.currentUser();
		document.querySelectorAll('.user-menu > .avatar').forEach((btn) => {
			btn.classList.toggle('has-photo', !!user.avatar);
			btn.innerHTML = user.avatar ? `<img src="${esc(user.avatar)}" alt="" width="40" height="40">` : esc(initial(user));
		});
	}

	// ---------------------------------------------------------------- picture: menu + modals
	const previewDialog = document.getElementById('avatarPreviewDialog');
	const previewImg = document.getElementById('avatarPreviewImg');
	const saveBtn = document.getElementById('avatarSave');
	const removeDialog = document.getElementById('avatarRemoveDialog');
	const removeYes = document.getElementById('avatarRemoveYes');

	const closeMenu = () => {
		const menu = document.getElementById('avatarMenu');
		if (menu) menu.open = false;
	};

	// Re-wired after every renderHero(): the menu is rebuilt with the hero.
	function wireMenu() {
		const menu = document.getElementById('avatarMenu');
		if (!menu) return;
		// "Change picture" is a <label> for the file input: let it open the picker, then fold the menu.
		menu.querySelector('label').addEventListener('click', () => setTimeout(closeMenu, 0));
		document.getElementById('avatarRemoveAsk').addEventListener('click', () => {
			closeMenu();
			showModal(removeDialog);
			// Cancel first: the safe choice is the one Enter would press.
			removeDialog.querySelector('[data-dialog-close]').focus();
		});
	}
	document.addEventListener('click', (event) => {
		const menu = document.getElementById('avatarMenu');
		if (menu && menu.open && !menu.contains(event.target)) closeMenu();
	});
	document.addEventListener('keydown', (event) => {
		const menu = document.getElementById('avatarMenu');
		if (event.key === 'Escape' && menu && menu.open) {
			closeMenu();
			menu.querySelector('summary').focus();
		}
	});

	// Scroll lock while a modal is open — same mechanics as the live public/js/pages/profile.js:
	// overflow:hidden on body (never html), touchmove outside the modal blocked, and body padded
	// by the scrollbar's width so the page doesn't shift sideways.
	let openModal = null;
	const blockTouchScroll = (event) => {
		if (!openModal || !openModal.contains(event.target)) event.preventDefault();
	};

	function showModal(dialog) {
		const scrollbar = window.innerWidth - document.documentElement.clientWidth;
		if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`;
		document.body.classList.add('prof-modal-open');
		document.addEventListener('touchmove', blockTouchScroll, {passive: false});
		openModal = dialog;
		dialog.showModal();
	}

	function unlockScroll() {
		openModal = null;
		document.body.classList.remove('prof-modal-open');
		document.body.style.paddingRight = '';
		document.removeEventListener('touchmove', blockTouchScroll, {passive: false});
	}

	[previewDialog, removeDialog].forEach((dialog) => {
		dialog.addEventListener('close', unlockScroll);
		dialog.querySelectorAll('[data-dialog-close]').forEach((btn) => btn.addEventListener('click', () => dialog.close()));
		// A click on the dimmed backdrop is a click on the <dialog> itself.
		dialog.addEventListener('click', (event) => {
			if (event.target === dialog) dialog.close();
		});
	});

	// ---------------------------------------------------------------- picture: checks + re-encode
	const MAX_BYTES = 2 * 1024 * 1024; // utils/avatar.js AVATAR_MAX_BYTES
	const SIZE = 256;

	// The type by the file's own first bytes, never its name or claimed type — the same
	// signatures utils/fileSignature.js checks (restricted to the four picture formats).
	function detectImageType(bytes) {
		const at = (i, ...values) => values.every((v, k) => bytes[i + k] === v);
		if (at(0, 0xFF, 0xD8, 0xFF)) return 'jpg';
		if (at(0, 0x89, 0x50, 0x4E, 0x47)) return 'png';
		if (at(0, 0x47, 0x49, 0x46, 0x38)) return 'gif';
		if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return 'webp';
		return null;
	}

	function showAvatarError(key) {
		avatarError.textContent = t(key);
		avatarError.hidden = false;
	}

	// Centre-crop to a square and draw at 256×256 — sharp's resize(256, 256, {fit: 'cover'}).
	// Drawing through a canvas also drops the original's metadata (camera, GPS position) —
	// the only thing the browser adds back is its standard sRGB colour profile.
	function reencode(dataUrl) {
		return new Promise((resolve, reject) => {
			const img = new Image();
			img.onload = () => {
				const side = Math.min(img.naturalWidth, img.naturalHeight);
				const canvas = document.createElement('canvas');
				canvas.width = SIZE;
				canvas.height = SIZE;
				canvas.getContext('2d').drawImage(img,
					(img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, SIZE, SIZE);
				resolve(canvas.toDataURL('image/webp', 0.82));
			};
			img.onerror = reject;
			img.src = dataUrl;
		});
	}

	let pending = null; // the re-encoded picture waiting in the preview modal

	input.addEventListener('change', () => {
		const file = input.files && input.files[0];
		avatarError.hidden = true;
		if (!file) return;
		if (file.size > MAX_BYTES) {
			input.value = '';
			showAvatarError('profile.avatar.errors.tooLarge');
			return;
		}
		file.slice(0, 12).arrayBuffer().then((buf) => {
			if (!detectImageType(new Uint8Array(buf))) throw new Error('type');
			return new Promise((resolve) => {
				const reader = new FileReader();
				reader.onload = () => resolve(reader.result);
				reader.readAsDataURL(file);
			});
		}).then(reencode).then((dataUrl) => {
			pending = dataUrl;
			previewImg.src = dataUrl;
			showModal(previewDialog);
			saveBtn.focus();
		}).catch(() => {
			input.value = '';
			showAvatarError('profile.avatar.errors.invalidType');
		});
	});

	saveBtn.addEventListener('click', () => {
		if (!pending) return;
		window.Profile.setAvatar(pending);
		pending = null;
		previewDialog.close();
		renderHero();
		refreshNavAvatar();
	});
	// However the preview closes without saving, forget the picked file, so picking the same
	// one again still fires `change`.
	previewDialog.addEventListener('close', () => {
		pending = null;
		input.value = '';
		previewImg.removeAttribute('src');
	});

	removeYes.addEventListener('click', () => {
		window.Profile.setAvatar(null);
		removeDialog.close();
		renderHero();
		refreshNavAvatar();
	});

	// ---------------------------------------------------------------- Basic Information
	const profileForm = document.getElementById('profileForm');

	function fillProfileForm() {
		const user = window.Auth.currentUser();
		const set = (name, value) => { profileForm.elements[name].value = value || ''; };
		set('firstName', user.first_name);
		set('lastName', user.last_name);
		set('email', user.email);
		set('phone', user.phone);
		set('country', user.country);
		set('city', user.city);
		set('address', user.address);
		set('idDocumentNumber', user.id_document_number);
	}

	profileForm.addEventListener('submit', (e) => {
		e.preventDefault();
		clearErrors(profileForm);
		const values = Object.fromEntries(new FormData(profileForm));
		const result = window.Profile.update(values);
		if (result.errors) {
			showErrors(profileForm, result.errors);
			return;
		}
		fillProfileForm();
		renderHero();
		refreshNavAvatar();
		toast(t('profile.saved'));
	});

	// ---------------------------------------------------------------- Notification Preferences
	const preferencesForm = document.getElementById('preferencesForm');
	document.getElementById('prefRows').innerHTML = window.Profile.preferences().map((pref) => `
		<div class="pref-row">
			<div class="pref-text">
				<div class="pref-t" data-i18n="profile.preferences.${pref.key}.title"></div>
				<div class="pref-d" data-i18n="profile.preferences.${pref.key}.description"></div>
			</div>
			<button type="button" class="toggle ${pref.on ? 'on' : 'off'}" data-pref-input="pref-${pref.key}"
					data-i18n-attr="aria-label:profile.preferences.${pref.key}.title"></button>
			<input type="checkbox" id="pref-${pref.key}" name="${pref.key}"${pref.on ? ' checked' : ''} hidden>
		</div>`).join('');

	preferencesForm.addEventListener('submit', (e) => {
		e.preventDefault();
		const values = {};
		window.Profile.PREFERENCE_DEFS.forEach((d) => { values[d.key] = preferencesForm.elements[d.key].checked; });
		window.Profile.savePreferences(values);
		toast(t('profile.saved'));
	});

	// ---------------------------------------------------------------- Change Password
	const passwordForm = document.getElementById('passwordForm');
	passwordForm.addEventListener('submit', (e) => {
		e.preventDefault();
		clearErrors(passwordForm);
		const result = window.Profile.changePassword(Object.fromEntries(new FormData(passwordForm)));
		if (result.errors) {
			showErrors(passwordForm, result.errors);
			return;
		}
		passwordForm.reset();
		toast(t('profile.passwordChanged'));
	});

	renderHero();
	fillProfileForm();
})();
