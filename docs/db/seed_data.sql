-- ============================================================
--  SEED DATA — Online Insurance System
--  Armenian-flavored realistic data
-- ============================================================

USE insurance_system;

-- ============================================================
-- INSURANCE COMPANIES
-- ============================================================
INSERT INTO insurance_company (name, rating, site_url, email, phone, logo_url) VALUES
  ('Արարատ Ինշուրանս', 9.2, 'https://ararat-insurance.am', 'info@ararat-insurance.am', '+374 10 511 100', NULL),
  ('Կասկադ Լայֆ', 8.8, 'https://cascadelife.am', 'support@cascadelife.am', '+374 10 522 200', NULL),
  ('Շիլդ Արմենիա', 8.5, 'https://shield.am', 'contact@shield.am', '+374 10 533 300', NULL),
  ('ՎիտաՍեքյուր', 8.1, 'https://vitasecure.am', 'hello@vitasecure.am', '+374 10 544 400', NULL),
  ('ՊրոԳարդ ԱՄ', 7.9, 'https://proguard.am', 'info@proguard.am', '+374 10 555 500', NULL);

-- ============================================================
-- POLICIES
-- ============================================================
INSERT INTO policy (company_id, policy_type_id, title, details, max_coverage_amount, min_duration_days, max_duration_days, base_price, is_active) VALUES
  -- Auto policies
  (1, 1, 'Ավտո Ստանդարտ', 'Ստանդարտ ավտոմեքենայի ապահովագրություն՝ բախման և վնասի ծածկույթով։', 5000000.00, 30, 365, 45000.00, TRUE),
  (1, 1, 'Ավտո Պրեմիում', 'Լրիվ ծածկույթ՝ ԿԱՍԿO + OSAGO + ճանապարհային օգնություն 24/7։', 15000000.00, 30, 365, 120000.00, TRUE),
  (3, 1, 'Ավտո Բեյսիք', 'Հիմնական OSAGO ապահովագրություն երրորդ կողմի համար։', 2000000.00, 30, 365, 25000.00, TRUE),

  -- Health policies
  (2, 2, 'Առողջ Ընտանիք', 'Ընտանեկան բժշկական ապահովագրություն՝ 4 հոգու համար։', 3000000.00, 90, 365, 85000.00, TRUE),
  (2, 2, 'Անհատ Պլյուս', 'Անհատական բժշկական ծածկույթ՝ ատամնաբուժության ներառումով։', 1500000.00, 30, 365, 55000.00, TRUE),
  (4, 2, 'Բժշկական Բեյսիք', 'Հիմնական բժշկական ծածկույթ արտակարգ իրավիճակների համար։', 800000.00, 30, 365, 30000.00, TRUE),

  -- Life policies
  (2, 3, 'Կյանքի Վահան', 'Կյանքի ապահովագրություն 20 տարի ժամկետով։', 50000000.00, 365, 7300, 75000.00, TRUE),
  (5, 3, 'Ժամկետային Կյանք', '10 տարի ժամկետով կյանքի ապահովագրություն։', 20000000.00, 365, 3650, 40000.00, TRUE),

  -- Property policies
  (1, 4, 'Տուն Պրեմիում', 'Անշարժ գույքի ամբողջական ապահովագրություն՝ հրդեհ, ջրհեղեղ, գողություն։', 80000000.00, 90, 365, 95000.00, TRUE),
  (3, 4, 'Բնակարան Ստանդարտ', 'Բնակարանի ապահովագրություն հրդեհի և բնական աղետների դեպքում։', 30000000.00, 90, 365, 50000.00, TRUE),

  -- Travel policies
  (4, 5, 'Ճամփորդ Եվրոպա', 'Եվրոպայում ճամփորդության ապահովագրություն Շենգեն վիզայի համար։', 10000000.00, 7, 90, 8000.00, TRUE),
  (5, 5, 'Ճամփորդ Գլոբալ', 'Համաշխարհային ճամփորդության ապահովագրություն ցանկացած երկրի համար։', 20000000.00, 7, 180, 15000.00, TRUE);

-- ============================================================
-- USERS  (customers + admins, distinguished by `role`)
-- All seeded users share one dev password: InsureNow2026!
-- (bcrypt, 12 rounds — see docs/BUILD_PLAN.md Task 4)
-- ============================================================
INSERT INTO `user` (email, phone, password, first_name, last_name, role, is_active) VALUES
  -- customers (ids 1-8, same order/ids as before — purchased_policy/notification refs below rely on this)
  ('aram.petrosyan@mail.am',   '+374 91 111 001', '$2b$12$E9Q2YHjKvHtU07Wzn68Zw.znl4GgqezMIQK2ZccayfHij2LWdwvZm', 'Արամ',    'Պետրոսյան',   'customer', TRUE),
  ('narine.hakobyan@mail.am',  '+374 93 111 002', '$2b$12$E9Q2YHjKvHtU07Wzn68Zw.znl4GgqezMIQK2ZccayfHij2LWdwvZm', 'Նարինե',  'Հակոբյան',    'customer', TRUE),
  ('vardan.sargsyan@mail.am',  '+374 94 111 003', '$2b$12$E9Q2YHjKvHtU07Wzn68Zw.znl4GgqezMIQK2ZccayfHij2LWdwvZm', 'Վարդան',  'Սարգսյան',    'customer', TRUE),
  ('mari.avetisyan@mail.am',   '+374 95 111 004', '$2b$12$E9Q2YHjKvHtU07Wzn68Zw.znl4GgqezMIQK2ZccayfHij2LWdwvZm', 'Մարի',    'Ավետիսյան',   'customer', TRUE),
  ('hovhannes.grigoryan@mail.am', '+374 77 111 005', '$2b$12$E9Q2YHjKvHtU07Wzn68Zw.znl4GgqezMIQK2ZccayfHij2LWdwvZm', 'Հովհաննես', 'Գրիգորյան', 'customer', TRUE),
  ('anna.karapetyan@mail.am',  '+374 91 111 006', '$2b$12$E9Q2YHjKvHtU07Wzn68Zw.znl4GgqezMIQK2ZccayfHij2LWdwvZm', 'Աննա',    'Կարապետյան',  'customer', TRUE),
  ('karen.mkrtchyan@mail.am',  '+374 93 111 007', '$2b$12$E9Q2YHjKvHtU07Wzn68Zw.znl4GgqezMIQK2ZccayfHij2LWdwvZm', 'Կարեն',   'Մկրտչյան',    'customer', TRUE),
  ('lusine.danielyan@mail.am', '+374 94 111 008', '$2b$12$E9Q2YHjKvHtU07Wzn68Zw.znl4GgqezMIQK2ZccayfHij2LWdwvZm', 'Լուսինե', 'Դանիելյան',   'customer', TRUE),
  -- admins (ids 9-10)
  ('admin@insurenow.am',       '+374 10 000 001', '$2b$12$E9Q2YHjKvHtU07Wzn68Zw.znl4GgqezMIQK2ZccayfHij2LWdwvZm', 'Տիգրան',  'Ադմինյան',    'admin',    TRUE),
  ('moderator@insurenow.am',   '+374 10 000 002', '$2b$12$E9Q2YHjKvHtU07Wzn68Zw.znl4GgqezMIQK2ZccayfHij2LWdwvZm', 'Սոնա',    'Հայրապետյան', 'admin',    TRUE);

-- ============================================================
-- PURCHASED POLICIES
-- ============================================================
INSERT INTO purchased_policy (user_id, policy_id, start_date, end_date, status_id, calculated_price) VALUES
  -- Արամ — ավտո + բժշկական
  (1, 1, '2025-01-01', '2026-01-01', 1, 45000.00),   -- active
  (1, 4, '2025-03-01', '2026-03-01', 1, 85000.00),   -- active
  -- Նարինե — ճամփորդություն (ավարտված)
  (2, 11, '2024-06-01', '2024-06-15', 2, 8000.00),   -- expired
  (2, 5,  '2025-02-01', '2026-02-01', 1, 55000.00),  -- active
  -- Վարդան — տուն + ավտո
  (3, 9,  '2025-01-15', '2026-01-15', 1, 95000.00),  -- active
  (3, 2,  '2024-10-01', '2025-10-01', 1, 120000.00), -- active
  -- Մարի — կյանք
  (4, 7,  '2024-01-01', '2044-01-01', 1, 75000.00),  -- active (20 years)
  -- Հովհաննես — ավտո (չեղյալ)
  (5, 3,  '2024-05-01', '2025-05-01', 3, 25000.00),  -- cancelled
  -- Աննա — բժշկական
  (6, 6,  '2025-04-01', '2026-04-01', 1, 30000.00),  -- active
  -- Կարեն — ճամփորդություն + ավտո
  (7, 12, '2025-05-10', '2025-08-10', 1, 15000.00),  -- active
  (7, 1,  '2025-02-01', '2026-02-01', 1, 45000.00);  -- active

-- ============================================================
-- PAYMENTS
-- ============================================================
INSERT INTO payment (purchased_policy_id, payment_date, status_id, payment_method, amount) VALUES
  (1,  '2025-01-01 10:30:00', 5, 'card',           45000.00),
  (2,  '2025-03-01 11:00:00', 5, 'card',           85000.00),
  (3,  '2024-06-01 09:15:00', 5, 'online_wallet',   8000.00),
  (4,  '2025-02-01 14:20:00', 5, 'bank_transfer',  55000.00),
  (5,  '2025-01-15 16:00:00', 5, 'card',           95000.00),
  (6,  '2024-10-01 10:00:00', 5, 'cash',          120000.00),
  (7,  '2024-01-01 09:00:00', 5, 'bank_transfer',  75000.00),
  (8,  '2024-05-01 12:00:00', 7, 'card',           25000.00),  -- refunded
  (9,  '2025-04-01 13:30:00', 5, 'card',           30000.00),
  (10, '2025-05-10 15:00:00', 5, 'online_wallet',  15000.00),
  (11, '2025-02-01 11:30:00', 5, 'card',           45000.00);

-- ============================================================
-- CLAIMS
-- ============================================================
INSERT INTO claim (purchased_policy_id, description, incident_date, claim_date, status_id) VALUES
  -- Արամ — ավտո վթար
  (1, 'Ավտոմեքենան բախվել է Կիևյան կամրջի մոտ։ Առջևի бампернere և ձախ դռան վնաս կա։ Վնասի գնահատական՝ մոտ 350,000 դրամ։', '2025-03-15', '2025-03-16 09:00:00', 10),  -- approved
  -- Վարդան — բնակարան ջրհեղեղ
  (5, 'Վերին հարկի խողովակի պայթյունի հետևանքով բնակարանի առաստաղն ու հատակը վնասվել են։ Գնահատական՝ 1,200,000 դրամ։', '2025-02-20', '2025-02-21 10:30:00', 9),   -- reviewing
  -- Նարինե — ճամփորդության ժամանակ բժշկական
  (3, 'Փարիզում ճամփորդության ժամանակ ատամի սուր ցավ և արտակարգ բժշկական օգնություն։ Ծախս՝ €180։', '2024-06-08', '2024-06-09 14:00:00', 10),  -- approved
  -- Կարեն — ավտո քերծվածք
  (11, 'Կայանատեղիում անհայտ մեքենա քերծել է ավտոմեքենայի աջ կողմը։ Ներկման ծախս անհրաժեշտ է։', '2025-03-10', '2025-03-11 08:30:00', 11); -- rejected

-- ============================================================
-- CLAIM DOCUMENTS
-- ============================================================
INSERT INTO claim_document (claim_id, file_path, file_name, mime_type) VALUES
  (1, '/uploads/claims/1/photo_bumper.jpg',     'photo_bumper.jpg',    'image/jpeg'),
  (1, '/uploads/claims/1/police_report.pdf',    'police_report.pdf',   'application/pdf'),
  (1, '/uploads/claims/1/repair_estimate.pdf',  'repair_estimate.pdf', 'application/pdf'),
  (2, '/uploads/claims/2/flood_photo1.jpg',     'flood_photo1.jpg',    'image/jpeg'),
  (2, '/uploads/claims/2/flood_photo2.jpg',     'flood_photo2.jpg',    'image/jpeg'),
  (2, '/uploads/claims/2/damage_report.pdf',    'damage_report.pdf',   'application/pdf'),
  (3, '/uploads/claims/3/medical_receipt.pdf',  'medical_receipt.pdf', 'application/pdf'),
  (4, '/uploads/claims/4/scratch_photo.jpg',    'scratch_photo.jpg',   'image/jpeg');

-- ============================================================
-- NOTIFICATIONS
-- ============================================================
INSERT INTO notification (user_id, message, is_read) VALUES
  (1, 'Ձեր «Ավտո Ստանդարտ» պոլիսի հայցը հաստատվել է։ Փոխհատուցումը կատարվելու է 3 աշխատանքային օրվա ընթացքում։', TRUE),
  (1, 'Ձեր «Ավտո Ստանդարտ» պոլիսի ժամկետը 30 օրից կավարտվի։ Խնդրում ենք երկարաձգել։', FALSE),
  (2, 'Ձեր «Ճամփորդ Եվրոպա» պոլիսի հայցը հաստատվել է։ €180 գումարը փոխհատուցվելու է։', TRUE),
  (3, 'Ձեր «Տուն Պրեմիում» հայցը դիտարկման փուլում է։ Կկապնվենք 2 աշխատանքային օրվա ընթացքում։', FALSE),
  (3, 'Շնորհավոր, Ձեր «Ավտո Պրեմիում» պոլիսը հաջողությամբ ձևակերպվել է։', TRUE),
  (4, 'Ձեր «Կյանքի Վահան» պոլիսի տարեկան վճարումն ընդունված է։ Շնորհակալություն։', TRUE),
  (6, 'Բարի գալուստ InsureNow։ Ձեր «Բժշկական Բեյսիք» պոլիսն ակտիվ է։', TRUE),
  (7, 'Ձեր «Ճամփորդ Գլոբալ» պոլիսն ակտիվ է։ Լավ ճամփորդություն։', FALSE),
  (7, 'Ձեր ավտոյի հայցը մերժվել է. ձեռք բերված վնասը ծածկույթի մեջ չի մտնում։', FALSE),
  (5, 'Ձեր «Ավտո Բեյսիք» պոլիսը չեղյալ է հայտարարվել Ձեր խնդրանքով։ Վճարումը վերադարձվել է։', TRUE);

