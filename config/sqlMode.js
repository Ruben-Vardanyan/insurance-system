// The sql_mode every connection this project opens runs under: the app pool
// (config/db.js), and the db:setup / db:seed / db:migrate scripts.
//
// XAMPP's MariaDB ships with a global sql_mode of only
// NO_ZERO_IN_DATE,NO_ZERO_DATE,NO_ENGINE_SUBSTITUTION — no STRICT_TRANS_TABLES. In that
// mode a bad write is *repaired* instead of refused: an INSERT that leaves a NOT NULL
// column out stores 0 or '', an over-long string is cut to fit, an out-of-range number
// is clamped — each with only a warning nobody reads. Setting the mode per session makes
// the app strict without anyone having to edit my.ini, and an explicit list (rather than
// appending to @@sql_mode) means it behaves the same on whatever server it connects to.
//
//   STRICT_TRANS_TABLES          bad value / missing NOT NULL column -> error, not a guess
//                                (every table is InnoDB, so this covers all of them)
//   ERROR_FOR_DIVISION_BY_ZERO   x / 0 in a write -> error, not NULL
//   NO_ZERO_IN_DATE, NO_ZERO_DATE  no '2026-00-15' or '0000-00-00' dates (already global)
//   NO_ENGINE_SUBSTITUTION       unknown storage engine -> error, not silently MyISAM
//   IGNORE_SPACE                 not a strictness flag: mysql2 asks for it at handshake
//                                (CLIENT_IGNORE_SPACE), so every connection already had it.
//                                Kept so the only thing this changes is strictness.
const SQL_MODE = [
    'STRICT_TRANS_TABLES',
    'ERROR_FOR_DIVISION_BY_ZERO',
    'NO_ZERO_IN_DATE',
    'NO_ZERO_DATE',
    'NO_ENGINE_SUBSTITUTION',
    'IGNORE_SPACE',
].join(',');

module.exports = { SQL_MODE };
