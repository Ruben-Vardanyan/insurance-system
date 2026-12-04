// Applies the files in docs/db/migrations/ that this database hasn't had yet, in order,
// and records each one in schema_migrations (Task 20).
//
//   npm run db:migrate            apply what's pending
//   npm run db:migrate -- --list  show applied/pending, change nothing
//
// A file is recorded only AFTER it has run without an error. MySQL/MariaDB commit DDL
// (ALTER TABLE …) immediately, so a file that fails halfway can't be rolled back: the
// runner stops at the first error, records nothing for that file, and says which one —
// fix the database by hand, then run it again.
require('dotenv').config({ quiet: true });

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { SQL_MODE } = require('../config/sqlMode');

const MIGRATIONS_DIR = path.join(__dirname, '..', 'docs', 'db', 'migrations');
const BOOTSTRAP = 'task20_schema_migrations';

// task9 before task15, task16 before task16b — compares the digits as numbers.
function migrationOrder(a, b) {
    return a.localeCompare(b, 'en', { numeric: true });
}

async function run() {
    const listOnly = process.argv.includes('--list');
    const connection = await mysql.createConnection({
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
        multipleStatements: true,
    });

    try {
        // same strict sql_mode as the app (config/sqlMode.js): a migration that would store
        // a guessed or truncated value fails instead
        await connection.query('SET SESSION sql_mode = ?', [SQL_MODE]);

        const [[table]] = await connection.query(
            `SELECT COUNT(*) AS n FROM information_schema.TABLES
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'schema_migrations'`
        );
        if (table.n === 0) {
            throw new Error(
                `this database has no schema_migrations table yet. If it already has every ` +
                `migration up to task19, run docs/db/migrations/${BOOTSTRAP}.sql once by hand ` +
                `(see the note at its top), then run this again.`
            );
        }

        const [rows] = await connection.query('SELECT version FROM schema_migrations');
        const applied = new Set(rows.map((row) => row.version));
        const files = fs.readdirSync(MIGRATIONS_DIR)
            .filter((name) => name.endsWith('.sql'))
            .map((name) => name.slice(0, -'.sql'.length))
            .sort(migrationOrder);
        const pending = files.filter((version) => !applied.has(version));

        if (listOnly) {
            for (const version of files) {
                console.log(`${applied.has(version) ? 'applied' : 'PENDING'}  ${version}`);
            }
            return;
        }
        if (pending.length === 0) {
            console.log('Database is up to date — no pending migrations.');
            return;
        }

        for (const version of pending) {
            // The files carry `USE insurance_system;` for running by hand. Dropped here, so
            // the runner always works on the database named in .env (DB_NAME).
            const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, `${version}.sql`), 'utf8')
                .replace(/^\s*USE\s+[`\w]+\s*;\s*$/gim, '');
            try {
                await connection.query(sql);
            } catch (err) {
                throw new Error(`${version}.sql failed and was NOT recorded: ${err.message}`);
            }
            await connection.query('INSERT INTO schema_migrations (version) VALUES (?)', [version]);
            console.log(`applied  ${version}`);
        }
    } finally {
        await connection.end();
    }
}

run().catch((err) => {
    console.error(`db:migrate failed: ${err.message}`);
    process.exit(1);
});
