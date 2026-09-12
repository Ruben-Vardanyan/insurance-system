// claim-detail.js
//
// Everything that matters (ownership, the D41 edit/delete window) is re-checked
// server-side — this only toggles the inline "are you sure" state views/partials/
// claim-delete.ejs renders, so Delete never needs a browser confirm() popup.

(function () {
    const toggle = document.getElementById('claimDeleteToggle');
    const cancel = document.getElementById('claimDeleteCancel');
    const confirmBox = document.getElementById('claimDeleteConfirm');

    if (!toggle || !cancel || !confirmBox) return;

    toggle.addEventListener('click', () => {
        toggle.hidden = true;
        confirmBox.hidden = false;
    });
    cancel.addEventListener('click', () => {
        confirmBox.hidden = true;
        toggle.hidden = false;
    });
})();
