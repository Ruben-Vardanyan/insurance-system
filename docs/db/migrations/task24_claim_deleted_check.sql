-- ============================================================
--  Task 24 migration — CHECK constraint tying claim.is_deleted to claim.deleted_at
--
--  For a database created before Task 24. A fresh install doesn't need this:
--  docs/db/insurance_db.sql already has the constraint. Applied by `npm run db:migrate`,
--  or by hand, once:
--      mysql -u <user> -p insurance_system < docs/db/migrations/task24_claim_deleted_check.sql
--
--  The soft-delete pair had nothing holding it together, unlike the avatar pair on `user`
--  (chk_user_avatar): a hand edit could leave a claim withdrawn with no withdrawal time, or
--  a live claim carrying one. The withdraw route (claimController.js) always sets both in
--  one UPDATE, so every row it wrote already passes.
--
--  No backfill. If an existing row breaks the rule, the server refuses the ALTER and names
--  the constraint, and db:migrate records nothing — inventing a deleted_at time would only
--  be a guess, so fix such a row by hand. To see which rows would fail, run this first:
--
--      SELECT id, is_deleted, deleted_at
--        FROM claim
--       WHERE NOT (is_deleted = (deleted_at IS NOT NULL));
--
--  Every seeded claim passes.
-- ============================================================

USE insurance_system;

ALTER TABLE claim
  ADD CONSTRAINT chk_claim_deleted CHECK (is_deleted = (deleted_at IS NOT NULL));
