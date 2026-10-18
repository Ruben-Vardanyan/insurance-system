-- ============================================================
--  SEED DATA — Online Insurance System
--  Armenian-flavored realistic data
-- ============================================================

USE insurance_system;

-- ============================================================
-- INSURANCE COMPANIES
-- No rating here (Task 15): rating/rating_count are computed from the COMPANY REVIEWS
-- block at the end of this file, never typed in.
-- ============================================================
INSERT INTO insurance_company (name_am, name_en, name_ru, site_url, email, phone, logo_url) VALUES
  ('Արարատ Ինշուրանս', 'Ararat Insurance', 'Арарат Иншуранс', 'https://ararat-insurance.am', 'info@ararat-insurance.am', '+374 10 511 100', NULL),
  ('Կասկադ Լայֆ',      'Cascade Life',     'Каскад Лайф',     'https://cascadelife.am',     'support@cascadelife.am',   '+374 10 522 200', NULL),
  ('Շիլդ Արմենիա',      'Shield Armenia',   'Шилд Армения',    'https://shield.am',          'contact@shield.am',        '+374 10 533 300', NULL),
  ('ՎիտաՍեքյուր',       'VitaSecure',       'ВитаСекьюр',      'https://vitasecure.am',      'hello@vitasecure.am',      '+374 10 544 400', NULL),
  ('ՊրոԳարդ ԱՄ',        'ProGuard AM',      'ПроГард АМ',      'https://proguard.am',        'info@proguard.am',         '+374 10 555 500', NULL);

-- ============================================================
-- POLICIES
-- ============================================================
INSERT INTO policy (company_id, policy_type_id, title_am, title_en, title_ru, details_am, details_en, details_ru, max_coverage_amount, min_duration_days, max_duration_days, base_price, annual_discount_percent, is_active) VALUES
  -- Auto policies
  (1, 1, 'Ավտո Ստանդարտ', 'Auto Standard', 'Авто Стандарт',
   'Ստանդարտ ավտոմեքենայի ապահովագրություն՝ բախման և վնասի ծածկույթով։',
   'Standard auto insurance with collision and damage coverage.',
   'Стандартное автострахование с покрытием ДТП и ущерба.',
   5000000.00, 30, 365, 45000.00, 9.00, TRUE),
  (1, 1, 'Ավտո Պրեմիում', 'Auto Premium', 'Авто Премиум',
   'Լրիվ ծածկույթ՝ ԿԱՍԿO + OSAGO + ճանապարհային օգնություն 24/7։',
   'Full coverage: CASCO + OSAGO + 24/7 roadside assistance.',
   'Полное покрытие: КАСКО + ОСАГО + круглосуточная помощь на дороге.',
   15000000.00, 30, 365, 120000.00, 9.00, TRUE),
  (3, 1, 'Ավտո Բեյսիք', 'Auto Basic', 'Авто Базовый',
   'Հիմնական OSAGO ապահովագրություն երրորդ կողմի համար։',
   'Basic third-party liability (OSAGO) insurance.',
   'Базовое страхование ОСАГО (ответственность перед третьими лицами).',
   2000000.00, 30, 365, 25000.00, 9.00, TRUE),

  -- Health policies
  (2, 2, 'Առողջ Ընտանիք', 'Family Health', 'Семейное здоровье',
   'Ընտանեկան բժշկական ապահովագրություն՝ 4 հոգու համար։',
   'Family medical insurance for 4 people.',
   'Семейная медицинская страховка на 4 человека.',
   3000000.00, 90, 365, 85000.00, 9.00, TRUE),
  (2, 2, 'Անհատ Պլյուս', 'Individual Plus', 'Индивидуальный Плюс',
   'Անհատական բժշկական ծածկույթ՝ ատամնաբուժության ներառումով։',
   'Individual medical coverage including dental care.',
   'Индивидуальное медицинское покрытие, включая стоматологию.',
   1500000.00, 30, 365, 55000.00, 9.00, TRUE),
  (4, 2, 'Բժշկական Բեյսիք', 'Medical Basic', 'Медицинский Базовый',
   'Հիմնական բժշկական ծածկույթ արտակարգ իրավիճակների համար։',
   'Basic medical coverage for emergencies.',
   'Базовое медицинское покрытие для экстренных случаев.',
   800000.00, 30, 365, 30000.00, 9.00, TRUE),

  -- Life policies
  (2, 3, 'Կյանքի Վահան', 'Life Shield', 'Щит жизни',
   'Կյանքի ապահովագրություն 20 տարի ժամկետով։',
   'Life insurance with a 20-year term.',
   'Страхование жизни сроком на 20 лет.',
   50000000.00, 365, 7305, 75000.00, 9.00, TRUE),
  (5, 3, 'Ժամկետային Կյանք', 'Term Life', 'Срочное страхование жизни',
   '10 տարի ժամկետով կյանքի ապահովագրություն։',
   'Life insurance with a 10-year term.',
   'Страхование жизни сроком на 10 лет.',
   20000000.00, 365, 3650, 40000.00, 9.00, TRUE),

  -- Property policies
  (1, 4, 'Տուն Պրեմիում', 'Home Premium', 'Дом Премиум',
   'Անշարժ գույքի ամբողջական ապահովագրություն՝ հրդեհ, ջրհեղեղ, գողություն։',
   'Full property insurance: fire, flood, theft.',
   'Полное страхование недвижимости: пожар, наводнение, кража.',
   80000000.00, 90, 365, 95000.00, 9.00, TRUE),
  (3, 4, 'Բնակարան Ստանդարտ', 'Apartment Standard', 'Квартира Стандарт',
   'Բնակարանի ապահովագրություն հրդեհի և բնական աղետների դեպքում։',
   'Apartment insurance against fire and natural disasters.',
   'Страхование квартиры от пожара и стихийных бедствий.',
   30000000.00, 90, 365, 50000.00, 9.00, TRUE),

  -- Travel policies — no monthly/annual choice, paid in full once, so no annual discount
  (4, 5, 'Ճամփորդ Եվրոպա', 'Traveler Europe', 'Путешественник Европа',
   'Եվրոպայում ճամփորդության ապահովագրություն Շենգեն վիզայի համար։',
   'Travel insurance for Europe, valid for Schengen visa purposes.',
   'Страхование путешествий по Европе для шенгенской визы.',
   10000000.00, 7, 90, 8000.00, 0.00, TRUE),
  (5, 5, 'Ճամփորդ Գլոբալ', 'Traveler Global', 'Путешественник Глобал',
   'Համաշխարհային ճամփորդության ապահովագրություն ցանկացած երկրի համար։',
   'Worldwide travel insurance for any country.',
   'Всемирное страхование путешествий в любую страну.',
   20000000.00, 7, 180, 15000.00, 0.00, TRUE);

-- ============================================================
-- COVERAGE FEATURES  (Task 6.1)
-- Shared per-policy_type vocabulary. coverage_feature.id below is implied by insertion
-- order (1-35), same convention purchased_policy/payment/notification use further down.
-- Wording matches docs/wireframes/policy-detail-*.html.
-- ============================================================
INSERT INTO coverage_feature (policy_type_id, label_am, label_en, label_ru, sort_order) VALUES
  -- Auto (policy_type_id 1) — ids 1-8
  (1, 'Բախման վնաս', 'Collision damage', 'Ущерб от столкновения', 0),
  (1, 'Պատասխանատվություն երրորդ անձանց առջև', 'Third-party liability', 'Ответственность перед третьими лицами', 1),
  (1, 'Գողություն և վանդալիզմ', 'Theft & vandalism', 'Кража и вандализм', 2),
  (1, 'Բնական աղետներ', 'Natural disasters', 'Стихийные бедствия', 3),
  (1, 'Ճանապարհային օգնություն 24/7', '24/7 roadside assistance', 'Круглосуточная помощь на дороге', 4),
  (1, 'Վարում ոգելից խմիչքի ազդեցության տակ', 'Driving under influence', 'Вождение в состоянии опьянения', 5),
  (1, 'Դիտավորյալ վնաս', 'Intentional damage', 'Умышленное повреждение', 6),
  (1, 'Մրցարշավներ կամ ճանապարհից դուրս երթեր', 'Racing or off-road events', 'Гонки и внедорожные заезды', 7),

  -- Health (policy_type_id 2) — ids 9-15
  (2, 'Ստացիոնար բուժում', 'Inpatient treatment', 'Стационарное лечение', 0),
  (2, 'Ամբուլատոր խորհրդատվություններ', 'Outpatient consultations', 'Амбулаторные консультации', 1),
  (2, 'Շտապ օգնություն', 'Emergency care', 'Экстренная помощь', 2),
  (2, 'Դեղատոմսով դեղորայք', 'Prescription medication', 'Лекарства по рецепту', 3),
  (2, 'Ատամնաբուժական բուժում', 'Dental treatment', 'Стоматологическое лечение', 4),
  (2, 'Կոսմետիկ պրոցեդուրաներ', 'Cosmetic procedures', 'Косметические процедуры', 5),
  (2, 'Նախկինում առկա հիվանդություններ', 'Pre-existing conditions', 'Ранее существовавшие заболевания', 6),

  -- Life (policy_type_id 3) — ids 16-21
  (3, 'Մահվան դեպքում փոխհատուցում', 'Death benefit', 'Выплата на случай смерти', 0),
  (3, 'Անբուժելի հիվանդության փոխհատուցում', 'Terminal illness benefit', 'Выплата при неизлечимой болезни', 1),
  (3, 'Դժբախտ պատահարից մահվան լրացուցիչ ծածկույթ', 'Accidental death rider', 'Дополнительное покрытие на случай смерти от несчастного случая', 2),
  (3, 'Ինքնասպանություն առաջին 2 տարվա ընթացքում', 'Suicide within the first 2 years', 'Самоубийство в течение первых 2 лет', 3),
  (3, 'Մահ անօրինական գործունեության ընթացքում', 'Death during illegal activity', 'Смерть при незаконной деятельности', 4),
  (3, 'Չհայտարարված նախկին հիվանդություններ', 'Undisclosed pre-existing conditions', 'Нераскрытые ранее существовавшие заболевания', 5),

  -- Property (policy_type_id 4) — ids 22-28
  (4, 'Հրդեհ և պայթյուն', 'Fire and explosion', 'Пожар и взрыв', 0),
  (4, 'Ջրհեղեղ և ջրային վնաս', 'Flood and water damage', 'Наводнение и повреждение водой', 1),
  (4, 'Գողություն և կողոպուտ', 'Theft and burglary', 'Кража и ограбление', 2),
  (4, 'Բնական աղետներ', 'Natural disasters', 'Стихийные бедствия', 3),
  (4, 'Մաշվածություն', 'Wear and tear', 'Износ', 4),
  (4, 'Չհաստատված վերանորոգումից առաջացած վնաս', 'Damage from unapproved renovation', 'Ущерб от несогласованного ремонта', 5),
  (4, 'Գույքի դատարկություն 60 օրից ավել', 'Property vacant over 60 days', 'Пустующее имущество более 60 дней', 6),

  -- Travel (policy_type_id 5) — ids 29-35
  (5, 'Շտապ բժշկական օգնություն', 'Emergency medical treatment', 'Экстренная медицинская помощь', 0),
  (5, 'Բժշկական հայրենադարձություն', 'Medical repatriation', 'Медицинская репатриация', 1),
  (5, 'Ուղևորության չեղարկում', 'Trip cancellation', 'Отмена поездки', 2),
  (5, 'Կորած ուղեբեռ', 'Lost baggage', 'Утерянный багаж', 3),
  (5, 'Նախկինում առկա հիվանդություններ', 'Pre-existing conditions', 'Ранее существовавшие заболевания', 4),
  (5, 'Էքստրեմալ սպորտ առանց լրացուցիչ ապահովագրության', 'Extreme sports without a rider', 'Экстремальные виды спорта без дополнительного покрытия', 5),
  (5, 'Ուղևորություն՝ հակառակ բժշկական հանձնարարականի', 'Travel against medical advice', 'Поездка вопреки рекомендациям врача', 6);

-- ============================================================
-- POLICY COVERAGE  (Task 6.1)
-- feature_id values below match the coverage_feature insertion order above (1-35).
-- Three states per docs/db/insurance_db.sql section 7: is_covered TRUE (value_* is the
-- sub-label), is_covered FALSE (explicitly excluded), or no row at all (not stated).
-- The three policies sharing a type (Auto, and the pairs within Health/Property/Travel)
-- are deliberately differentiated by coverage, not just price.
--
-- All three states are exercised on purpose: policies 6, 8 and 10 each omit rows for
-- features their terms are silent about (noted inline below), so the "not stated" case
-- is real seed data rather than a state only the schema describes. Without it, Task 7's
-- LEFT JOIN and its "—" cell would ship never having rendered. The universal exclusions
-- (driving under influence, intentional damage, racing) stay FALSE on every policy —
-- that is what gives Task 7's HAVING SUM(pc.is_covered = TRUE) > 0 filter something to do.
-- ============================================================
INSERT INTO policy_coverage (policy_id, feature_id, is_covered, value_am, value_en, value_ru) VALUES
  -- Policy 1: Ավտո Ստանդարտ (Auto Standard, max 5,000,000)
  (1, 1, TRUE,  'Մինչև 5 000 000 ֏', 'Up to 5,000,000 ֏', 'До 5 000 000 ֏'),
  (1, 2, TRUE,  'Մինչև 2 000 000 ֏', 'Up to 2,000,000 ֏', 'До 2 000 000 ֏'),
  (1, 3, TRUE,  'Մինչև 3 000 000 ֏', 'Up to 3,000,000 ֏', 'До 3 000 000 ֏'),
  (1, 4, TRUE,  'Մինչև 5 000 000 ֏', 'Up to 5,000,000 ֏', 'До 5 000 000 ֏'),
  (1, 5, FALSE, NULL, NULL, NULL),
  (1, 6, FALSE, NULL, NULL, NULL),
  (1, 7, FALSE, NULL, NULL, NULL),
  (1, 8, FALSE, NULL, NULL, NULL),

  -- Policy 2: Ավտո Պրեմիում (Auto Premium, max 15,000,000)
  (2, 1, TRUE,  'Մինչև 15 000 000 ֏', 'Up to 15,000,000 ֏', 'До 15 000 000 ֏'),
  (2, 2, TRUE,  'Մինչև 10 000 000 ֏', 'Up to 10,000,000 ֏', 'До 10 000 000 ֏'),
  (2, 3, TRUE,  'Մինչև 8 000 000 ֏', 'Up to 8,000,000 ֏', 'До 8 000 000 ֏'),
  (2, 4, TRUE,  'Մինչև 15 000 000 ֏', 'Up to 15,000,000 ֏', 'До 15 000 000 ֏'),
  (2, 5, TRUE,  'Ներառված', 'Included', 'Включено'),
  (2, 6, FALSE, NULL, NULL, NULL),
  (2, 7, FALSE, NULL, NULL, NULL),
  (2, 8, FALSE, NULL, NULL, NULL),

  -- Policy 3: Ավտո Բեյսիք (Auto Basic — liability-only OSAGO product, max 2,000,000)
  (3, 2, TRUE,  'Մինչև 2 000 000 ֏', 'Up to 2,000,000 ֏', 'До 2 000 000 ֏'),
  (3, 1, FALSE, NULL, NULL, NULL),
  (3, 3, FALSE, NULL, NULL, NULL),
  (3, 4, FALSE, NULL, NULL, NULL),
  (3, 5, FALSE, NULL, NULL, NULL),
  (3, 6, FALSE, NULL, NULL, NULL),
  (3, 7, FALSE, NULL, NULL, NULL),
  (3, 8, FALSE, NULL, NULL, NULL),

  -- Policy 4: Առողջ Ընտանիք (Family Health, max 3,000,000)
  (4, 9,  TRUE,  'Մինչև 3 000 000 ֏', 'Up to 3,000,000 ֏', 'До 3 000 000 ֏'),
  (4, 10, TRUE,  'Մինչև 500 000 ֏', 'Up to 500,000 ֏', 'До 500 000 ֏'),
  (4, 11, TRUE,  'Մինչև 1 000 000 ֏', 'Up to 1,000,000 ֏', 'До 1 000 000 ֏'),
  (4, 12, TRUE,  'Մինչև 300 000 ֏', 'Up to 300,000 ֏', 'До 300 000 ֏'),
  (4, 13, FALSE, NULL, NULL, NULL),
  (4, 14, FALSE, NULL, NULL, NULL),
  (4, 15, FALSE, NULL, NULL, NULL),

  -- Policy 5: Անհատ Պլյուս (Individual Plus — includes dental per its description, max 1,500,000)
  (5, 9,  TRUE,  'Մինչև 1 500 000 ֏', 'Up to 1,500,000 ֏', 'До 1 500 000 ֏'),
  (5, 10, TRUE,  'Մինչև 300 000 ֏', 'Up to 300,000 ֏', 'До 300 000 ֏'),
  (5, 11, TRUE,  'Մինչև 500 000 ֏', 'Up to 500,000 ֏', 'До 500 000 ֏'),
  (5, 12, TRUE,  'Մինչև 150 000 ֏', 'Up to 150,000 ֏', 'До 150 000 ֏'),
  (5, 13, TRUE,  'Ներառված', 'Included', 'Включено'),
  (5, 14, FALSE, NULL, NULL, NULL),
  (5, 15, FALSE, NULL, NULL, NULL),

  -- Policy 6: Բժշկական Բեյսիք (Medical Basic — emergencies-focused, max 800,000)
  -- No row for feature 12 (prescription medication): this product's terms simply don't
  -- address it, which is the "not stated" state, not an exclusion.
  (6, 11, TRUE,  'Մինչև 800 000 ֏', 'Up to 800,000 ֏', 'До 800 000 ֏'),
  (6, 9,  TRUE,  'Մինչև 500 000 ֏', 'Up to 500,000 ֏', 'До 500 000 ֏'),
  (6, 10, FALSE, NULL, NULL, NULL),
  (6, 13, FALSE, NULL, NULL, NULL),
  (6, 14, FALSE, NULL, NULL, NULL),
  (6, 15, FALSE, NULL, NULL, NULL),

  -- Policy 7: Կյանքի Վահան (Life Shield, max 50,000,000)
  (7, 16, TRUE,  '50 000 000 ֏', '50,000,000 ֏', '50 000 000 ֏'),
  (7, 17, TRUE,  'Մինչև 50 000 000 ֏', 'Up to 50,000,000 ֏', 'До 50 000 000 ֏'),
  (7, 18, TRUE,  'Ներառված', 'Included', 'Включено'),
  (7, 19, FALSE, NULL, NULL, NULL),
  (7, 20, FALSE, NULL, NULL, NULL),
  (7, 21, FALSE, NULL, NULL, NULL),

  -- Policy 8: Ժամկետային Կյանք (Term Life — a plain term product, max 20,000,000)
  -- No rows for features 17/18 (terminal illness benefit, accidental death rider): this
  -- product doesn't offer those riders at all rather than excluding them, so it states
  -- nothing about them. Compare against Life Shield renders these as "—", not ✕.
  (8, 16, TRUE,  '20 000 000 ֏', '20,000,000 ֏', '20 000 000 ֏'),
  (8, 19, FALSE, NULL, NULL, NULL),
  (8, 20, FALSE, NULL, NULL, NULL),
  (8, 21, FALSE, NULL, NULL, NULL),

  -- Policy 9: Տուն Պրեմիում (Home Premium, max 80,000,000)
  (9, 22, TRUE,  'Մինչև 80 000 000 ֏', 'Up to 80,000,000 ֏', 'До 80 000 000 ֏'),
  (9, 23, TRUE,  'Մինչև 40 000 000 ֏', 'Up to 40,000,000 ֏', 'До 40 000 000 ֏'),
  (9, 24, TRUE,  'Մինչև 20 000 000 ֏', 'Up to 20,000,000 ֏', 'До 20 000 000 ֏'),
  (9, 25, TRUE,  'Մինչև 80 000 000 ֏', 'Up to 80,000,000 ֏', 'До 80 000 000 ֏'),
  (9, 26, FALSE, NULL, NULL, NULL),
  (9, 27, FALSE, NULL, NULL, NULL),
  (9, 28, FALSE, NULL, NULL, NULL),

  -- Policy 10: Բնակարան Ստանդարտ (Apartment Standard — fire + natural disasters only, per its
  -- description, max 30,000,000)
  -- No rows for features 23/24 (flood, theft/burglary): the policy covers fire and natural
  -- disasters and is silent on these, so they are "not stated" rather than excluded. This is
  -- the pair that makes the "—" cell visible when comparing against Home Premium.
  (10, 22, TRUE,  'Մինչև 30 000 000 ֏', 'Up to 30,000,000 ֏', 'До 30 000 000 ֏'),
  (10, 25, TRUE,  'Մինչև 30 000 000 ֏', 'Up to 30,000,000 ֏', 'До 30 000 000 ֏'),
  (10, 26, FALSE, NULL, NULL, NULL),
  (10, 27, FALSE, NULL, NULL, NULL),
  (10, 28, FALSE, NULL, NULL, NULL),

  -- Policy 11: Ճամփորդ Եվրոպա (Traveler Europe, max 10,000,000)
  (11, 29, TRUE,  'Մինչև 10 000 000 ֏', 'Up to 10,000,000 ֏', 'До 10 000 000 ֏'),
  (11, 30, TRUE,  'Ներառված', 'Included', 'Включено'),
  (11, 31, TRUE,  'Մինչև 500 000 ֏', 'Up to 500,000 ֏', 'До 500 000 ֏'),
  (11, 32, TRUE,  'Մինչև 200 000 ֏', 'Up to 200,000 ֏', 'До 200 000 ֏'),
  (11, 33, FALSE, NULL, NULL, NULL),
  (11, 34, FALSE, NULL, NULL, NULL),
  (11, 35, FALSE, NULL, NULL, NULL),

  -- Policy 12: Ճամփորդ Գլոբալ (Traveler Global — richer worldwide tier, incl. the extreme
  -- sports rider Europe doesn't offer, max 20,000,000)
  (12, 29, TRUE,  'Մինչև 20 000 000 ֏', 'Up to 20,000,000 ֏', 'До 20 000 000 ֏'),
  (12, 30, TRUE,  'Ներառված', 'Included', 'Включено'),
  (12, 31, TRUE,  'Մինչև 1 000 000 ֏', 'Up to 1,000,000 ֏', 'До 1 000 000 ֏'),
  (12, 32, TRUE,  'Մինչև 300 000 ֏', 'Up to 300,000 ֏', 'До 300 000 ֏'),
  (12, 34, TRUE,  'Ներառված', 'Included', 'Включено'),
  (12, 33, FALSE, NULL, NULL, NULL),
  (12, 35, FALSE, NULL, NULL, NULL);

-- ============================================================
-- USERS  (customers + admins, distinguished by `role`)
-- All seeded users share one dev password: InsureNow2026!
-- (bcrypt, 12 rounds — see docs/BUILD_PLAN.md Task 4)
-- ============================================================
-- Billing columns (country/city/address/id_document_number) are Task 8 additions —
-- seeded for the 8 customers so the checkout autofill has real data to demo against.
-- Admins are left NULL: they never buy a policy, so there's nothing to autofill.
INSERT INTO `user` (email, phone, password, first_name, last_name, role, is_active, country, city, address, id_document_number) VALUES
  -- customers (ids 1-8, same order/ids as before — purchased_policy/notification refs below rely on this)
  -- password for test users InsureNow2026!
  ('aram.petrosyan@mail.am',   '+374 91 111 001', '$2b$12$E9Q2YHjKvHtU07Wzn68Zw.znl4GgqezMIQK2ZccayfHij2LWdwvZm', 'Արամ',    'Պետրոսյան',   'customer', TRUE, 'Հայաստան', 'Երևան',    'Կոմիտասի պող. 14, բն. 22', 'AN0123456'),
  ('narine.hakobyan@mail.am',  '+374 93 111 002', '$2b$12$E9Q2YHjKvHtU07Wzn68Zw.znl4GgqezMIQK2ZccayfHij2LWdwvZm', 'Նարինե',  'Հակոբյան',    'customer', TRUE, 'Հայաստան', 'Երևան',    'Մաշտոցի պող. 41, բն. 9',   'AN0234567'),
  ('vardan.sargsyan@mail.am',  '+374 94 111 003', '$2b$12$E9Q2YHjKvHtU07Wzn68Zw.znl4GgqezMIQK2ZccayfHij2LWdwvZm', 'Վարդան',  'Սարգսյան',    'customer', TRUE, 'Հայաստան', 'Գյումրի',  'Աբովյան փող. 7',           'AN0345678'),
  ('mari.avetisyan@mail.am',   '+374 95 111 004', '$2b$12$E9Q2YHjKvHtU07Wzn68Zw.znl4GgqezMIQK2ZccayfHij2LWdwvZm', 'Մարի',    'Ավետիսյան',   'customer', TRUE, 'Հայաստան', 'Երևան',    'Սայաթ-Նովայի պող. 18',     'AN0456789'),
  ('hovhannes.grigoryan@mail.am', '+374 77 111 005', '$2b$12$E9Q2YHjKvHtU07Wzn68Zw.znl4GgqezMIQK2ZccayfHij2LWdwvZm', 'Հովհաննես', 'Գրիգորյան', 'customer', TRUE, 'Հայաստան', 'Վանաձոր',  'Տիգրան Մեծի փող. 33',      'AN0567890'),
  ('anna.karapetyan@mail.am',  '+374 91 111 006', '$2b$12$E9Q2YHjKvHtU07Wzn68Zw.znl4GgqezMIQK2ZccayfHij2LWdwvZm', 'Աննա',    'Կարապետյան',  'customer', TRUE, 'Հայաստան', 'Երևան',    'Բաղրամյան պող. 5, բն. 3',  'AN0678901'),
  ('karen.mkrtchyan@mail.am',  '+374 93 111 007', '$2b$12$E9Q2YHjKvHtU07Wzn68Zw.znl4GgqezMIQK2ZccayfHij2LWdwvZm', 'Կարեն',   'Մկրտչյան',    'customer', TRUE, 'Հայաստան', 'Երևան',    'Խանջյան փող. 12',          'AN0789012'),
  ('lusine.danielyan@mail.am', '+374 94 111 008', '$2b$12$E9Q2YHjKvHtU07Wzn68Zw.znl4GgqezMIQK2ZccayfHij2LWdwvZm', 'Լուսինե', 'Դանիելյան',   'customer', TRUE, 'Հայաստան', 'Աբովյան',  'Երևանյան փող. 26',         'AN0890123'),
  -- admins (ids 9-10)
  ('admin@insurenow.am',       '+374 10 000 001', '$2b$12$E9Q2YHjKvHtU07Wzn68Zw.znl4GgqezMIQK2ZccayfHij2LWdwvZm', 'Տիգրան',  'Ադմինյան',    'admin',    TRUE, NULL, NULL, NULL, NULL),
  ('moderator@insurenow.am',   '+374 10 000 002', '$2b$12$E9Q2YHjKvHtU07Wzn68Zw.znl4GgqezMIQK2ZccayfHij2LWdwvZm', 'Սոնա',    'Հայրապետյան', 'admin',    TRUE, NULL, NULL, NULL, NULL);

-- ============================================================
-- PURCHASED POLICIES
-- ============================================================
-- calculated_price and rating_inputs are recomputed through shared/pricing.js (Task 6.2),
-- not pasted by hand — see the Task 6.4 worked table in docs/BUILD_PLAN.md and the
-- verification script run against the engine before these values were written here.
-- Every purchase date range below was already fixed when these prices were derived, so
-- `days` (end_date - start_date) matches the day counts assumed by rating_inputs exactly
-- (row 7's 2024-01-01..2044-01-01 span is the 7305-day/20-year term, five leap days
-- included, matching the max_duration_days fix from Task 6.1).
-- Task 6 amendment: repriced for base_price-as-monthly + the new 500 ֏ fee / DB-driven
-- annual_discount_percent formula (shared/pricing.js). These predate the monthly/annual
-- choice, so they're priced as the new default -- monthly plan, no discount -- via the
-- same engine, not hand-computed.
-- Repriced again: no risk factor is below 1.00 any more (see RISK_FACTORS in
-- shared/pricing.js) -- rows 2, 4, 5, 7 and 9 use a Health/Life/Property band that was
-- rescaled, so their totals moved; rows using Auto or Travel are untouched by that change.
-- Repriced a third time: the 500 ֏ service fee is removed outright (Task 6 amendment) --
-- every row drops by exactly 500.
--
-- payment_frequency (Task 8): the 9 non-Travel rows are 'monthly' — these predate the
-- monthly/annual/once choice, and the Task 6.5 reprice note already established "monthly
-- plan, no discount" as their computed basis. The two Travel rows (3, 10) are 'once'
-- (Task 21): Travel is always one payment, and shared/pricing.js accepts nothing else for it.
-- discount_percent/discount_amount are 0 on every seeded row: they are all monthly-plan
-- purchases, and the discount only applies to the annual plan.
--
-- DATES ARE RELATIVE TO THE DAY THE SEED RUNS, PRICES ARE NOT. Auto-lapse
-- (utils/purchasedPolicy.js's syncLapsedPurchasedPolicies) expires a purchase the moment
-- end_date or next_payment_date passes. Any fixed calendar date for a row meant to read as
-- ACTIVE therefore goes stale: the Task 9.2 amendment shifted these rows to suit a clock
-- reading 2026-09-12, and five weeks later the flagship "pay now" demo (row 1) had already
-- lapsed. So the active rows are anchored on CURDATE() instead, and a fresh
-- `npm run db:setup && npm run db:seed` shows the same spread of states on any day.
--
-- How each active row's dates are built (the @due_N / @start_N variables set just below):
--   due               = CURDATE() + N days, moved on to the 1st of the next month if it
--                       lands on the 29th-31st                (N picked per row, see list)
--   start_date        = due - P months      (P = completed payments seeded for that row)
--   end_date          = start_date + 12 months
--   next_payment_date = start_date + P months  (= due)
--   payment k         = start_date + (k - 1) months
-- The 29th-31st nudge keeps start_date on day 1-28, where adding months never clamps
-- (MySQL turns Mar 31 - 1 month into Feb 28, which would land a "due tomorrow" row three
-- days in the PAST) and where MySQL's DATE_ADD and JS setMonth() agree on every later
-- instalment date. It moves a due date at most three days later, still inside each row's
-- band below. next_payment_date is therefore exactly what
-- utils/purchaseDates.js's nextPaymentDateAfter(start_date, 'monthly', P, 12) produces —
-- so paying the next instalment advances it to start + (P + 1) months, one period later,
-- rather than back to a date already in the past. (The earlier hand-picked dates broke
-- that: paying row 1's third instalment re-derived its due date months behind
-- "today" and the policy lapsed on the next page load.) Every term stays exactly 12 whole
-- months, so the month count monthsBetween() derives — Auto/Health/Life/Property are priced
-- per month, not per day — and with it calculated_price, instalment_count/instalment_amount
-- and rating_inputs are unchanged. N is at most 25, which keeps start_date (and every
-- payment) at least three days in the past whatever month the seed runs in.
--   row 1, row 6, row 9         — due within 14 days (N = 8, 10, 1): exercises the .pp-due
--                                 callout. Row 1 is the flagship "pay now" demo, with two
--                                 instalments already paid (P = 2) and real history to show.
--   row 2, row 4, row 5, row 11 — due further out (N = 21, 25, 23, 18): active, callout
--                                 hidden, still payable via a direct link (decision D42).
--   row 7  — fixed dates (2024-01-01..2044-01-01, next_payment_date 2024-02-01): a 20-year
--            term nowhere near ending, auto-expired anyway because nobody has paid since
--            the first instalment — the "missed payment" lapse path.
--   row 10 — fixed dates (end_date 2025-08-10, already past): auto-expired by end date —
--            the "term simply ended" lapse path, distinct from row 7's.
-- Rows 3 (expired) and 8 (cancelled) keep fixed dates too — they demonstrate those states
-- directly via status_id, unaffected by any of this.
-- The SETs are plain user variables: not one of the statements MySQL implicitly commits on,
-- so scripts/db-seed.js's single transaction around this file still rolls all of it back.
-- references (INS-2025-…) are literals and keep their original years.
--
-- instalment_count / instalment_amount (Task 17): the plan each row was sold on — 12
-- monthly instalments for the 1-year rows, 240 for row 7's 20 years, and 1 × the total for
-- the two Travel rows (3, 10). Every pair multiplies back to calculated_price exactly
-- (chk_pp_instalments), and each amount is the same figure as that purchase's first
-- payment below.
--
-- base_price (Task 19): each row's policy base_price, as in the POLICIES block above, which
-- is what it was priced from.
--
-- rating_inputs.factors (Task 18): the multiplier each chosen option was priced at, from
-- shared/pricing.js's RISK_FACTORS — the same shape checkout writes, so every row explains
-- its own calculated_price without the code.
SET @due1   = DATE_ADD(CURDATE(), INTERVAL  8 DAY);
SET @due2   = DATE_ADD(CURDATE(), INTERVAL 21 DAY);
SET @due4   = DATE_ADD(CURDATE(), INTERVAL 25 DAY);
SET @due5   = DATE_ADD(CURDATE(), INTERVAL 23 DAY);
SET @due6   = DATE_ADD(CURDATE(), INTERVAL 10 DAY);
SET @due9   = DATE_ADD(CURDATE(), INTERVAL  1 DAY);
SET @due11  = DATE_ADD(CURDATE(), INTERVAL 18 DAY);
SET @start1  = DATE_SUB(IF(DAY(@due1)  > 28, DATE_ADD(LAST_DAY(@due1),  INTERVAL 1 DAY), @due1),  INTERVAL 2 MONTH);
SET @start2  = DATE_SUB(IF(DAY(@due2)  > 28, DATE_ADD(LAST_DAY(@due2),  INTERVAL 1 DAY), @due2),  INTERVAL 1 MONTH);
SET @start4  = DATE_SUB(IF(DAY(@due4)  > 28, DATE_ADD(LAST_DAY(@due4),  INTERVAL 1 DAY), @due4),  INTERVAL 1 MONTH);
SET @start5  = DATE_SUB(IF(DAY(@due5)  > 28, DATE_ADD(LAST_DAY(@due5),  INTERVAL 1 DAY), @due5),  INTERVAL 1 MONTH);
SET @start6  = DATE_SUB(IF(DAY(@due6)  > 28, DATE_ADD(LAST_DAY(@due6),  INTERVAL 1 DAY), @due6),  INTERVAL 1 MONTH);
SET @start9  = DATE_SUB(IF(DAY(@due9)  > 28, DATE_ADD(LAST_DAY(@due9),  INTERVAL 1 DAY), @due9),  INTERVAL 1 MONTH);
SET @start11 = DATE_SUB(IF(DAY(@due11) > 28, DATE_ADD(LAST_DAY(@due11), INTERVAL 1 DAY), @due11), INTERVAL 1 MONTH);
INSERT INTO purchased_policy (reference, user_id, policy_id, start_date, end_date, status_id, base_price, calculated_price, instalment_count, instalment_amount, rating_inputs, billing_details, payment_frequency, discount_percent, discount_amount, next_payment_date) VALUES
  -- Արամ — ավտո + բժշկական
  -- start_date is two months before next_payment_date, not one, because this purchase has
  -- TWO seeded payments (see the payment block below) and is the one with real payment
  -- history to render — it's the flagship "pay now" demo, due in about 8 days.
  ('INS-2025-00001', 1, 1, @start1, DATE_ADD(@start1, INTERVAL 12 MONTH), 1, 45000.00, 594000.00, 12, 49500.00, '{"vehicleAgeBand":"4-10","factors":{"vehicleAgeBand":1.1}}', '{"fullName":"Արամ Պետրոսյան","country":"Հայաստան","city":"Երևան","address":"Կոմիտասի պող. 14, բն. 22","idDocumentNumber":"AN0123456"}', 'monthly', 0.00, 0.00, DATE_ADD(@start1, INTERVAL 2 MONTH)),   -- active, due soon
  ('INS-2025-00002', 1, 4, @start2, DATE_ADD(@start2, INTERVAL 12 MONTH), 1, 85000.00, 1132200.00, 12, 94350.00, '{"ageBand":"31-45","chronic":false,"factors":{"ageBand":1.11,"chronic":1}}', '{"fullName":"Արամ Պետրոսյան","country":"Հայաստան","city":"Երևան","address":"Կոմիտասի պող. 14, բն. 22","idDocumentNumber":"AN0123456"}', 'monthly', 0.00, 0.00, DATE_ADD(@start2, INTERVAL 1 MONTH)),   -- active, healthy
  -- Նարինե — ճամփորդություն (ավարտված)
  ('INS-2024-00003', 2, 11, '2024-06-01', '2024-06-15', 2, 8000.00, 16000.00, 1, 16000.00, '{"travellerAge":"under65","factors":{"travellerAge":1}}', '{"fullName":"Նարինե Հակոբյան","country":"Հայաստան","city":"Երևան","address":"Մաշտոցի պող. 41, բն. 9","idDocumentNumber":"AN0234567"}', 'once', 0.00, 0.00, NULL),   -- expired
  ('INS-2025-00004', 2, 5,  @start4, DATE_ADD(@start4, INTERVAL 12 MONTH), 1, 55000.00, 660000.00, 12, 55000.00, '{"ageBand":"18-30","chronic":false,"factors":{"ageBand":1,"chronic":1}}', '{"fullName":"Նարինե Հակոբյան","country":"Հայաստան","city":"Երևան","address":"Մաշտոցի պող. 41, բն. 9","idDocumentNumber":"AN0234567"}', 'monthly', 0.00, 0.00, DATE_ADD(@start4, INTERVAL 1 MONTH)),  -- active, healthy
  -- Վարդան — տուն + ավտո
  ('INS-2025-00005', 3, 9,  @start5, DATE_ADD(@start5, INTERVAL 12 MONTH), 1, 95000.00, 1265400.00, 12, 105450.00, '{"buildingAge":"10-30","securitySystem":true,"factors":{"buildingAge":1.11,"securitySystem":1}}', '{"fullName":"Վարդան Սարգսյան","country":"Հայաստան","city":"Գյումրի","address":"Աբովյան փող. 7","idDocumentNumber":"AN0345678"}', 'monthly', 0.00, 0.00, DATE_ADD(@start5, INTERVAL 1 MONTH)),  -- active, healthy
  ('INS-2024-00006', 3, 2,  @start6, DATE_ADD(@start6, INTERVAL 12 MONTH), 1, 120000.00, 1440000.00, 12, 120000.00, '{"vehicleAgeBand":"0-3","factors":{"vehicleAgeBand":1}}', '{"fullName":"Վարդան Սարգսյան","country":"Հայաստան","city":"Գյումրի","address":"Աբովյան փող. 7","idDocumentNumber":"AN0345678"}', 'monthly', 0.00, 0.00, DATE_ADD(@start6, INTERVAL 1 MONTH)), -- active, due soon
  -- Մարի — կյանք
  ('INS-2024-00007', 4, 7,  '2024-01-01', '2044-01-01', 1, 75000.00, 25740000.00, 240, 107250.00, '{"ageBand":"31-45","smoker":false,"factors":{"ageBand":1.43,"smoker":1}}', '{"fullName":"Մարի Ավետիսյան","country":"Հայաստան","city":"Երևան","address":"Սայաթ-Նովայի պող. 18","idDocumentNumber":"AN0456789"}', 'monthly', 0.00, 0.00, '2024-02-01'),  -- still says active, but auto-expires (missed payment) — 20-year term
  -- Հովհաննես — ավտո (չեղյալ)
  ('INS-2024-00008', 5, 3,  '2024-05-01', '2025-05-01', 3, 25000.00, 360000.00, 12, 30000.00, '{"vehicleAgeBand":"11+","factors":{"vehicleAgeBand":1.2}}', '{"fullName":"Հովհաննես Գրիգորյան","country":"Հայաստան","city":"Վանաձոր","address":"Տիգրան Մեծի փող. 33","idDocumentNumber":"AN0567890"}', 'monthly', 0.00, 0.00, NULL),  -- cancelled, nothing further due
  -- Աննա — բժշկական
  ('INS-2025-00009', 6, 6,  @start9, DATE_ADD(@start9, INTERVAL 12 MONTH), 1, 30000.00, 758160.00, 12, 63180.00, '{"ageBand":"46-60","chronic":true,"factors":{"ageBand":1.56,"chronic":1.35}}', '{"fullName":"Աննա Կարապետյան","country":"Հայաստան","city":"Երևան","address":"Բաղրամյան պող. 5, բն. 3","idDocumentNumber":"AN0678901"}', 'monthly', 0.00, 0.00, DATE_ADD(@start9, INTERVAL 1 MONTH)),  -- active, due soon
  -- Կարեն — ճամփորդություն + ավտո
  ('INS-2025-00010', 7, 12, '2025-05-10', '2025-08-10', 1, 15000.00, 197143.00, 1, 197143.00, '{"travellerAge":"under65","factors":{"travellerAge":1}}', '{"fullName":"Նարինե Հակոբյան","country":"Հայաստան","city":"Երևան","address":"Մաշտոցի պող. 41, բն. 9","idDocumentNumber":"AN0234567"}', 'once', 0.00, 0.00, NULL),  -- still says active, but auto-expires (term ended over a year ago)
  ('INS-2025-00011', 7, 1,  @start11, DATE_ADD(@start11, INTERVAL 12 MONTH), 1, 45000.00, 540000.00, 12, 45000.00, '{"vehicleAgeBand":"0-3","factors":{"vehicleAgeBand":1}}', '{"fullName":"Կարեն Մկրտչյան","country":"Հայաստան","city":"Երևան","address":"Խանջյան փող. 12","idDocumentNumber":"AN0789012"}', 'monthly', 0.00, 0.00, DATE_ADD(@start11, INTERVAL 1 MONTH));  -- active, healthy

-- ============================================================
-- PAYMENTS
-- ============================================================
-- Task 8 reinterprets what `amount` records: a purchase made through the live checkout
-- charges only the FIRST instalment (shared/pricing.js's period.amount), not the whole
-- term — see docs/TRANSACTIONS.md. These 9 monthly-plan rows are recomputed to match
-- (calculated_price ÷ term-in-months; every one divides evenly, no rounding involved):
--   1: 594,000/12=49,500   2: 1,132,200/12=94,350   4: 660,000/12=55,000
--   5: 1,265,400/12=105,450   6: 1,440,000/12=120,000   7: 25,740,000/240=107,250
--   8: 360,000/12=30,000 (refunded — the one instalment actually paid before cancellation)
--   9: 758,160/12=63,180   11: 540,000/12=45,000
-- Rows 3 and 10 (Travel: policy_id 11 and 12) are untouched — Travel has no instalment
-- concept, it is always paid in full, once (row 10 is 15,000 / 7 x 92 days = 197,142.86,
-- i.e. 197,143 now that prices round to the whole dram; it read 197,140 while the engine
-- rounded to 10 ֏). provider is the cosmetic card network / wallet
-- name shown on the confirmation page; NULL for bank_transfer/cash, which have none.
-- card_first4/card_last4 are the truncated record of the card used, and their first digit
-- matches the network in `provider` the same way the live checkout derives it
-- (utils/cardBrand.js): Visa 4…, MasterCard 5…, ArCa 9…. NULL wherever no card was
-- involved — the bank_transfer, cash and wallet rows.
-- payment_date values for the active purchases are built from the same @start_N as the
-- purchase itself: instalment k is paid on start_date + (k - 1) months, so a payment never
-- predates the policy it belongs to and never lies in the future (see the PURCHASED
-- POLICIES comment). Rows 3, 7, 8, 10 keep fixed dates, like their purchases.
-- instalment_no (Task 17): which instalment each row paid — 1 everywhere, except purchase
-- 1's second payment, which is instalment 2.
INSERT INTO payment (purchased_policy_id, payment_date, status_id, payment_method, provider, card_first4, card_last4, amount, instalment_no) VALUES
  (1,  TIMESTAMP(@start1, '10:30:00'), 5, 'card',            'Visa',       '4118', '3042',  49500.00, 1),
  (2,  TIMESTAMP(@start2, '11:00:00'), 5, 'card',            'ArCa',       '9860', '7715',  94350.00, 1),
  (3,  '2024-06-01 09:15:00', 5, 'online_wallet',   'Idram',      NULL,   NULL,    16000.00, 1),
  (4,  TIMESTAMP(@start4, '14:20:00'), 5, 'bank_transfer',   NULL,         NULL,   NULL,    55000.00, 1),
  (5,  TIMESTAMP(@start5, '16:00:00'), 5, 'card',            'MasterCard', '5375', '2210', 105450.00, 1),
  (6,  TIMESTAMP(@start6, '10:00:00'), 5, 'cash',            NULL,         NULL,   NULL,   120000.00, 1),
  (7,  '2024-01-01 09:00:00', 5, 'bank_transfer',   NULL,         NULL,   NULL,   107250.00, 1),
  (8,  '2024-05-01 12:00:00', 7, 'card',            'Visa',       '4314', '9087',  30000.00, 1),  -- refunded
  (9,  TIMESTAMP(@start9, '13:30:00'), 5, 'card',            'ArCa',       '9860', '4433',  63180.00, 1),
  (10, '2025-05-10 15:00:00', 5, 'online_wallet',   'Idram',      NULL,   NULL,   197143.00, 1),
  (11, TIMESTAMP(@start11, '11:30:00'), 5, 'card',            'Visa',       '4118', '6690',  45000.00, 1),
  -- A SECOND instalment on purchase 1 (Task 9.1). Every other purchase here has exactly
  -- one payment, which is what let the confirmation page get away with an unordered
  -- `JOIN payment` for so long — with two rows that join returns two and picks one
  -- arbitrarily, so this row is the fixture that both proves the bug and verifies its fix.
  -- It is also what gives /my-policies/1 a real payment history to render. purchase 1's
  -- next_payment_date above is start_date + 2 months to stay consistent with it: two of
  -- twelve monthly instalments paid means the third is what's next.
  (1,  TIMESTAMP(DATE_ADD(@start1, INTERVAL 1 MONTH), '10:05:00'), 5, 'card',            'Visa',       '4118', '3042',  49500.00, 2);

-- ============================================================
-- CLAIMS
-- ============================================================
-- incident_location / estimated_amount / note: added for Task 9 (D34, D35). The four
-- original rows predate both columns, so this fills them in rather than leaving every
-- seeded claim NULL — a claim-detail page with real data in every field is a better demo
-- than one that only shows placeholders on freshly-submitted claims. Row 1 shows the
-- partial-coverage case the note column exists for; row 4 shows a rejection reason. Row 3's
-- estimated_amount is left NULL on purpose: its own description states the cost in EUR (a
-- foreign travel claim), and guessing an exchange rate here would invent a number the
-- column was never given.
--
-- reference (Task 9.1): hardcoded literals, exactly as purchased_policy.reference already
-- is. The INSERT is ordered and ids auto-increment from 1, so every value below is
-- byte-identical to what utils/references.js's formatClaimReference(year, id) produces for
-- that row — seeded and live-submitted claims tell the same story. The year is the year of
-- claim_date, matching how INS-2024-00003 takes its year from its own purchase.
--
-- The last nine rows are deliberate fixtures, not filler: rows 5-13 all belong to user 1
-- (Արամ, who holds purchased policies 1 and 2) so that /claims has 9 VISIBLE claims and
-- genuinely pages at PAGE_SIZE 8 — the same reasoning policyController gives for choosing
-- a page size that doesn't fit the seed on one page. Row 5 is withdrawn (is_deleted) and
-- row 6 is a draft, which are the only fixtures that exercise the hidden-from-customer
-- path, the admin "Withdrawn" marker, the blocked document download, and the NULL
-- reference a draft legitimately carries.
INSERT INTO claim (reference, purchased_policy_id, incident_location, estimated_amount, description, incident_date, claim_date, status_id, note, is_deleted, deleted_at) VALUES
  -- Արամ — ավտո վթար
  ('CLM-2025-00001', 1, 'Երևան, Կիևյան կամուրջ', 350000.00, 'Ավտոմեքենան բախվել է Կիևյան կամրջի մոտ։ Առջևի бампернere և ձախ դռան վնաս կա։ Վնասի գնահատական՝ մոտ 350,000 դրամ։', '2025-03-15', '2025-03-16 09:00:00', 10, 'Հաստատված է 80% ծածկույթով՝ ներկայացված վնասագիրը մասնակի էր։', FALSE, NULL),  -- approved, partial coverage
  -- Վարդան — բնակարան ջրհեղեղ
  ('CLM-2025-00002', 5, 'Երևան, Կոմիտասի պող. 48', 1200000.00, 'Վերին հարկի խողովակի պայթյունի հետևանքով բնակարանի առաստաղն ու հատակը վնասվել են։ Գնահատական՝ 1,200,000 դրամ։', '2025-02-20', '2025-02-21 10:30:00', 9, NULL, FALSE, NULL),   -- reviewing, no decision yet
  -- Նարինե — ճամփորդության ժամանակ բժշկական
  ('CLM-2024-00003', 3, 'Փարիզ, Ֆրանսիա', NULL, 'Փարիզում ճամփորդության ժամանակ ատամի սուր ցավ և արտակարգ բժշկական օգնություն։ Ծախս՝ €180։', '2024-06-08', '2024-06-09 14:00:00', 10, 'Հաստատված է ամբողջությամբ։', FALSE, NULL),  -- approved in full
  -- Կարեն — ավտո քերծվածք
  ('CLM-2025-00004', 11, 'Երևան, կայանատեղի', NULL, 'Կայանատեղիում անհայտ մեքենա քերծել է ավտոմեքենայի աջ կողմը։ Ներկման ծախս անհրաժեշտ է։', '2025-03-10', '2025-03-11 08:30:00', 11, 'Մերժված է՝ երրորդ անձի կողմից հասցված վնասը ապահովագրված չէ այս պայմանագրով։', FALSE, NULL), -- rejected
  -- Արամ — հետ կանչված դիմում. Ունի փաստաթուղթ, որի ԱՆՈՒՆԸ ադմինը տեսնում է, բայց բացել չի կարող։
  ('CLM-2025-00005', 2, 'Երևան, Աբովյան փող. 3', 90000.00, 'Ատամնաբուժական այց, որի ծախսերը հետո ծածկվեցին գործատուի կողմից։ Դիմումը հետ եմ կանչում։', '2025-05-04', '2025-05-05 11:15:00', 8, NULL, TRUE, '2025-05-06 09:20:00'),  -- withdrawn by the customer
  -- Արամ — սևագիր. Ոչ մի պարտադիր դաշտ լրացված չէ, հղում չկա — հենց դա է սևագրի իմաստը։
  (NULL, 1, 'Երևան, Բագրատունյաց', NULL, NULL, NULL, '2025-06-01 18:40:00', 12, NULL, FALSE, NULL),  -- draft: no description, no incident_date, no reference
  -- Արամ — ևս յոթ դիմում, որպեսզի /claims-ը իրական էջատում ունենա
  ('CLM-2025-00007', 1, 'Երևան, Սարյան փող.', 120000.00, 'Կայանված մեքենայի հայելին կոտրվել է։', '2025-06-10', '2025-06-11 09:00:00', 8, NULL, FALSE, NULL),
  ('CLM-2025-00008', 2, 'Երևան, Արշակունյաց', 65000.00, 'Շտապ բժշկական այց ջերմության պատճառով։', '2025-06-20', '2025-06-21 14:30:00', 9, NULL, FALSE, NULL),
  ('CLM-2025-00009', 1, 'Աշտարակ', 240000.00, 'Կարկուտից մեքենայի կապոտի վնաս։', '2025-07-02', '2025-07-03 10:05:00', 10, 'Հաստատված է ամբողջությամբ։', FALSE, NULL),
  ('CLM-2025-00010', 2, 'Երևան, Նոր Նորք', 45000.00, 'Դեղորայքի փոխհատուցման դիմում։', '2025-07-15', '2025-07-16 08:20:00', 11, 'Մերժված է՝ նշված դեղերը ծածկույթի ցանկում չեն։', FALSE, NULL),
  ('CLM-2025-00011', 1, 'Երևան, Դավթաշեն', 310000.00, 'Հետընթացի ժամանակ բախում ցանկապատին։', '2025-08-01', '2025-08-02 16:45:00', 9, NULL, FALSE, NULL),
  ('CLM-2025-00012', 2, 'Գյումրի', 88000.00, 'Ձեռքի կոտրվածք, շտապ օգնություն և գիպս։', '2025-08-19', '2025-08-20 12:00:00', 8, NULL, FALSE, NULL),
  ('CLM-2025-00013', 1, 'Երևան, Երևան Մոլ', 150000.00, 'Կայանատեղիում դռան վնաս անհայտ մեքենայից։', '2025-09-05', '2025-09-06 19:10:00', 8, NULL, FALSE, NULL);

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
  (4, '/uploads/claims/4/scratch_photo.jpg',    'scratch_photo.jpg',   'image/jpeg'),
  -- Claim 5 is withdrawn. This row exists so the withdrawn-claim path has something to
  -- render: an admin sees the file's NAME on the claim, and the download route refuses it
  -- for everyone — owner and admin alike — because it is the customer's personal data.
  (5, '/uploads/claims/5/dental_invoice.pdf',   'dental_invoice.pdf',  'application/pdf');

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

-- ============================================================
-- COMPANY REVIEWS  (Task 15)
-- Every reviewer below really is that company's customer in the purchased_policy block
-- above — the same rule the live app enforces (utils/companyRating.js's canReviewCompany):
--   company 1 Ararat   <- users 1, 3, 7  (policies 1, 2, 9)
--   company 2 Cascade  <- users 1, 2, 4  (policies 4, 5, 7)
--   company 3 Shield   <- user 5         (policy 3, cancelled — still counts)
--   company 4 Vita     <- users 2, 6     (policies 6, 11)
--   company 5 ProGuard <- user 7         (policy 12)
-- User 8 (Lusine) owns no policy, so she can't review anyone: the demo account for the
-- "only customers can rate" message. Comments are customers' own words, Armenian like
-- the rest of the seed, and not translated (same as claim.description).
-- ============================================================
INSERT INTO company_review (company_id, user_id, stars, comment, created_at) VALUES
  (1, 1, 5, 'Վթարից հետո դիմումս արագ հաստատեցին, աշխատակիցները շատ օգնեցին։',              '2025-03-25 10:00:00'),
  (1, 3, 5, 'Պայմանները հստակ են, զանգերին միշտ պատասխանում են։',                            '2025-11-02 18:20:00'),
  (1, 7, 4, 'Քերծվածքի դիմումը մերժեցին, բայց պատճառը մանրամասն բացատրեցին։',               '2025-03-20 09:45:00'),
  (2, 4, 5, 'Կյանքի ապահովագրությունը ձևակերպեցին մեկ օրում։',                                '2024-02-10 12:00:00'),
  (2, 1, 4, 'Լավ ծածկույթ է, բայց գինը մի փոքր բարձր է։',                                     '2026-04-05 20:10:00'),
  (2, 2, 4, NULL,                                                                              '2026-03-15 08:30:00'),
  (3, 5, 4, 'Չեղարկումը հեշտ էր, գումարը վերադարձրին առանց խնդիրների։',                      '2025-05-10 14:00:00'),
  (4, 2, 4, 'Փարիզում բժշկական ծախսը ամբողջությամբ փոխհատուցեցին։',                           '2024-06-20 16:30:00'),
  (4, 6, 3, 'Կլինիկաների ցանկը փոքր է, հաճախ երկար սպասում եմ։',                              '2026-05-12 11:15:00'),
  (5, 7, 3, 'Ճամփորդության ընթացքում ամեն ինչ նորմալ էր, բայց կայքն անհարմար է։',           '2025-08-15 19:00:00');

-- The rating cache, filled by the SAME aggregate utils/companyRating.js's
-- recomputeCompanyRating() runs after every review write — so these numbers are derived,
-- not typed: Ararat 4.7 (3), Cascade 4.3 (3), Shield 4.0 (1), VitaSecure 3.5 (2),
-- ProGuard 3.0 (1). An UPDATE, not DDL, so db-seed.js's single transaction still covers it.
UPDATE insurance_company c
SET c.rating = (SELECT ROUND(AVG(r.stars), 1) FROM company_review r
                WHERE r.company_id = c.id AND r.is_hidden = FALSE),
    c.rating_count = (SELECT COUNT(*) FROM company_review r
                      WHERE r.company_id = c.id AND r.is_hidden = FALSE);
