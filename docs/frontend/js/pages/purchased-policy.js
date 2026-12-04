// purchased-policy.js — Cancel Policy, as on the live page (public/js/pages/purchased-policy.js):
// the button swaps for the inline "Cancel this policy?" bar; Keep Policy swaps back. "Yes, cancel"
// then shows what the live POST /my-policies/:id/cancel redirects back to: the "Cancelled —
// coverage ends …" note in the header, the End Date pulled in to the paid-through date (the
// live cancel sets end_date to it), no Next Instalment band (nothing more is due) and no
// Cancel Policy card. A sample page, so nothing is saved — a reload shows the policy active again.
(function () {
	const toggle = document.getElementById('policyCancelToggle');
	const dismiss = document.getElementById('policyCancelDismiss');
	const confirmBox = document.getElementById('policyCancelConfirm');
	const yes = document.getElementById('policyCancelYes');
	if (!toggle || !dismiss || !confirmBox || !yes) return;

	toggle.addEventListener('click', () => {
		toggle.hidden = true;
		confirmBox.hidden = false;
		dismiss.focus();
	});
	dismiss.addEventListener('click', () => {
		confirmBox.hidden = true;
		toggle.hidden = false;
		toggle.focus();
	});
	yes.addEventListener('click', () => {
		document.getElementById('policyCancelledNote').hidden = false;
		// Coverage now ends on the date already paid for — the sample's next due date.
		const end = document.getElementById('policyEndDate');
		if (end) end.textContent = window.I18n.formatDate(new Date(2026, 8, 20));
		const due = document.getElementById('policyDueBand');
		if (due) due.hidden = true;
		document.getElementById('policyCancelCard').hidden = true;
		window.scrollTo({top: 0, behavior: 'instant'});
	});
})();
