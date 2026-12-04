// claim-edit.js — the edit form's own parts, as in the live public/js/pages/submit-claim.js
// (picking, dropping and removing NEW files is js/pages/submit-claim.js, loaded before this):
//   - Remove on an already-uploaded file hides its row and ticks its hidden checkbox;
//   - Update with any of them removed asks once more first ("cannot be undone");
//   - Delete -> the inline "Delete this claim?" bar, Cancel -> back (views/partials/claim-delete.ejs).
// "Yes, update" goes on to claim-detail.html and "Yes, delete" to claims-list.html, as the live
// redirects do; this sample page removes nothing.

// Already-uploaded rows: one click hides the row, the same feel as removing a new pick. The
// row is hidden rather than deleted so its (now ticked) checkbox stays in the form — that is
// what the live server reads.
document.querySelectorAll('.existing-file-remove').forEach((button) => {
	button.addEventListener('click', () => {
		const row = button.closest('.file-row');
		const checkbox = row.querySelector('.existing-file-remove-input');
		if (checkbox) checkbox.checked = true;
		row.hidden = true;
		// Freeing up a slot always resolves the "too many files" message.
		const fileListError = document.getElementById('fileListError');
		if (fileListError) fileListError.textContent = '';
	});
});

// Updating with an already-uploaded file removed is permanent, so the submit is stopped once and
// the confirm bar takes the actions row's place; "Yes, update" then submits for real.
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
		if (!form.querySelector('.existing-file-remove-input:checked')) return;
		e.preventDefault();
		actions.hidden = true;
		confirmBox.hidden = false;
		cancelBtn.focus();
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

(function () {
	const toggle = document.getElementById('claimDeleteToggle');
	const cancel = document.getElementById('claimDeleteCancel');
	const confirmBox = document.getElementById('claimDeleteConfirm');
	if (!toggle || !cancel || !confirmBox) return;

	toggle.addEventListener('click', () => {
		toggle.hidden = true;
		confirmBox.hidden = false;
		cancel.focus();
	});
	cancel.addEventListener('click', () => {
		confirmBox.hidden = true;
		toggle.hidden = false;
		toggle.focus();
	});
})();
