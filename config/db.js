const mysql = require('mysql2/promise');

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

// pings the pool once at startup so a bad host/db name fails loudly, not on the first request
async function checkConnection() {
    try {
        await pool.query('SELECT 1');
        console.log(`Database connected (${process.env.DB_HOST}:${process.env.DB_PORT}/${process.env.DB_NAME})`);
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
