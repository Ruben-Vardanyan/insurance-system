-- ============================================================
--  Task 23 migration — drop the duplicate index on user.email
--
--  For a database created before Task 23. A fresh install doesn't need this:
--  docs/db/insurance_db.sql no longer creates the index. Applied by `npm run db:migrate`,
--  or by hand, once:
--      mysql -u <user> -p insurance_system < docs/db/migrations/task23_drop_user_email_index.sql
--
--  email's UNIQUE constraint already creates an index on it (named `email`), so
--  idx_user_email was a second, non-unique copy of the same index: every insert and
--  email change maintained both, and no lookup got any faster. Nothing refers to it by
--  name and no foreign key depends on it. IF EXISTS makes this safe to re-run.
-- ============================================================

USE insurance_system;

ALTER TABLE `user` DROP INDEX IF EXISTS idx_user_email;
