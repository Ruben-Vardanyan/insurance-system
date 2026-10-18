-- ============================================================
--  Task 25 migration — CHECK constraint keeping claim.estimated_amount positive
--
--  For a database created before Task 25. A fresh install doesn't need this:
--  docs/db/insurance_db.sql already has the constraint. Applied by `npm run db:migrate`,
--  or by hand, once:
--      mysql -u <user> -p insurance_system < docs/db/migrations/task25_claim_estimated_amount_check.sql
--
--  The customer's estimate is optional — NULL means "not sure" — but a stated one was not
--  checked at all: the form accepted "0", and a hand edit could store a negative amount.
--  validateClaimFields (claimController.js) now refuses 0 as a field error; this is the
--  database's own copy of the rule.
--
--  No backfill. If an existing row breaks the rule, the server refuses the ALTER and names
--  the constraint, and db:migrate records nothing — whether such a 0 meant "not sure"
--  (NULL) or a typo is for a person to decide, so fix such a row by hand. To see which
--  rows would fail, run this first:
--
--      SELECT id, reference, estimated_amount
--        FROM claim
--       WHERE estimated_amount <= 0;
--
--  Every seeded claim passes.
-- ============================================================

USE insurance_system;

ALTER TABLE claim
  ADD CONSTRAINT chk_claim_estimated_amount CHECK (estimated_amount IS NULL OR estimated_amount > 0);
