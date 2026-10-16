-- ============================================================
--  Task 18 migration — store the risk multipliers in rating_inputs
--
--  For a database created before Task 18. A fresh install doesn't need this:
--  docs/db/seed_data.sql already writes them. Data only — no table changes. Run once:
--      mysql -u <user> -p insurance_system < docs/db/migrations/task18_rating_factors.sql
--
--  Adds `factors` next to the chosen options in every purchase's rating_inputs:
--      {"vehicleAgeBand":"4-10"}  ->  {"vehicleAgeBand":"4-10","factors":{"vehicleAgeBand":1.10}}
--  The rates below are shared/pricing.js's RISK_FACTORS as of this migration — every
--  existing purchase was priced with them (checked against calculated_price before this was
--  written). Rows that already have `factors` are skipped, so running it twice is harmless.
--  Booleans (chronic, smoker, securitySystem) are stored as JSON true/false and match as
--  'true'/'false' once unquoted.
-- ============================================================

USE insurance_system;

-- Auto (policy_type_id 1)
UPDATE purchased_policy pp
  JOIN policy p ON p.id = pp.policy_id
   SET pp.rating_inputs = JSON_SET(pp.rating_inputs, '$.factors', JSON_OBJECT(
         'vehicleAgeBand', CASE JSON_UNQUOTE(JSON_EXTRACT(pp.rating_inputs, '$.vehicleAgeBand')) WHEN '0-3' THEN 1.00 WHEN '4-10' THEN 1.10 WHEN '11+' THEN 1.20 END))
 WHERE p.policy_type_id = 1
   AND JSON_EXTRACT(pp.rating_inputs, '$.factors') IS NULL;

-- Health (policy_type_id 2)
UPDATE purchased_policy pp
  JOIN policy p ON p.id = pp.policy_id
   SET pp.rating_inputs = JSON_SET(pp.rating_inputs, '$.factors', JSON_OBJECT(
         'ageBand', CASE JSON_UNQUOTE(JSON_EXTRACT(pp.rating_inputs, '$.ageBand')) WHEN '18-30' THEN 1.00 WHEN '31-45' THEN 1.11 WHEN '46-60' THEN 1.56 WHEN '60+' THEN 2.11 END,
         'chronic', CASE JSON_UNQUOTE(JSON_EXTRACT(pp.rating_inputs, '$.chronic')) WHEN 'false' THEN 1.00 WHEN 'true' THEN 1.35 END))
 WHERE p.policy_type_id = 2
   AND JSON_EXTRACT(pp.rating_inputs, '$.factors') IS NULL;

-- Life (policy_type_id 3)
UPDATE purchased_policy pp
  JOIN policy p ON p.id = pp.policy_id
   SET pp.rating_inputs = JSON_SET(pp.rating_inputs, '$.factors', JSON_OBJECT(
         'ageBand', CASE JSON_UNQUOTE(JSON_EXTRACT(pp.rating_inputs, '$.ageBand')) WHEN '18-30' THEN 1.00 WHEN '31-45' THEN 1.43 WHEN '46-60' THEN 2.57 WHEN '60+' THEN 4.29 END,
         'smoker', CASE JSON_UNQUOTE(JSON_EXTRACT(pp.rating_inputs, '$.smoker')) WHEN 'false' THEN 1.00 WHEN 'true' THEN 1.50 END))
 WHERE p.policy_type_id = 3
   AND JSON_EXTRACT(pp.rating_inputs, '$.factors') IS NULL;

-- Property (policy_type_id 4)
UPDATE purchased_policy pp
  JOIN policy p ON p.id = pp.policy_id
   SET pp.rating_inputs = JSON_SET(pp.rating_inputs, '$.factors', JSON_OBJECT(
         'buildingAge', CASE JSON_UNQUOTE(JSON_EXTRACT(pp.rating_inputs, '$.buildingAge')) WHEN '<10' THEN 1.00 WHEN '10-30' THEN 1.11 WHEN '30+' THEN 1.33 END,
         'securitySystem', CASE JSON_UNQUOTE(JSON_EXTRACT(pp.rating_inputs, '$.securitySystem')) WHEN 'true' THEN 1.00 WHEN 'false' THEN 1.11 END))
 WHERE p.policy_type_id = 4
   AND JSON_EXTRACT(pp.rating_inputs, '$.factors') IS NULL;

-- Travel (policy_type_id 5)
UPDATE purchased_policy pp
  JOIN policy p ON p.id = pp.policy_id
   SET pp.rating_inputs = JSON_SET(pp.rating_inputs, '$.factors', JSON_OBJECT(
         'travellerAge', CASE JSON_UNQUOTE(JSON_EXTRACT(pp.rating_inputs, '$.travellerAge')) WHEN 'under65' THEN 1.00 WHEN '65+' THEN 1.60 END))
 WHERE p.policy_type_id = 5
   AND JSON_EXTRACT(pp.rating_inputs, '$.factors') IS NULL;

-- Rows still without factors, or with an option the tables above don't know (expected: none).
SELECT id, rating_inputs
  FROM purchased_policy
 WHERE JSON_EXTRACT(rating_inputs, '$.factors') IS NULL
    OR JSON_EXTRACT(rating_inputs, '$.factors') LIKE '%null%';
