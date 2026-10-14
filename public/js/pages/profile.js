// profile.js
// Server-rendered, plain POST forms — no client-side work needed beyond the global .toggle
// handler in main.js, except for the profile picture (Task 16) below. The stale "Provide
// accurate information about the incident." subtitle bug this file used to flag is fixed
// (CLAUDE.md's first open design question, resolved in Task 10).

// Profile picture. All progressive enhancement over plain forms:
//   1. the edit-badge menu (a native <details>) closes on an outside click, on Escape, and
//      once one of its items is used;
//   2. picking a file opens a modal with a preview and Save / Cancel — the picture on the
//      page doesn't change until it's saved;
//   3. Remove picture opens a modal that asks first.
// Without JS, Save shows under the contact line (a <noscript> in profile.ejs) and Remove
// removes directly. With JS but no <dialog> support, picking a file uploads it at once. Nothing here is a check — the server checks the real
// bytes and re-encodes them (utils/avatar.js).
(function () {
    const input = document.getElementById('avatarInput');
    const previewDialog = document.getElementById('avatarPreviewDialog');
    const previewImg = document.getElementById('avatarPreviewImg');
    const save = document.getElementById('avatarSave');
    if (!input || !previewDialog || !previewImg || !save) return;
    if (typeof previewDialog.showModal !== 'function') {
        // No <dialog> (a very old browser): no preview to confirm in, so upload on pick.
        input.addEventListener('change', () => { if (input.files.length) input.form.submit(); });
        return;
    }

    const menu = document.getElementById('avatarMenu');
    const removeAsk = document.getElementById('avatarRemoveAsk');
    const removeDialog = document.getElementById('avatarRemoveDialog');
    let submitting = false;

    function closeMenu() {
        if (menu) menu.open = false;
    }

    // Scroll lock while a modal is open — same mechanics as main.js's mobile drawer:
    // body overflow:hidden stops wheel, scrollbar and keyboard scrolling; a finger drag
    // on a phone still scrolls the page behind, so touchmove outside the modal is blocked
    // too (passive:false, or preventDefault is ignored). Hiding the scrollbar would shift
    // the page sideways by its width on desktop, so body is padded by exactly that much.
    let openModal = null;
    const blockTouchScroll = (event) => {
        if (!openModal || !openModal.contains(event.target)) event.preventDefault();
    };
    function showModal(dialog) {
        const scrollbar = window.innerWidth - document.documentElement.clientWidth;
        if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`;
        document.body.classList.add('prof-modal-open');
        document.addEventListener('touchmove', blockTouchScroll, { passive: false });
        openModal = dialog;
        dialog.showModal();
    }
    function unlockScroll() {
        openModal = null;
        document.body.classList.remove('prof-modal-open');
        document.body.style.paddingRight = '';
        document.removeEventListener('touchmove', blockTouchScroll, { passive: false });
    }

    // Every modal: its Cancel closes it, and so does a click on the dimmed backdrop (a
    // click whose target is the <dialog> itself, i.e. outside its content box).
    [previewDialog, removeDialog].forEach((dialog) => {
        if (!dialog) return;
        // However it closes — Cancel, Escape, the backdrop — the page scrolls again.
        dialog.addEventListener('close', unlockScroll);
        dialog.querySelectorAll('[data-dialog-close]').forEach((btn) => {
            btn.addEventListener('click', () => dialog.close());
        });
        dialog.addEventListener('click', (event) => {
            if (event.target === dialog) dialog.close();
        });
    });

    // 1. menu
    if (menu) {
        document.addEventListener('click', (event) => {
            if (menu.open && !menu.contains(event.target)) closeMenu();
        });
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && menu.open) {
                closeMenu();
                menu.querySelector('summary').focus();
            }
        });
        // "Change picture" is a <label> for the file input: let it open the picker, then
        // fold the menu away.
        menu.querySelector('label').addEventListener('click', () => setTimeout(closeMenu, 0));
    }

    // 2. new picture -> preview modal
    input.addEventListener('change', () => {
        const file = input.files && input.files[0];
        if (!file) return;
        // Not URL.createObjectURL(): that makes a blob: URL, and this app's CSP allows
        // img-src 'self' data: only (same reason as admin-company-edit.js's logo preview).
        const reader = new FileReader();
        reader.onload = () => {
            previewImg.src = reader.result;
            showModal(previewDialog);
            save.focus();
        };
        reader.readAsDataURL(file);
    });
    save.addEventListener('click', () => {
        submitting = true;
        // the form submits normally; stop a second click sending it twice
        setTimeout(() => { save.disabled = true; }, 0);
    });
    // However the preview modal closes without saving (Cancel, Escape, backdrop), forget
    // the picked file, so picking the same one again still fires `change`.
    previewDialog.addEventListener('close', () => {
        if (!submitting) {
            input.value = '';
            previewImg.removeAttribute('src');
        }
    });

    // 3. remove -> confirmation modal
    if (removeAsk && removeDialog) {
        removeAsk.addEventListener('click', (event) => {
            event.preventDefault();
            closeMenu();
            showModal(removeDialog);
            // Cancel first: the safe choice is the one Enter would press.
            removeDialog.querySelector('[data-dialog-close]').focus();
        });
    }
})();
