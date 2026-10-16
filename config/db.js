const mysql = require('mysql2/promise');
const { SQL_MODE } = require('./sqlMode');

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
});

// Runs once per physical connection, the moment the pool opens it and before it is handed
// to whichever query asked for it — a connection runs its commands in order, so the SET is
// always first. sql_mode is a session variable, so every pooled connection needs its own.
// Why strict at all: see config/sqlMode.js. If the SET fails the connection is destroyed
// rather than used non-strict, so the query waiting on it errors instead of running loose.
pool.on('connection', (connection) => {
    connection.query('SET SESSION sql_mode = ?', [SQL_MODE], (err) => {
        if (err) {
            console.error(`Could not set sql_mode on a new DB connection: ${err.message}`);
            connection.destroy();
        }
    });
});

// pings the pool once at startup so a bad host/db name fails loudly, not on the first request
async function checkConnection() {
    try {
        const [[{ mode }]] = await pool.query('SELECT @@SESSION.sql_mode AS mode');
        console.log(`Database connected (${process.env.DB_HOST}:${process.env.DB_PORT}/${process.env.DB_NAME}, sql_mode=${mode})`);
        return true;
    } catch (err) {
        console.error(
            `Database connection failed (${process.env.DB_HOST}:${process.env.DB_PORT}/${process.env.DB_NAME}): ${err.message}`
        );
        return false;
    }
}

module.exports = pool;
module.exports.checkConnection = checkConnection;
