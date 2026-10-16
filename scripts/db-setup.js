// Runs docs/db/insurance_db.sql against MySQL to create the database and tables.
require('dotenv').config({ quiet: true });

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { SQL_MODE } = require('../config/sqlMode');

const SCHEMA_FILE = path.join(__dirname, '..', 'docs', 'db', 'insurance_db.sql');

async function run() {
    const sql = fs.readFileSync(SCHEMA_FILE, 'utf8');

    // no `database` here: the schema file itself does CREATE DATABASE + USE
    const connection = await mysql.createConnection({
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        multipleStatements: true,
    });

    try {
        // same strict sql_mode as the app (config/sqlMode.js), so the schema loads under
        // the rules it will be written to under
        await connection.query('SET SESSION sql_mode = ?', [SQL_MODE]);
        await connection.query(sql);
        console.log(`Schema applied from ${SCHEMA_FILE}`);
    } finally {
        await connection.end();
    }
}

run().catch((err) => {
    console.error(`db:setup failed: ${err.message}`);
    process.exit(1);
});