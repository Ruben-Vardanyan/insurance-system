-- ============================================================
--  Task 20 migration — start recording which migrations a database has had
--
--  For a database created before Task 20 that ALREADY has every earlier migration
--  (task15 … task19) applied. A fresh install doesn't need this: docs/db/insurance_db.sql
--  creates the table with every migration recorded. Run this one by hand, once:
--      mysql -u <user> -p insurance_system < docs/db/migrations/task20_schema_migrations.sql
--  From then on, `npm run db:migrate` applies new migration files and records them.
--
--  If a database is missing one of task15 … task19, run those files by hand first: this
--  script records them as applied without checking.
-- ============================================================

USE insurance_system;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version     VARCHAR(100) NOT NULL PRIMARY KEY,
  applied_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT IGNORE INTO schema_migrations (version) VALUES
  ('task15_company_review'),
  ('task16_user_avatar'),
  ('task16b_avatar_folders'),
  ('task17_instalment_tracking'),
  ('task18_rating_factors'),
  ('task19_purchase_base_price'),
  ('task20_schema_migrations');
