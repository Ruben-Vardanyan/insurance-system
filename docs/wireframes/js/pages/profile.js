// profile.js — the profile page and its picture states (profile*.html).
// Mirrors the live page's script (public/js/pages/profile.js), minus the server: the
// picture forms here are static GETs that open the next state page — Save opens
// profile-picture.html, Yes, remove opens profile.html.
//
//   1. the edit-badge menu (a native <details>) closes on an outside click, on Escape, and
//      once one of its items is used;
//   2. picking a file opens the "New profile picture" modal with a preview and
//      Save / Cancel — the page's own picture doesn't change until it's saved;
//   3. Remove picture opens a modal that asks first;
//   4. while a modal is open the page behind it doesn't scroll (body, never html — see
//      CLAUDE.md);
//   5. wireframe only: a <dialog data-open-on-load> is opened as a modal on load, so the
//      state pages (profile-picture-preview.html, profile-picture-remove.html) show it.
(function () {
    const input = document.getElementById('avatarInput');
    const previewDialog = document.getElementById('avatarPreviewDialog');
    const previewImg = document.getElementById('avatarPreviewImg');
    const save = document.getElementById('avatarSave');
    if (!input || !previewDialog || !previewImg || !save) return;
    if (typeof previewDialog.showModal !== 'function') return;

    const menu = document.getElementById('avatarMenu');
    const removeAsk = document.getElementById('avatarRemoveAsk');
    const removeDialog = document.getElementById('avatarRemoveDialog');
    let submitting = false;

    function closeMenu() {
        if (menu) menu.open = false;
    }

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

    [previewDialog, removeDialog].forEach((dialog) => {
        if (!dialog) return;
        dialog.addEventListener('close', unlockScroll);
        dialog.querySelectorAll('[data-dialog-close]').forEach((btn) => {
            btn.addEventListener('click', () => dialog.close());
        });
        dialog.addEventListener('click', (event) => {
            if (event.target === dialog) dialog.close();
        });
    });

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
        menu.querySelector('label').addEventListener('click', () => setTimeout(closeMenu, 0));
    }

    input.addEventListener('change', () => {
        const file = input.files && input.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            previewImg.src = reader.result;
            showModal(previewDialog);
            save.focus();
        };
        reader.readAsDataURL(file);
    });
    save.addEventListener('click', () => { submitting = true; });
    previewDialog.addEventListener('close', () => {
        if (!submitting) input.value = '';
    });

    if (removeAsk && removeDialog) {
        removeAsk.addEventListener('click', (event) => {
            event.preventDefault();
            closeMenu();
            showModal(removeDialog);
            removeDialog.querySelector('[data-dialog-close]').focus();
        });
    }

    // Wireframe only: show a state page's modal — as it looks after the click that opens it
    // on the live site. Focusing a button on page load (no click yet) makes the browser
    // treat it as keyboard focus and draw the focus ring, which a mouse user never sees
    // there; so the button showModal() focuses is blurred again. Tab still moves into the
    // modal's buttons, ring and all, exactly as on the site.
    document.querySelectorAll('dialog[data-open-on-load]').forEach((dialog) => {
        showModal(dialog);
        if (document.activeElement && dialog.contains(document.activeElement)) {
            document.activeElement.blur();
        }
    });
})();
