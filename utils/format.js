// Display formatting for catalog pages. Pure functions: controllers call these and
// pass finished strings to the views, the same way routes/pages.js already hands
// pre-formatted values to its templates. Keeps the EJS free of arithmetic.

// The app's internal locale codes are not all valid BCP-47 tags: 'am' is the project's
// code for Armenian, but the real tag is 'hy' ('am' is Amharic) — see middleware/i18n.js.
// Intl needs the real tags, so the mapping lives here rather than being assumed.
const LOCALE_TAGS = { am: 'hy-AM', en: 'en-US', ru: 'ru-RU' };

// U+058F ARMENIAN DRAM SIGN. Written as an escape, not the literal glyph, so it survives
// any tool between here and the page that is not UTF-8 clean.
const DRAM = '֏';

// U+00A0 NO-BREAK SPACE, between the amount and the dram sign.
//
// Intl already groups the digits with NBSP in the am/ru locales ("16 380 000"), so the
// ONLY breakable point in a formatted amount was the plain space before the symbol —
// which is exactly where a narrow column broke, leaving "֏" stranded alone on the next
// line. A currency symbol parted from its number is wrong everywhere it can happen, so
// this is fixed here at the source rather than with a nowrap rule on the one row that
// showed it.
const NBSP = ' ';

const MILLION = 1000000;

function numberFormatter(locale) {
    return new Intl.NumberFormat(LOCALE_TAGS[locale] || LOCALE_TAGS.am, {
        maximumFractionDigits: 0,
    });
}

// DECIMAL columns come back from mysql2 as strings, so everything is coerced first.
function formatAmd(amount, locale) {
    return `${numberFormatter(locale).format(Number(amount))}${NBSP}${DRAM}`;
}

// Card stats have no room for "5,000,000 ֏", so millions are abbreviated: 5M / 15M / 80M.
// The suffix is translated ('M' / 'մլն' / 'млн'), hence the t function — passed in rather
// than imported so this module stays pure and independent of any request.
function formatCoverage(amount, locale, t) {
    const value = Number(amount);
    if (value < MILLION) {
        return formatAmd(value, locale);
    }
    const millions = numberFormatter(locale).format(value / MILLION);
    return `${millions}${t('policy.millionSuffix')}${NBSP}${DRAM}`;
}

// "30–365 days". An en dash, matching the wireframes.
function formatDurationRange(minDays, maxDays, locale, t) {
    const format = numberFormatter(locale);
    return `${format.format(Number(minDays))}–${format.format(Number(maxDays))} ${t('policy.daysShort')}`;
}

// "March 15, 2026" / "15 մարտի, 2026" / "15 марта 2026 г." — long month + day + year, the
// same shape every checkout/confirmation date uses. Accepts a Date or anything Date()
// parses (MySQL DATE columns come back from mysql2 as JS Date objects already).
function formatDate(date, locale) {
    return new Intl.DateTimeFormat(LOCALE_TAGS[locale] || LOCALE_TAGS.am, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    }).format(new Date(date));
}

// "Screenshot_2026-09-12-01-36-30-287_com.brave.browser.jpg" -> { base: "…browser",
// ext: ".jpg" }. A long filename has no natural break point for the browser to wrap on, so
// left unbounded it forces its row (and once inside a flex/grid layout, the row's whole
// container) wider than the screen rather than wrapping — the same overflow shape already
// fixed elsewhere in this app for a coverage label. A fixed head/tail CHARACTER count was
// tried and dropped: on a narrow phone the result still didn't fit, and the CSS
// text-overflow:ellipsis added to catch that re-truncated the already-shortened string
// from the END — silently eating the extension this function exists to protect. Splitting
// base/extension into separate elements is what actually guarantees the extension survives
// at ANY width: base gets `overflow: hidden; text-overflow: ellipsis` in CSS (base.css's
// .file-name-base) and shrinks as needed; ext is `flex-shrink: 0` and never truncates.
// Mirrored client-side in public/js/pages/submit-claim.js for files picked before upload,
// which this function — being Node-only — can't reach directly.
function splitFilenameExt(name) {
    if (!name) return { base: name || '', ext: '' };
    const dot = name.lastIndexOf('.');
    // No dot, a leading dot with nothing before it (dotfiles like ".gitignore" have no
    // "extension" in the everyday sense), or a trailing dot with nothing after it.
    if (dot <= 0 || dot === name.length - 1) return { base: name, ext: '' };
    return { base: name.slice(0, dot), ext: name.slice(dot) };
}

// Mirrors public/js/pages/submit-claim.js's client-side formatFileSize() for a file that's
// already on disk (claim-detail, and the edit form's "currently uploaded" list) — a fixed
// "MB, one decimal" reads as "0.0MB" for anything under ~50KB and rounds a real 1.98MB up
// to a misleading "2.0MB", so the unit scales to the size and MB gets a second decimal.
function formatFileSize(bytes) {
    if (bytes < 1024) return `${bytes}B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
    return `${(bytes / 1024 / 1024).toFixed(2)}MB`;
}

// insurance_company.rating for display (Task 15). It's a cache of the company's customer
// reviews (utils/companyRating.js) and is NULL until a company has a visible review, so
// every "★ x.x" on the site goes through this rather than printing the raw column — a raw
// NULL would render as a bare "★ ". DECIMAL comes back from mysql2 as a string ("4.3").
function formatRating(rating) {
    return rating === null || rating === undefined ? '—' : String(rating);
}

module.exports = {
    LOCALE_TAGS,
    formatRating,
    formatAmd,
    formatCoverage,
    formatDurationRange,
    formatDate,
    splitFilenameExt,
    formatFileSize,
};
