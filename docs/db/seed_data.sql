-- ============================================================
--  SEED DATA — Online Insurance System
--  Armenian-flavored realistic data
-- ============================================================

USE insurance_system;

-- ============================================================
-- INSURANCE COMPANIES
-- ============================================================
INSERT INTO insurance_company (name_am, name_en, name_ru, rating, site_url, email, phone, logo_url) VALUES
  ('Արարատ Ինշուրանս', 'Ararat Insurance', 'Арарат Иншуранс', 9.2, 'https://ararat-insurance.am', 'info@ararat-insurance.am', '+374 10 511 100', NULL),
  ('Կասկադ Լայֆ',      'Cascade Life',     'Каскад Лайф',     8.8, 'https://cascadelife.am',     'support@cascadelife.am',   '+374 10 522 200', NULL),
  ('Շիլդ Արմենիա',      'Shield Armenia',   'Шилд Армения',    8.5, 'https://shield.am',          'contact@shield.am',        '+374 10 533 300', NULL),
  ('ՎիտաՍեքյուր',       'VitaSecure',       'ВитаСекьюр',      8.1, 'https://vitasecure.am',      'hello@vitasecure.am',      '+374 10 544 400', NULL),
  ('ՊրոԳարդ ԱՄ',        'ProGuard AM',      'ПроГард АМ',      7.9, 'https://proguard.am',        'info@proguard.am',         '+374 10 555 500', NULL);

-- ============================================================
-- POLICIES
-- ============================================================
INSERT INTO policy (company_id, policy_type_id, title_am, title_en, title_ru, details_am, details_en, details_ru, max_coverage_amount, min_duration_days, max_duration_days, base_price, is_active) VALUES
  -- Auto policies
  (1, 1, 'Ավտո Ստանդարտ', 'Auto Standard', 'Авто Стандарт',
   'Ստանդարտ ավտոմեքենայի ապահովագրություն՝ բախման և վնասի ծածկույթով։',
   'Standard auto insurance with collision and damage coverage.',
   'Стандартное автострахование с покрытием ДТП и ущерба.',
   5000000.00, 30, 365, 45000.00, TRUE),
  (1, 1, 'Ավտո Պրեմիում', 'Auto Premium', 'Авто Премиум',
   'Լրիվ ծածկույթ՝ ԿԱՍԿO + OSAGO + ճանապարհային օգնություն 24/7։',
   'Full coverage: CASCO + OSAGO + 24/7 roadside assistance.',
   'Полное покрытие: КАСКО + ОСАГО + круглосуточная помощь на дороге.',
   15000000.00, 30, 365, 120000.00, TRUE),
  (3, 1, 'Ավտո Բեյսիք', 'Auto Basic', 'Авто Базовый',
   'Հիմնական OSAGO ապահովագրություն երրորդ կողմի համար։',
   'Basic third-party liability (OSAGO) insurance.',
   'Базовое страхование ОСАГО (ответственность перед третьими лицами).',
   2000000.00, 30, 365, 25000.00, TRUE),

  -- Health policies
  (2, 2, 'Առողջ Ընտանիք', 'Family Health', 'Семейное здоровье',
   'Ընտանեկան բժշկական ապահովագրություն՝ 4 հոգու համար։',
   'Family medical insurance for 4 people.',
   'Семейная медицинская страховка на 4 человека.',
   3000000.00, 90, 365, 85000.00, TRUE),
  (2, 2, 'Անհատ Պլյուս', 'Individual Plus', 'Индивидуальный Плюс',
   'Անհատական բժշկական ծածկույթ՝ ատամնաբուժության ներառումով։',
   'Individual medical coverage including dental care.',
   'Индивидуальное медицинское покрытие, включая стоматологию.',
   1500000.00, 30, 365, 55000.00, TRUE),
  (4, 2, 'Բժշկական Բեյսիք', 'Medical Basic', 'Медицинский Базовый',
   'Հիմնական բժշկական ծածկույթ արտակարգ իրավիճակների համար։',
   'Basic medical coverage for emergencies.',
   'Базовое медицинское покрытие для экстренных случаев.',
   800000.00, 30, 365, 30000.00, TRUE),

  -- Life policies
  (2, 3, 'Կյանքի Վահան', 'Life Shield', 'Щит жизни',
   'Կյանքի ապահովագրություն 20 տարի ժամկետով։',
   'Life insurance with a 20-year term.',
   'Страхование жизни сроком на 20 лет.',
   50000000.00, 365, 7300, 75000.00, TRUE),
  (5, 3, 'Ժամկետային Կյանք', 'Term Life', 'Срочное страхование жизни',
   '10 տարի ժամկետով կյանքի ապահովագրություն։',
   'Life insurance with a 10-year term.',
   'Страхование жизни сроком на 10 лет.',
   20000000.00, 365, 3650, 40000.00, TRUE),

  -- Property policies
  (1, 4, 'Տուն Պրեմիում', 'Home Premium', 'Дом Премиум',
   'Անշարժ գույքի ամբողջական ապահովագրություն՝ հրդեհ, ջրհեղեղ, գողություն։',
   'Full property insurance: fire, flood, theft.',
   'Полное страхование недвижимости: пожар, наводнение, кража.',
   80000000.00, 90, 365, 95000.00, TRUE),
  (3, 4, 'Բնակարան Ստանդարտ', 'Apartment Standard', 'Квартира Стандарт',
   'Բնակարանի ապահովագրություն հրդեհի և բնական աղետների դեպքում։',
   'Apartment insurance against fire and natural disasters.',
   'Страхование квартиры от пожара и стихийных бедствий.',
   30000000.00, 90, 365, 50000.00, TRUE),

  -- Travel policies
  (4, 5, 'Ճամփորդ Եվրոպա', 'Traveler Europe', 'Путешественник Европа',
   'Եվրոպայում ճամփորդության ապահովագրություն Շենգեն վիզայի համար։',
   'Travel insurance for Europe, valid for Schengen visa purposes.',
   'Страхование путешествий по Европе для шенгенской визы.',
   10000000.00, 7, 90, 8000.00, TRUE),
  (5, 5, 'Ճամփորդ Գլոբալ', 'Traveler Global', 'Путешественник Глобал',
   'Համաշխարհային ճամփորդության ապահովագրություն ցանկացած երկրի համար։',
   'Worldwide travel insurance for any country.',
   'Всемирное страхование путешествий в любую страну.',
   20000000.00, 7, 180, 15000.00, TRUE);

-- ============================================================
-- USERS  (customers + admins, distinguished by `role`)
-- All seeded users share one dev password: InsureNow2026!
-- (bcrypt, 12 rounds — see docs/BUILD_PLAN.md Task 4)
-- ============================================================
INSERT INTO `user` (email, phone, password, first_name, last_name, role, is_active) VALUES
  -- customers (ids 1-8, same order/ids as before — purchased_policy/notification refs below rely on this)
  -- password for test users InsureNow2026!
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
-- template_key + params, NOT a fixed sentence — see Task 4.6. Each params object
-- references purchasedPolicyId so the render step can join to policy for a LOCALIZED
-- title; the sentence itself is assembled at read time via t(template_key, params) in
-- whatever locale the viewer currently has active. purchasedPolicyId values below match
-- the auto-increment order of the purchased_policy INSERT above (1-11).
-- ============================================================
INSERT INTO notification (user_id, template_key, params, is_read) VALUES
  (1, 'claim.approved',            '{"purchasedPolicyId": 1, "days": 3}',        TRUE),   -- Aram: Auto Standard claim approved
  (1, 'policy.expiring_soon',      '{"purchasedPolicyId": 1, "days": 30}',       FALSE),  -- Aram: Auto Standard expiring
  (2, 'claim.approved_amount',     '{"purchasedPolicyId": 3, "amount": "€180"}', TRUE),   -- Narine: Traveler Europe claim approved
  (3, 'claim.reviewing',           '{"purchasedPolicyId": 5, "days": 2}',        FALSE),  -- Vardan: Home Premium claim under review
  (3, 'purchase.confirmed',        '{"purchasedPolicyId": 6}',                   TRUE),   -- Vardan: Auto Premium purchased
  (4, 'payment.annual_received',   '{"purchasedPolicyId": 7}',                   TRUE),   -- Mari: Life Shield annual payment
  (6, 'welcome.policy_active',     '{"purchasedPolicyId": 9}',                   TRUE),   -- Anna: welcome + Medical Basic active
  (7, 'policy.active_wish',        '{"purchasedPolicyId": 10}',                  FALSE),  -- Karen: Traveler Global active
  (7, 'claim.rejected',            '{"purchasedPolicyId": 11}',                  FALSE),  -- Karen: Auto Standard claim rejected
  (5, 'policy.cancelled_refunded', '{"purchasedPolicyId": 8}',                   TRUE);   -- Hovhannes: Auto Basic cancelled + refunded