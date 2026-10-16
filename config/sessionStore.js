const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const pool = require('./db');

// Sessions are stored in the `sessions` table (see docs/db/insurance_db.sql) rather
// than in express-session's default in-memory store. Two reasons:
//   1. A login survives a server restart — the session row is still in MySQL.
//   2. The CSRF secret that csurf keeps inside the session survives too, so tokens
//      embedded in already-open pages stay valid after a restart.
// The in-memory default lost both on every restart (and on every nodemon reload).
//
// The store runs on the app's own pool (config/db.js) rather than opening a second one
// from the same credentials, so session writes get the same strict sql_mode as every
// other query. With a pool passed in, the store leaves closing it to its owner.
const sessionStore = new MySQLStore({
    // the schema file already defines `sessions`; create it anyway if someone runs
    // against a database that predates that change
    createDatabaseTable: true,

    // sweep expired rows every 15 minutes so the table doesn't grow forever
    clearExpired: true,
    checkExpirationInterval: 15 * 60 * 1000,

    schema: {
        tableName: 'sessions',
        columnNames: {
            session_id: 'session_id',
            expires: 'expires',
            data: 'data',
        },
    },
}, pool);

module.exports = sessionStore;
