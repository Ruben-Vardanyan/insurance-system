// purchased-policy.js
//
// Ownership and eligibility (canCancel — a future payment must actually exist) are
// re-checked server-side — this only toggles the inline "are you sure" state
// .pp-cancel-confirm renders, same mechanics as claim-detail.js's claim-delete toggle, so
// Cancel Policy never needs a browser confirm() popup.

(function () {
    const toggle = document.getElementById('policyCancelToggle');
    const dismiss = document.getElementById('policyCancelDismiss');
    const confirmBox = document.getElementById('policyCancelConfirm');

    if (!toggle || !dismiss || !confirmBox) return;

    toggle.addEventListener('click', () => {
        toggle.hidden = true;
        confirmBox.hidden = false;
    });
    dismiss.addEventListener('click', () => {
        confirmBox.hidden = true;
        toggle.hidden = false;
    });
})();
