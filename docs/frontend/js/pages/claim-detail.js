// claim-detail.js — the role-dependent blocks of the (static) claim page, as the live view
// renders them: the Admin Review card only for an admin, Edit/Delete only for the claim's
// owner. An admin opens a customer's claim to review it, so an admin never gets Edit/Delete.
(function () {
	const admin = window.Auth.isAdmin();
	document.querySelectorAll('[data-show="admin"]').forEach((el) => { el.hidden = !admin; });
	document.querySelectorAll('[data-show="owner"]').forEach((el) => { el.hidden = admin; });
})();

// Delete -> the inline "Delete this claim?" bar, Cancel -> back (the live
// public/js/pages/claim-detail.js). "Yes, delete" is a link to claims-list.html — the live
// POST redirects to /claims; this sample page removes nothing.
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
