-- ============================================================
--  Task 19 migration — snapshot the base price on each purchase
--
--  For a database created before Task 19. A fresh install doesn't need this:
--  docs/db/insurance_db.sql already has the column. Run once:
--      mysql -u <user> -p insurance_system < docs/db/migrations/task19_purchase_base_price.sql
--
--  Adds purchased_policy.base_price and fills it from the policy's CURRENT base_price.
--  That is only right while no base price has been edited since those purchases were
--  made, so check before running: every existing purchase must still reprice to its
--  calculated_price from policy.base_price (true for the seed data and the dev database
--  when this was written).
-- ============================================================

USE insurance_system;

ALTER TABLE purchased_policy
  ADD COLUMN base_price DECIMAL(10,2) NULL AFTER status_id;

UPDATE purchased_policy pp
  JOIN policy p ON p.id = pp.policy_id
   SET pp.base_price = p.base_price;

ALTER TABLE purchased_policy
  MODIFY base_price DECIMAL(10,2) NOT NULL,
  ADD CONSTRAINT chk_pp_base_price CHECK (base_price > 0);
