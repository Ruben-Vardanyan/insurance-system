// company-detail.js — the company page and its review states (company-detail-*.html).
// The live page (public/js/pages/company-detail.js) also saves and deletes reviews with
// fetch() and swaps the result in without a reload; this static set has no server, so its
// review forms are plain GETs that open the matching state page instead.
//
// What IS mirrored: once a customer has reviewed the company, their review is shown
// read-only and the (prefilled) form is rendered hidden. Edit Review swaps the two;
// Cancel swaps them back and resets the form to the saved review.
(function () {
    const view = document.getElementById('myReviewView');
    const formWrap = document.getElementById('reviewFormWrap');
    const editToggle = document.getElementById('reviewEditToggle');
    const editCancel = document.getElementById('reviewEditCancel');
    const form = document.getElementById('reviewForm');

    if (!view || !formWrap || !editToggle || !editCancel || !form) return;

    editToggle.addEventListener('click', () => {
        view.hidden = true;
        formWrap.hidden = false;
        // Focus the checked star, so keyboard users land in the form they just opened.
        const checked = form.querySelector('input[name="stars"]:checked');
        if (checked) checked.focus();
    });

    editCancel.addEventListener('click', () => {
        form.reset();
        formWrap.hidden = true;
        view.hidden = false;
        editToggle.focus();
    });
})();
