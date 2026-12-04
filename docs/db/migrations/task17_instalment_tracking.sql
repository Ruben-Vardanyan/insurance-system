-- ============================================================
--  Task 17 migration — stored instalment plan + numbered payments
--
--  For a database created before Task 17. A fresh install doesn't need this:
--  docs/db/insurance_db.sql already has the columns. Run once:
--      mysql -u <user> -p insurance_system < docs/db/migrations/task17_instalment_tracking.sql
--
--  - purchased_policy.instalment_count / instalment_amount: backfilled from what the app
--    derived until now — instalment 1's amount, and calculated_price ÷ that amount — so no
--    page shows a different figure afterwards.
--  - payment.instalment_no: 1, 2, 3 … per purchase in payment order.
--  - payment.paid_instalment_no + UNIQUE: an instalment can be COMPLETED at most once.
--
--  If any purchase's figures don't satisfy calculated_price = amount × count, or any
--  purchase has no payment, the NOT NULL / CHECK step fails and the script stops there —
--  nothing after it runs. Find such rows with the SELECT in step 3.
-- ============================================================

USE insurance_system;

-- 1. New columns, nullable until they are filled in.
ALTER TABLE purchased_policy
  ADD COLUMN instalment_count  SMALLINT UNSIGNED NULL AFTER calculated_price,
  ADD COLUMN instalment_amount DECIMAL(10,2)     NULL AFTER instalment_count;

ALTER TABLE payment
  ADD COLUMN instalment_no SMALLINT UNSIGNED NULL AFTER amount;

-- 2. Backfill.
UPDATE payment pay
  JOIN (SELECT id,
               ROW_NUMBER() OVER (PARTITION BY purchased_policy_id ORDER BY payment_date, id) AS n
          FROM payment) numbered ON numbered.id = pay.id
   SET pay.instalment_no = numbered.n;

UPDATE purchased_policy pp
  JOIN payment first ON first.purchased_policy_id = pp.id AND first.instalment_no = 1
   SET pp.instalment_amount = first.amount,
       pp.instalment_count  = ROUND(pp.calculated_price / first.amount);

-- 3. Rows that would break the constraints below (expected: none).
SELECT id, reference, calculated_price, instalment_amount, instalment_count
  FROM purchased_policy
 WHERE instalment_amount IS NULL
    OR calculated_price <> instalment_amount * instalment_count;

-- 4. Lock it in.
ALTER TABLE purchased_policy
  MODIFY instalment_count  SMALLINT UNSIGNED NOT NULL,
  MODIFY instalment_amount DECIMAL(10,2)     NOT NULL,
  ADD CONSTRAINT chk_pp_instalments CHECK (
    instalment_count >= 1 AND instalment_amount > 0
    AND calculated_price = instalment_amount * instalment_count
  );

ALTER TABLE payment
  MODIFY instalment_no SMALLINT UNSIGNED NOT NULL,
  ADD COLUMN paid_instalment_no SMALLINT UNSIGNED
    AS (IF(status_id = 5, instalment_no, NULL)) PERSISTENT AFTER instalment_no,
  ADD CONSTRAINT chk_payment_instalment_no CHECK (instalment_no >= 1),
  ADD UNIQUE KEY uq_payment_instalment (purchased_policy_id, paid_instalment_no);
