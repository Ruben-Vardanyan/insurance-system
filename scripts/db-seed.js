// Runs docs/db/seed_data.sql against MySQL to load demo data.
require('dotenv').config({ quiet: true });

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

const SEED_FILE = path.join(__dirname, '..', 'docs', 'db', 'seed_data.sql');

async function run() {
    const sql = fs.readFileSync(SEED_FILE, 'utf8');

    const connection = await mysql.createConnection({
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
        multipleStatements: true,
    });

    try {
        await connection.query(sql);
        console.log(`Seed data loaded from ${SEED_FILE}`);
    } finally {
        await connection.end();
    }
}

run().catch((err) => {
    console.error(`db:seed failed: ${err.message}`);
    process.exit(1);
});