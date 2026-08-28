// am is hardcoded as the fallback (not read from middleware/i18n.js's DEFAULT_LOCALE) because
// it isn't "whatever the default locale happens to be" — the _am columns are the schema's
// actual NOT NULL source of truth (see docs/db/insurance_db.sql), independent of which locale
// a request resolves to.
function localize(row, field, locale) {
    return row[`${field}_${locale}`] || row[`${field}_am`];
}

module.exports = { localize };
