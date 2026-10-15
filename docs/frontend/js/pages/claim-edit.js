// claim-edit.js — Delete -> the inline "Delete this claim?" bar, Cancel -> back, as on the live
// edit form (views/partials/claim-delete.ejs). "Yes, delete" is a link to claims-list.html — the
// live POST redirects to /claims; this sample page removes nothing.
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
