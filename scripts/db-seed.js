// Runs docs/db/seed_data.sql against MySQL to load demo data.
require('dotenv').config({ quiet: true });

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { SQL_MODE } = require('../config/sqlMode');

const SEED_FILE = path.join(__dirname, '..', 'docs', 'db', 'seed_data.sql');

// Tables the seed file writes first. If any of them already holds rows, the database has
// been seeded before and re-running would insert a SECOND copy of everything that has no
// unique key to stop it — which is exactly what happened once: the run died partway, at
// coverage_feature's unique index, leaving duplicate insurance_company and policy rows
// behind and every catalog page listing each policy twice.
const SEEDED_MARKERS = ['insurance_company', 'policy', 'coverage_feature', '`user`'];

async function alreadySeeded(connection) {
    for (const table of SEEDED_MARKERS) {
        const [[{ n }]] = await connection.query(`SELECT COUNT(*) n FROM ${table}`);
        if (n > 0) {
            return { table: table.replace(/`/g, ''), rows: n };
        }
    }
    return null;
}

async function run() {
    const force = process.argv.includes('--force');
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
        // same strict sql_mode as the app (config/sqlMode.js): a seed row with a missing or
        // over-long value fails the load instead of going in as 0 or a truncated string
        await connection.query('SET SESSION sql_mode = ?', [SQL_MODE]);

        const seeded = await alreadySeeded(connection);
        if (seeded && !force) {
            throw new Error(
                `database already contains data (${seeded.table}: ${seeded.rows} rows). ` +
                'Seeding again would duplicate the catalog. Re-create the schema with ' +
                '`npm run db:setup` on an empty database first, or pass --force if you ' +
                'genuinely mean to insert a second copy.'
            );
        }

        // One transaction around the whole file, so a failure anywhere rolls the entire
        // load back instead of leaving the half that ran before the error committed.
        // Safe because seed_data.sql is a USE plus INSERTs: USE is not one of the
        // statements MySQL implicitly commits on (DDL, TRUNCATE, LOCK TABLES are). Adding
        // any of those to the seed file would silently break this rollback.
        await connection.beginTransaction();
        try {
            await connection.query(sql);
            await connection.commit();
        } catch (err) {
            await connection.rollback();
            throw err;
        }

        console.log(`Seed data loaded from ${SEED_FILE}`);
    } finally {
        await connection.end();
    }
}

run().catch((err) => {
    console.error(`db:seed failed: ${err.message}`);
    process.exit(1);
});
