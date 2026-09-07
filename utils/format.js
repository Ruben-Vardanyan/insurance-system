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

module.exports = { LOCALE_TAGS, formatAmd, formatCoverage, formatDurationRange, formatDate };
