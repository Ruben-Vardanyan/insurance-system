-- ============================================================
--  Task 22 migration — CHECK constraints on policy
--
--  For a database created before Task 22. A fresh install doesn't need this:
--  docs/db/insurance_db.sql already has the constraints. Applied by `npm run db:migrate`,
--  or by hand, once:
--      mysql -u <user> -p insurance_system < docs/db/migrations/task22_policy_checks.sql
--
--  No code path in the app writes policy, so until now nothing at all stopped a negative
--  or 100%+ annual discount, a minimum term longer than the maximum, or a zero price or
--  coverage. One ALTER, so it applies all four or none: if any existing row breaks a rule,
--  the server refuses the whole statement and names the constraint, and db:migrate
--  records nothing. To see which rows would fail, run this first:
--
--      SELECT id, base_price, max_coverage_amount, annual_discount_percent,
--             min_duration_days, max_duration_days
--        FROM policy
--       WHERE NOT (base_price > 0)
--          OR NOT (max_coverage_amount > 0)
--          OR NOT (annual_discount_percent >= 0 AND annual_discount_percent < 100)
--          OR NOT (min_duration_days >= 1 AND min_duration_days <= max_duration_days);
--
--  Every seeded policy passes all four.
-- ============================================================

USE insurance_system;

ALTER TABLE policy
  ADD CONSTRAINT chk_policy_base_price CHECK (base_price > 0),
  ADD CONSTRAINT chk_policy_coverage   CHECK (max_coverage_amount > 0),
  ADD CONSTRAINT chk_policy_discount   CHECK (annual_discount_percent >= 0 AND annual_discount_percent < 100),
  ADD CONSTRAINT chk_policy_duration   CHECK (min_duration_days >= 1 AND min_duration_days <= max_duration_days);
