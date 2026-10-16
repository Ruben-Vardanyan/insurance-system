-- ============================================================
--  Task 16b migration — profile pictures in per-user folders
--
--  For a database created before this change (it must already have Task 16's column —
--  run task16_user_avatar.sql first if not). A fresh install doesn't need this:
--  docs/db/insurance_db.sql already has both columns. Run once:
--      mysql -u <user> -p insurance_system < docs/db/migrations/task16b_avatar_folders.sql
--
--  - Renames `user`.avatar_updated_at to avatar_uploaded_at (same type, values kept).
--  - Adds `user`.avatar_path — where the file is, relative to storage/uploads/.
--  - Backfills avatar_path for every existing picture with its CURRENT location, the old
--    flat name storage/uploads/avatars/<id>-<version>.webp, so no file has to be moved:
--    the picture keeps showing, and moves to avatars/<id>/<uuid>.webp on its next upload.
--  - Adds the CHECK that both columns are set together or neither.
-- ============================================================

USE insurance_system;

ALTER TABLE `user`
  CHANGE COLUMN avatar_updated_at avatar_uploaded_at TIMESTAMP NULL DEFAULT NULL,
  ADD COLUMN avatar_path VARCHAR(500) NULL AFTER notification_preferences;

UPDATE `user`
   SET avatar_path = CONCAT('avatars/', id, '-', UNIX_TIMESTAMP(avatar_uploaded_at), '.webp')
 WHERE avatar_uploaded_at IS NOT NULL;

ALTER TABLE `user`
  ADD CONSTRAINT chk_user_avatar CHECK ((avatar_path IS NULL) = (avatar_uploaded_at IS NULL));
