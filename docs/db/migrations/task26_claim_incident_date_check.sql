-- ============================================================
--  Task 26 migration — CHECK constraint: no claim for an incident after its submit date
--
--  For a database created before Task 26. A fresh install doesn't need this:
--  docs/db/insurance_db.sql already has the constraint. Applied by `npm run db:migrate`,
--  or by hand, once:
--      mysql -u <user> -p insurance_system < docs/db/migrations/task26_claim_incident_date_check.sql
--
--  The claim form refuses a future incident date, but nothing in the database did, so a
--  hand edit could file a claim for an incident that hadn't happened yet. Drafts are
--  exempt (status 12): a draft's claim_date is when it was first saved, and submitting it
--  overwrites that with the moment of submission.
--
--  No backfill. If an existing row breaks the rule, the server refuses the ALTER and names
--  the constraint, and db:migrate records nothing — which of the two dates is wrong is for
--  a person to decide, so fix such a row by hand. To see which rows would fail, run this
--  first:
--
--      SELECT id, reference, status_id, incident_date, claim_date
--        FROM claim
--       WHERE status_id <> 12 AND incident_date > DATE(claim_date);
--
--  Every seeded claim passes.
-- ============================================================

USE insurance_system;

ALTER TABLE claim
  ADD CONSTRAINT chk_claim_incident_date CHECK (status_id = 12 OR incident_date <= DATE(claim_date));
