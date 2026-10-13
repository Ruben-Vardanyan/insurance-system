// claim-detail.js — the role-dependent blocks of the (static) claim page, as the live view
// renders them: the Admin Review card only for an admin, Edit/Delete only for the claim's
// owner. An admin opens a customer's claim to review it, so an admin never gets Edit/Delete.
(function () {
	const admin = window.Auth.isAdmin();
	document.querySelectorAll('[data-show="admin"]').forEach((el) => { el.hidden = !admin; });
	document.querySelectorAll('[data-show="owner"]').forEach((el) => { el.hidden = admin; });
})();
