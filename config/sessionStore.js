const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);

// Sessions are stored in the `sessions` table (see docs/db/insurance_db.sql) rather
// than in express-session's default in-memory store. Two reasons:
//   1. A login survives a server restart — the session row is still in MySQL.
//   2. The CSRF secret that csurf keeps inside the session survives too, so tokens
//      embedded in already-open pages stay valid after a restart.
// The in-memory default lost both on every restart (and on every nodemon reload).
const sessionStore = new MySQLStore({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,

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
});

module.exports = sessionStore;
