-- ============================================================
--  Task 16 migration — profile pictures
--
--  For a database created before Task 16. A fresh install doesn't need this:
--  docs/db/insurance_db.sql already has the column. Run once:
--      mysql -u <user> -p insurance_system < docs/db/migrations/task16_user_avatar.sql
--
--  Adds `user`.avatar_updated_at — NULL for everyone, i.e. nobody has a picture yet.
--  `TIMESTAMP NULL DEFAULT NULL`, both words load-bearing: see the column's comment in
--  insurance_db.sql.
-- ============================================================

USE insurance_system;

ALTER TABLE `user`
  ADD COLUMN avatar_updated_at TIMESTAMP NULL DEFAULT NULL AFTER notification_preferences;
