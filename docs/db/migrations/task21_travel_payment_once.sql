-- ============================================================
--  Task 21 migration — Travel purchases record their real plan, 'once'
--
--  For a database created before Task 21. A fresh install doesn't need this:
--  docs/db/insurance_db.sql and seed_data.sql already store 'once' for Travel. Applied by
--  `npm run db:migrate`, or by hand, once:
--      mysql -u <user> -p insurance_system < docs/db/migrations/task21_travel_payment_once.sql
--
--  Travel is always one payment, but checkout used to store payment_frequency = 'monthly'
--  for it by convention, which misstated every Travel sale (and showed "Monthly" on its
--  contract card). Checkout now stores 'once' and shared/pricing.js rejects anything else
--  for Travel; this rewrites the rows written before that. Data only — no column changes.
--
--  5 is the literal id of the Travel policy_type, the same one TRAVEL_POLICY_TYPE_ID in
--  shared/pricing.js names. Safe to re-run: it only ever sets the same value again.
-- ============================================================

USE insurance_system;

UPDATE purchased_policy pp
  JOIN policy p ON p.id = pp.policy_id
   SET pp.payment_frequency = 'once'
 WHERE p.policy_type_id = 5;
