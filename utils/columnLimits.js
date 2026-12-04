// Max lengths of the free-text columns people type into, copied from
// docs/db/insurance_db.sql. The app runs under a strict sql_mode (config/sqlMode.js), so a
// value longer than its column is a database error, not a silent cut to fit — every form
// that writes one of these checks it first and shows a field error instead of a 500.
// Change a column's size there and its number here together.
//
// VARCHAR(n) counts characters, not bytes, so these are character counts.
const COLUMN_MAX = {
    firstName: 80, // user.first_name
    lastName: 80, // user.last_name
    email: 150, // user.email
    country: 100, // user.country
    city: 100, // user.city
    address: 255, // user.address
    incidentLocation: 255, // claim.incident_location
    documentFileName: 255, // claim_document.file_name
};

// claim.description and claim.note are TEXT: 65,535 BYTES. utf8mb4 spends up to 4 bytes a
// character, so 16,000 characters always fit whatever script they are written in.
const TEXT_MAX_CHARS = 16000;

module.exports = { COLUMN_MAX, TEXT_MAX_CHARS };
