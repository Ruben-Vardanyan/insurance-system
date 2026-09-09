// submit-claim.js
//
// Two small, independent behaviors. Everything that matters (file type/size validation,
// ownership of the selected policy) is re-checked server-side in controllers/claimController.js
// — nothing here is a security boundary, both are display-only conveniences.

(function () {
    // 1. Swap the "Related Policy" facts panel to match whichever radio is checked.
    // Each radio carries its policy's facts as data-* attributes (rendered server-side in
    // views/submit-claim.ejs), so this only ever copies text — it never formats a number
    // or a date itself.
    const radios = document.querySelectorAll('input[name="purchasedPolicyId"]');
    const factsPanel = document.querySelector('.rp-facts');

    if (radios.length && factsPanel) {
        // data-policy-number -> radio.dataset.policyNumber (the DOM camelCases these for
        // us), which is exactly the key each panel span is tagged with via data-fact.
        const FACTS = ['policyNumber', 'status', 'maxCoverage', 'validUntil'];

        radios.forEach((radio) => {
            radio.addEventListener('change', () => {
                if (!radio.checked) return;
                FACTS.forEach((fact) => {
                    const target = factsPanel.querySelector(`[data-fact="${fact}"]`);
                    if (target) {
                        target.textContent = radio.dataset[fact];
                    }
                });
            });
        });
    }

    // 2. Show the names of files chosen in the dropzone. The input stays hidden (styled
    // via its <label>), so without this the user gets no feedback that anything was
    // selected at all.
    const fileInput = document.getElementById('files');
    const fileList = document.getElementById('fileList');

    if (fileInput && fileList) {
        fileInput.addEventListener('change', () => {
            fileList.innerHTML = '';
            Array.from(fileInput.files).forEach((file) => {
                const row = document.createElement('div');
                row.className = 'file-row';
                row.innerHTML = `
                    <div class="file-thumb">📄</div>
                    <div class="file-meta">
                        <div class="file-name"></div>
                        <div class="file-sub"></div>
                    </div>
                `;
                row.querySelector('.file-name').textContent = file.name;
                row.querySelector('.file-sub').textContent = `${(file.size / 1024 / 1024).toFixed(1)}MB`;
                fileList.appendChild(row);
            });
        });
    }
})();
