-- ============================================================
--  Online Insurance System — MySQL Database Schema
--  Ticket #48
-- ============================================================

CREATE DATABASE IF NOT EXISTS insurance_system
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE insurance_system;

-- ============================================================
-- 1. STATUS TYPE  (claim | purchase | payment)
-- ============================================================
CREATE TABLE status_type (
  id        TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name      VARCHAR(50) NOT NULL UNIQUE   -- 'claim', 'purchase', 'payment'
);

-- ============================================================
-- 2. STATUS  (reusable across claims / purchases / payments)
--    Deliberately NOT translated at the DB level. This is a small, fixed vocabulary
--    (11 rows total, never added to at runtime) — not authored content. It is
--    translated the same way as any other UI label: locales/*.json, keyed by
--    status.name ('active', 'approved', ...). Do not add name_am/en/ru here.
-- ============================================================
CREATE TABLE status (
  id             SMALLINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  status_type_id TINYINT UNSIGNED  NOT NULL,
  name           VARCHAR(50)       NOT NULL,   -- e.g. 'active', 'submitted', 'pending'
  description    VARCHAR(255),
  CONSTRAINT fk_status_type FOREIGN KEY (status_type_id)
    REFERENCES status_type(id) ON UPDATE CASCADE,
  UNIQUE KEY uq_status_type_name (status_type_id, name)
);

-- ============================================================
-- 3. POLICY TYPE
--    Translated content: name/description exist once per locale (am/en/ru).
--    _am columns are the source of truth and are NOT NULL; _en/_ru are nullable —
--    the application falls back to _am when a translation is missing.
-- ============================================================
CREATE TABLE policy_type (
  id             TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name_am        VARCHAR(100) NOT NULL,   -- 'Ավտո', 'Առողջություն', 'Կյանք' …
  name_en        VARCHAR(100),            -- 'Auto', 'Health', 'Life' …
  name_ru        VARCHAR(100),            -- 'Авто', 'Здоровье', 'Жизнь' …
  description_am TEXT,
  description_en TEXT,
  description_ru TEXT,
  UNIQUE KEY uq_policy_type_name_am (name_am)
);

-- ============================================================
-- 4. INSURANCE COMPANY
--    name is per-locale. For these companies this is closer to transliteration than
--    translation (e.g. "Կասկադ Լայֆ" -> "Cascade Life") — the site still needs a
--    readable name in each script. name_am is the source of truth and NOT NULL;
--    name_en/name_ru are nullable, with fallback to name_am in the application.
--
--    rating / rating_count (Task 15) are a CACHE, never typed in by anyone. They are the
--    average stars (0–5, one decimal, e.g. 4.3) and count of this company's visible
--    customer reviews (company_review below): rating = ROUND(AVG(stars), 1) over the rows
--    with is_hidden = FALSE — the same 5-star scale customers rate on. (Before Task 15
--    this was an admin-typed 0–10 number, DECIMAL(3,1).) Kept
--    as columns rather than computed on every read because ~15 pages, the browse filter
--    and three ORDER BYs all read c.rating — so they stay a plain column read. Recomputed
--    by utils/companyRating.js's recomputeCompanyRating() inside the SAME transaction as
--    every write to company_review, so the cache can never disagree with the reviews.
--    NULL rating = no visible reviews yet.
-- ============================================================
CREATE TABLE insurance_company (
  id       INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name_am  VARCHAR(150) NOT NULL,
  name_en  VARCHAR(150),
  name_ru  VARCHAR(150),
  rating   DECIMAL(2,1),
  rating_count INT UNSIGNED NOT NULL DEFAULT 0,
  site_url VARCHAR(255),
  email    VARCHAR(150),
  phone    VARCHAR(30),
  logo_url VARCHAR(255),
  CONSTRAINT chk_company_rating CHECK (rating BETWEEN 0 AND 5),
  INDEX idx_company_name_am (name_am)
);

-- ============================================================
-- 5. POLICY
--    Translated content: title/details exist once per locale, same _am-source-of-truth
--    pattern as policy_type and insurance_company above.
-- ============================================================
CREATE TABLE policy (
  id                  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id          INT UNSIGNED     NOT NULL,
  policy_type_id      TINYINT UNSIGNED NOT NULL,
  title_am            VARCHAR(200)     NOT NULL,   -- source of truth
  title_en            VARCHAR(200),                -- nullable, falls back to title_am
  title_ru            VARCHAR(200),                -- nullable, falls back to title_am
  details_am          TEXT,
  details_en          TEXT,
  details_ru          TEXT,
  max_coverage_amount DECIMAL(15,2)    NOT NULL,
  min_duration_days   SMALLINT UNSIGNED NOT NULL DEFAULT 30,
  max_duration_days   SMALLINT UNSIGNED NOT NULL DEFAULT 365,
  -- MONTHLY list premium at this product's fixed coverage level (Task 6 amendment — was
  -- annual; that priced a 20-year Life term as one ~1.5M-dram lump sum). Coverage is not a
  -- user-selectable input — there is no base-vs-max coverage to scale between (see
  -- coverage_feature/policy_coverage below and docs/BUILD_PLAN.md Task 6 D5). Travel is the
  -- one exception: base_price there is the price of the shortest trip band, not a month.
  base_price          DECIMAL(10,2)    NOT NULL,
  -- % discount applied to the subtotal when the customer pays annually instead of monthly
  -- (shared/pricing.js). 0 for policy types with no monthly/annual choice, i.e. Travel,
  -- which is always paid in full once.
  annual_discount_percent DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  is_active           BOOLEAN          NOT NULL DEFAULT TRUE,
  created_at          TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_policy_company    FOREIGN KEY (company_id)     REFERENCES insurance_company(id) ON DELETE CASCADE  ON UPDATE CASCADE,
  CONSTRAINT fk_policy_type       FOREIGN KEY (policy_type_id) REFERENCES policy_type(id)       ON UPDATE CASCADE,
  -- Task 22. No code path in the app writes this table (policies come from seed_data.sql
  -- or a hand edit in phpMyAdmin), so these CHECKs are the only thing standing between a
  -- typo and the site: a negative discount would silently turn the annual plan into a
  -- surcharge, and min > max would leave a policy with no term to buy. The discount stays
  -- below 100: at 100 the annual price is 0, which purchased_policy's chk_pp_instalments
  -- (instalment_amount > 0) would refuse at checkout anyway.
  CONSTRAINT chk_policy_base_price CHECK (base_price > 0),
  CONSTRAINT chk_policy_coverage   CHECK (max_coverage_amount > 0),
  CONSTRAINT chk_policy_discount   CHECK (annual_discount_percent >= 0 AND annual_discount_percent < 100),
  CONSTRAINT chk_policy_duration   CHECK (min_duration_days >= 1 AND min_duration_days <= max_duration_days),
  INDEX idx_policy_active     (is_active),
  INDEX idx_policy_type       (policy_type_id),
  INDEX idx_policy_company    (company_id)
);

-- ============================================================
-- 6. COVERAGE FEATURE  (per policy_type vocabulary)
--    A shared vocabulary so coverage can be compared across policies (Task 7) — a
--    per-policy free-text label like "Theft & vandalism" vs "Theft and vandalism"
--    can't be aligned across rows. Fixed per policy_type_id, translated am/en/ru.
-- ============================================================
CREATE TABLE coverage_feature (
  id             SMALLINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  policy_type_id TINYINT UNSIGNED NOT NULL,
  label_am       VARCHAR(120) NOT NULL,
  label_en       VARCHAR(120),
  label_ru       VARCHAR(120),
  sort_order     SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  CONSTRAINT fk_cf_policy_type FOREIGN KEY (policy_type_id)
    REFERENCES policy_type(id) ON UPDATE CASCADE ON DELETE CASCADE,
  UNIQUE KEY uq_cf_type_label (policy_type_id, label_am),
  INDEX idx_cf_type (policy_type_id, sort_order)
);

-- ============================================================
-- 7. POLICY COVERAGE  (per-policy statement against coverage_feature)
--    Composite PK makes "one statement per policy per feature" a DB guarantee, not
--    an application rule to remember. Three states, not interchangeable:
--      is_covered = TRUE   -> covered, value_* is the sub-label (e.g. "Up to 5,000,000 ֏")
--      is_covered = FALSE  -> explicitly excluded
--      no row at all       -> not stated for this policy (renders as "—" in compare)
-- ============================================================
CREATE TABLE policy_coverage (
  policy_id   INT UNSIGNED      NOT NULL,
  feature_id  SMALLINT UNSIGNED NOT NULL,
  is_covered  BOOLEAN           NOT NULL,
  value_am    VARCHAR(120),
  value_en    VARCHAR(120),
  value_ru    VARCHAR(120),
  PRIMARY KEY (policy_id, feature_id),
  CONSTRAINT fk_pc_policy  FOREIGN KEY (policy_id)  REFERENCES policy(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_pc_feature FOREIGN KEY (feature_id) REFERENCES coverage_feature(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_pc_feature (feature_id)
);

-- ============================================================
-- 8. USER  (customer or admin — distinguished by `role`)
-- ============================================================
CREATE TABLE `user` (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email        VARCHAR(150) NOT NULL UNIQUE,
  phone        VARCHAR(30),
  password     VARCHAR(255) NOT NULL,          -- store hashed (bcrypt/argon2)
  first_name   VARCHAR(80)  NOT NULL,
  last_name    VARCHAR(80)  NOT NULL,
  role         ENUM('customer','admin') NOT NULL DEFAULT 'customer',
  is_active    BOOLEAN      NOT NULL DEFAULT TRUE,
  -- Billing fields (Task 8). Nullable — seeded/registered users predate them — but the
  -- checkout form (routes/purchase.js) requires all four before a purchase can complete.
  -- Written back to this row on every purchase, so the next checkout autofills them.
  country            VARCHAR(100),
  city               VARCHAR(100),
  address            VARCHAR(255),
  -- Passport OR national/social ID number — one free-text field, no type discriminator
  -- (see docs/BUILD_PLAN.md Task 8 notes). Never treated as a secret (unlike password):
  -- stored and displayed in plain text, same as any other profile field.
  id_document_number VARCHAR(50),
  -- Which notification categories this customer wants (Task 10), e.g.
  -- {"policyRenewal":true,"claimStatus":true,"paymentConfirmation":true,
  --  "newPolicyRecommendations":false,"promotionalOffers":false}. NULL for any row that
  -- predates this column or has never opened the toggle — the app falls back to the same
  -- defaults the profile page always showed (renewal/claim/payment on, the rest off).
  -- Enforced for the two categories that actually correspond to a real notification type —
  -- claimStatus gates admin.claim_status_changed, paymentConfirmation gates
  -- payment.instalment_received (utils/notifications.js's isNotificationEnabled). purchase-
  -- .confirmed and claim.submitted are receipts for the customer's own action and always
  -- send, ungated. policyRenewal and the two marketing categories gate nothing today: no
  -- code path in this app writes a renewal reminder or a promotional notification — same
  -- kind of documented limitation as "no billing scheduler" elsewhere in this file.
  notification_preferences JSON NULL,
  -- Profile picture (Task 16). Both NULL = no picture; the app shows the first-name
  -- initial instead. Both set together, or neither (chk_user_avatar below).
  --   avatar_path        where the file is, relative to storage/uploads/, e.g.
  --                      avatars/<user id>/<uuid>.webp.
  --                      Never in public/; served only by GET /users/<id>/avatar.
  --   avatar_uploaded_at the moment of the last upload. UNIX_TIMESTAMP() of it (seconds)
  --                      is the version in the picture's URL (/users/<id>/avatar?v=<it>),
  --                      so a new upload shows at once instead of the browser's cached copy.
  -- The file is re-encoded by sharp to a 256×256 WebP with all metadata (e.g. a phone
  -- photo's GPS location) stripped — see utils/avatar.js. The explicit NULL on
  -- avatar_uploaded_at is load-bearing, for the same reason as claim.deleted_at below: a
  -- TIMESTAMP declared without it under MariaDB's explicit_defaults_for_timestamp = OFF
  -- silently becomes NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, which
  -- would give every user a "picture" that is re-stamped on every UPDATE of their row.
  avatar_path        VARCHAR(500) NULL,
  avatar_uploaded_at TIMESTAMP NULL,
  created_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  -- No separate index on email: its UNIQUE above already is one (Task 23 dropped a
  -- duplicate idx_user_email that only doubled the write cost).
  INDEX idx_user_role  (role),
  CONSTRAINT chk_user_avatar CHECK ((avatar_path IS NULL) = (avatar_uploaded_at IS NULL))
);

-- ============================================================
-- 9. PURCHASED POLICY
-- ============================================================
CREATE TABLE purchased_policy (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  -- The customer-facing policy number, e.g. 'INS-2026-00030' — the one thing a customer
  -- quotes back on the phone, so it is stored and UNIQUE rather than rebuilt for display.
  -- Format is INS-<year of purchase>-<id, padded to 5>.
  -- Nullable only because it CANNOT be known before the row exists: it embeds the
  -- AUTO_INCREMENT id, so the purchase flow inserts and then immediately fills it in
  -- WITHIN THE SAME TRANSACTION (a generated column is not an option — MySQL/MariaDB
  -- forbid generated expressions over an AUTO_INCREMENT column). No committed row ever
  -- has a NULL here.
  reference        VARCHAR(20)   NULL,
  user_id          INT UNSIGNED  NOT NULL,
  policy_id        INT UNSIGNED  NOT NULL,
  start_date       DATE          NOT NULL,
  end_date         DATE          NOT NULL,
  status_id        SMALLINT UNSIGNED NOT NULL,   -- active / expired / cancelled
  -- Always computed server-side via shared/pricing.js (Task 6.2) and never accepted
  -- from the client — see docs/BUILD_PLAN.md Task 8. This is the WHOLE-TERM total
  -- (calculatePremium()'s `total`), not necessarily what the first payment charged —
  -- see payment.amount and payment_frequency below.
  -- The policy's base_price at the moment of sale (Task 19), the starting figure the price
  -- was calculated from. Snapshotted for the same reason as discount_percent:
  -- policy.base_price is admin-editable, and reading it back later would make an old
  -- calculated_price impossible to explain. With rating_inputs.factors, this row alone
  -- reproduces the price.
  base_price       DECIMAL(10,2) NOT NULL,
  calculated_price DECIMAL(10,2) NOT NULL,
  -- The payment plan, as sold (Task 17): how many instalments the term is and what each
  -- one charges — calculatePremium()'s period.count and period.amount, or 1 x the total for
  -- Travel and 'once' plans, which are a single payment. Stored rather than re-derived
  -- (the app used to divide calculated_price by the first payment's amount), and
  -- chk_pp_instalments below holds the three figures together: the engine builds the total
  -- AS instalment x count, so they can never disagree.
  instalment_count  SMALLINT UNSIGNED NOT NULL,
  instalment_amount DECIMAL(10,2)     NOT NULL,
  -- The risk inputs the premium was derived from, and (Task 18) the multiplier each one was
  -- priced at, e.g. {"vehicleAgeBand":"11+","factors":{"vehicleAgeBand":1.2}}. Without this
  -- nothing records WHY a price was what it was; with the factors it stays explainable from
  -- this row even after a rate in shared/pricing.js's RISK_FACTORS changes.
  rating_inputs    JSON          NULL,
  -- WHO the policy was sold to, as stated at the moment of sale: name, country, city,
  -- address and ID document number. Snapshotted for the same reason rating_inputs and
  -- discount_percent are — `user` holds only the CURRENT billing details and is
  -- overwritten by the customer's next purchase, so reading the address back from there
  -- would silently restate an old policy as having been sold to a newer address.
  -- A JSON column rather than five more columns: it is a record kept whole for audit,
  -- never filtered or joined on — the same call rating_inputs makes.
  billing_details  JSON          NULL,
  -- The plan the customer chose at checkout (shared/pricing.js's paymentFrequency).
  -- Nothing else records this, and it's needed to reconstruct the order summary and
  -- the next-instalment date later. Travel purchases always store 'once': Travel is one
  -- payment and the UI never offers it a choice, and shared/pricing.js rejects any other
  -- value for Travel. (Before Task 21 they stored 'monthly' by convention — migration
  -- task21_travel_payment_once rewrote those rows.)
  payment_frequency ENUM('monthly','annual','once') NOT NULL,
  -- The discount ACTUALLY APPLIED to this purchase, snapshotted at the moment of sale.
  -- Deliberately not read from policy.annual_discount_percent at display time: that
  -- column is admin-editable (Task 11), so a later rate change would silently rewrite
  -- what an existing customer was told they paid. 0.00 when no discount applied
  -- (monthly plans, 'once' plans, and Travel, which is never eligible).
  discount_percent  DECIMAL(5,2)  NOT NULL DEFAULT 0.00,
  discount_amount   DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  -- When the NEXT instalment falls due. NULL where there is no next payment: Travel,
  -- a term that works out to a single instalment, a fully-paid term, or a cancelled policy.
  -- Task 9.1: this IS advanced now, but only by an explicit customer-initiated payment
  -- (POST /my-policies/:id/pay), which moves it on one period per instalment collected and
  -- sets it NULL once the last one is in. There is still NO billing scheduler — nothing
  -- collects an instalment automatically; the customer has to come and pay it. The value
  -- is always re-derived from start_date rather than incremented in place, so it cannot
  -- drift on month-end starts. See docs/TRANSACTIONS.md and utils/purchaseDates.js
  -- (computeNextPaymentDate at purchase, nextPaymentDateAfter thereafter).
  next_payment_date DATE          NULL,
  -- Set the moment a customer cancels (POST /my-policies/:id/cancel, Task 10), NULL
  -- otherwise. status_id stays 'active' through the courtesy period — cancelling does NOT
  -- flip it immediately, so every existing "is this policy usable" check (claim eligibility
  -- in claimController.js's newClaimForm/submitClaim, the claim picker's own query, dashboard
  -- active-policy counts) keeps working unchanged. What actually happens on cancel: end_date
  -- is pulled in to whatever's already been paid for (the old next_payment_date, for an
  -- instalment plan with a balance left; unchanged if already paid in full or 'once'), and
  -- next_payment_date is cleared so nothing further is ever collected. The existing
  -- lapse-sync job (utils/purchasedPolicy.js's syncLapsedPurchasedPolicies, which already
  -- auto-flips active -> expired once end_date passes) is what actually retires the row —
  -- it now checks this column to flip to 'cancelled' instead of 'expired' for one. One-way:
  -- no code path ever clears this back to NULL.
  cancelled_at      TIMESTAMP     NULL,
  purchased_at     TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pp_user     FOREIGN KEY (user_id)     REFERENCES `user`(id)      ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_pp_policy   FOREIGN KEY (policy_id)   REFERENCES policy(id)    ON UPDATE CASCADE,
  CONSTRAINT fk_pp_status   FOREIGN KEY (status_id)   REFERENCES status(id)    ON UPDATE CASCADE,
  CONSTRAINT chk_pp_dates   CHECK (end_date > start_date),
  CONSTRAINT chk_pp_base_price CHECK (base_price > 0),
  CONSTRAINT chk_pp_instalments CHECK (
    instalment_count >= 1 AND instalment_amount > 0
    AND calculated_price = instalment_amount * instalment_count
  ),
  UNIQUE KEY uq_pp_reference (reference),
  INDEX idx_pp_user     (user_id),
  INDEX idx_pp_policy   (policy_id),
  INDEX idx_pp_status   (status_id)
);

-- ============================================================
-- 10. PAYMENT
-- ============================================================
CREATE TABLE payment (
  id                   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  purchased_policy_id  INT UNSIGNED  NOT NULL,
  payment_date         TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status_id            SMALLINT UNSIGNED NOT NULL,   -- pending/completed/failed/refunded
  payment_method       ENUM('card','bank_transfer','cash','online_wallet') NOT NULL,
  -- The card network, DERIVED server-side from the card number's IIN prefix at checkout
  -- (utils/cardBrand.js) — 'Visa', 'MasterCard', 'American Express', 'ArCa'. Never a card
  -- number, expiry or CVV: those are validated, used to derive this, and discarded. This
  -- is a simulated payment, not a real gateway (docs/PRODUCTION-GAPS.md).
  -- NULL where there is no card behind the row: the seeded 'bank_transfer'/'cash'
  -- purchases, which predate checkout being card-only.
  provider             VARCHAR(50),
  -- A TRUNCATED record of the card used, for the receipt: "4111 •••• 1111". Only these
  -- eight digits are ever kept — never the middle digits, never the expiry, never the
  -- CVV. Storing a truncated PAN this way is what PCI DSS permits; storing the full
  -- number is what it forbids, and this app is not built to hold one (see
  -- docs/PRODUCTION-GAPS.md — a real deployment hands the card to a processor and keeps
  -- only their reference). NULL for the seeded bank_transfer/cash/wallet rows.
  card_first4          CHAR(4),
  card_last4           CHAR(4),
  -- The amount THIS payment charged. For a purchase made through the live checkout
  -- flow this is the FIRST instalment only (calculatePremium()'s period.amount, or the
  -- whole `total` for Travel/'once' plans, which have no period) — see
  -- docs/TRANSACTIONS.md. It is not always equal to purchased_policy.calculated_price.
  amount               DECIMAL(10,2) NOT NULL,
  -- Which instalment of the purchase this payment is for, 1 to
  -- purchased_policy.instalment_count (Task 17). Checkout writes 1; each instalment paid
  -- later writes the next number.
  instalment_no        SMALLINT UNSIGNED NOT NULL,
  -- instalment_no for a COMPLETED payment, NULL for any other status — a generated column
  -- so uq_payment_instalment below can mean "an instalment is paid at most once" while
  -- still letting a failed or refunded attempt be retried under the same number (MySQL/
  -- MariaDB have no partial "UNIQUE ... WHERE" index, and a UNIQUE ignores NULLs). Compares
  -- against the literal id of the 'completed' status seeded below (5), the same way
  -- chk_claim_complete hardcodes 'draft' — kept in step with utils/statusIds.js.
  paid_instalment_no   SMALLINT UNSIGNED AS (IF(status_id = 5, instalment_no, NULL)) PERSISTENT,
  CONSTRAINT fk_payment_pp     FOREIGN KEY (purchased_policy_id) REFERENCES purchased_policy(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_payment_status FOREIGN KEY (status_id)           REFERENCES status(id)           ON UPDATE CASCADE,
  -- Not redundant with NOT NULL. XAMPP's MariaDB defaults to a non-strict sql_mode, where an
  -- INSERT that leaves instalment_no out stores 0 with only a warning. The app's own
  -- connections now run strict (config/sqlMode.js), so for them that INSERT already fails
  -- on NOT NULL; this CHECK still covers anything else that writes here (phpMyAdmin, a
  -- hand-run script) under the server default, and an explicit 0.
  CONSTRAINT chk_payment_instalment_no CHECK (instalment_no >= 1),
  UNIQUE KEY uq_payment_instalment (purchased_policy_id, paid_instalment_no),
  INDEX idx_payment_pp     (purchased_policy_id),
  INDEX idx_payment_status (status_id),
  INDEX idx_payment_date   (payment_date)
);

-- ============================================================
-- 11. CLAIM
-- ============================================================
-- incident_location / estimated_amount (Task 9): the submit-claim form always had these
-- two fields, but nothing on this table backed them until now — decision D34. Both are
-- customer-reported, not authoritative (nothing recalculates estimated_amount server-side
-- the way a purchase price is recalculated; it is the customer's own account of their
-- claim, same trust level as `description`), so both stay NULL-able rather than forcing a
-- number out of an old flow. NULL is how a customer says "not sure"; a stated amount must
-- be positive (chk_claim_estimated_amount below, Task 25).
--
-- claim_date: when the claim was SUBMITTED — every page labels it "Submitted". A fresh
-- submission gets it from the DEFAULT. A draft gets the same DEFAULT when first saved, and
-- the finalize UPDATE (claimController.js, draft -> submitted) overwrites it with
-- CURRENT_TIMESTAMP, so a draft saved in March and submitted in May reads May. Before that
-- fix, finalized drafts kept their draft-creation time; those rows were left as they are,
-- since the real moment of submission was never recorded.
--
-- note (Task 9, pulled forward from Task 11 — decision D35): admin-authored, e.g. "approved
-- for 60% coverage — missing repair invoice for the rest." Free text, not translated, same
-- reasoning as `description` (Task 4.6): it is one person's own words, not authored site
-- content. Visible to the claim's owner as well as any admin, not admin-only, since a
-- customer needs to know WHY a status changed, not just that it did.
--
-- reference (Task 9.1, decision D37): the customer-facing claim number, e.g.
-- 'CLM-2026-00042' — what a customer quotes back when they call, so it is stored and
-- UNIQUE rather than rebuilt for display. Same shape and same reasoning as
-- purchased_policy.reference, including why it is nullable: it embeds the AUTO_INCREMENT
-- id, so it cannot be known before the row exists and is filled in by an UPDATE inside
-- the same transaction (MySQL/MariaDB forbid a generated expression over AUTO_INCREMENT).
-- It is assigned when a claim is SUBMITTED, not when a draft is created — otherwise
-- abandoned drafts burn numbers out of a sequence customers read aloud. So a draft has
-- NULL here legitimately; every submitted claim has one. UNIQUE permits many NULLs.
--
-- description / incident_date are NULLABLE as of Task 9.1 (decision D38), which reverses
-- what Task 9 assumed. Drafts exist precisely so a customer can save a half-filled claim
-- and come back to it. chk_claim_complete below keeps the old guarantee where it still
-- matters: anything that is NOT a draft must have both.
--
-- is_deleted / deleted_at (D39): a customer may withdraw a claim while it is still theirs
-- to withdraw. The row is NEVER removed — admins keep seeing withdrawn claims, because an
-- audit trail with holes in it is worse than none, while the owner does not: their list
-- hides it and the detail page 404s. Deliberately NOT a status row: 'deleted' is
-- orthogonal to the workflow (a withdrawn claim still has to remember which state it WAS
-- in), whereas 'draft' genuinely is one of the states, which is why that one IS a status.
CREATE TABLE claim (
  id                   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  reference            VARCHAR(20)   NULL,
  purchased_policy_id  INT UNSIGNED  NOT NULL,
  incident_location    VARCHAR(255)  NULL,
  estimated_amount     DECIMAL(12,2) NULL,
  description          TEXT          NULL,
  incident_date        DATE          NULL,
  claim_date           TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status_id            SMALLINT UNSIGNED NOT NULL,  -- draft/submitted/reviewing/approved/rejected
  note                 TEXT          NULL,
  is_deleted           BOOLEAN       NOT NULL DEFAULT FALSE,
  -- The explicit NULL is load-bearing: under explicit_defaults_for_timestamp = OFF (the
  -- MariaDB/XAMPP default) a TIMESTAMP declared without it silently acquires NOT NULL
  -- DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, which would stamp every claim as
  -- deleted-now on any UPDATE. NULL alone already makes the default NULL (checked on
  -- MariaDB 10.4), so no DEFAULT NULL is needed — same as purchased_policy.cancelled_at.
  deleted_at           TIMESTAMP     NULL,
  CONSTRAINT fk_claim_pp     FOREIGN KEY (purchased_policy_id) REFERENCES purchased_policy(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_claim_status FOREIGN KEY (status_id)           REFERENCES status(id)           ON UPDATE CASCADE,
  -- A CHECK cannot contain a subquery, so this compares against the literal id of the
  -- 'draft' status seeded below (12). Kept in step with utils/statusIds.js's
  -- getStatusId('claim', 'draft') — if the seed order ever changes, this number must too.
  CONSTRAINT chk_claim_complete CHECK (
    status_id = 12 OR (description IS NOT NULL AND incident_date IS NOT NULL)
  ),
  -- Task 24. The soft-delete pair moves together, the way chk_user_avatar holds the avatar
  -- pair: deleted_at is set exactly when is_deleted is TRUE. The withdraw route writes
  -- both in one UPDATE and nothing ever clears them, so this only refuses a hand edit
  -- that sets one without the other. Compared as is_deleted = (...), not
  -- (is_deleted = TRUE) = (...): BOOLEAN is TINYINT(1), and this form also refuses a
  -- stray 2.
  CONSTRAINT chk_claim_deleted CHECK (is_deleted = (deleted_at IS NOT NULL)),
  -- Task 25. A stated estimate is a positive amount; "not sure" is NULL, never 0.
  -- validateClaimFields (claimController.js) refuses 0 first, so a customer sees a field
  -- error rather than this constraint.
  CONSTRAINT chk_claim_estimated_amount CHECK (estimated_amount IS NULL OR estimated_amount > 0),
  -- Task 26. The incident happened on or before the day the claim was submitted — never
  -- in the future. Drafts are exempt: their claim_date is when the draft was first saved
  -- (overwritten on submit), and an incident on a later day can legitimately be filled in
  -- by a later re-save. A NULL incident_date passes here; chk_claim_complete already
  -- requires one outside drafts. DATE() reads the TIMESTAMP in the session's time zone,
  -- the server's local zone (SYSTEM) unless a connection changes it — the same "today"
  -- validateClaimFields checks against. Whether the incident falls inside the policy's
  -- start_date..end_date is NOT checked here: that needs purchased_policy, and a CHECK
  -- can only see its own row.
  CONSTRAINT chk_claim_incident_date CHECK (status_id = 12 OR incident_date <= DATE(claim_date)),
  UNIQUE KEY uq_claim_reference (reference),
  INDEX idx_claim_pp     (purchased_policy_id),
  INDEX idx_claim_status (status_id),
  INDEX idx_claim_date   (claim_date)
);

-- ============================================================
-- 12. CLAIM DOCUMENT
-- ============================================================
CREATE TABLE claim_document (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  claim_id    INT UNSIGNED  NOT NULL,
  file_path   VARCHAR(500)  NOT NULL,
  file_name   VARCHAR(255),
  mime_type   VARCHAR(100),
  uploaded_at TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_doc_claim FOREIGN KEY (claim_id) REFERENCES claim(id) ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_doc_claim (claim_id)
);

-- ============================================================
-- 13. NOTIFICATION
--    NOT a fixed message string. A notification is generated by server code (purchase,
--    claim, admin status change) and must be readable in whatever locale the VIEWER has
--    active whenever they happen to read it — which may differ from whoever/whatever
--    locale was active when the row was written. So we store a template key + the
--    variable values, and render the actual sentence at read time via t(template_key,
--    params), same mechanism as any other UI string. See docs/BUILD_PLAN.md Task 4.6.
-- ============================================================
CREATE TABLE notification (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id      INT UNSIGNED  NOT NULL,
  template_key VARCHAR(100)  NOT NULL,   -- e.g. 'claim.approved', 'purchase.confirmed'
  params       JSON,                      -- e.g. {"purchasedPolicyId": 6, "days": 3}
  is_read      BOOLEAN       NOT NULL DEFAULT FALSE,
  created_at   TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES `user`(id) ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_notif_user (user_id),
  INDEX idx_notif_read (is_read)
);

-- ============================================================
-- 14. COMPANY REVIEW  (Task 15)
--    A customer's 1–5 star rating of an insurance company, with an optional comment.
--    Only a customer who has bought at least one policy from the company (any status —
--    an expired or cancelled policy still counts as having been their customer) may
--    write one; that is checked in the INSERT's transaction (utils/companyRating.js's
--    canReviewCompany), not by a constraint, since it spans purchased_policy -> policy.
--    UNIQUE (company_id, user_id): one review per customer per company — submitting
--    again edits it (INSERT … ON DUPLICATE KEY UPDATE).
--    comment is the customer's own words: free text, not translated (same reasoning as
--    claim.description).
--    is_hidden: admin moderation. A hidden review is kept (the author still sees it on
--    the company page, marked hidden) but left out of insurance_company.rating.
-- ============================================================
CREATE TABLE company_review (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id  INT UNSIGNED     NOT NULL,
  user_id     INT UNSIGNED     NOT NULL,
  stars       TINYINT UNSIGNED NOT NULL,
  comment     TEXT             NULL,
  is_hidden   BOOLEAN          NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_review_company FOREIGN KEY (company_id) REFERENCES insurance_company(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_review_user    FOREIGN KEY (user_id)    REFERENCES `user`(id)            ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT chk_review_stars  CHECK (stars BETWEEN 1 AND 5),
  UNIQUE KEY uq_review_company_user (company_id, user_id),
  INDEX idx_review_company (company_id, is_hidden, created_at),
  INDEX idx_review_user    (user_id)
);

-- ============================================================
-- 15. SESSION  (server-side session storage)
--     Written/read by express-mysql-session, not by application SQL.
--     Sessions live in the database rather than in the Node process's memory so
--     that a login (and the CSRF secret stored alongside it) survives a server
--     restart. Column names/types are fixed by the express-mysql-session driver.
-- ============================================================
CREATE TABLE IF NOT EXISTS sessions (
  session_id  VARCHAR(128) COLLATE utf8mb4_bin NOT NULL,
  expires     INT UNSIGNED NOT NULL,
  data        MEDIUMTEXT   COLLATE utf8mb4_bin,
  PRIMARY KEY (session_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

-- ============================================================
-- 16. SCHEMA MIGRATIONS  (which migration scripts a database has had)
--     One row per file in docs/db/migrations/, named after the file without .sql.
--     `npm run db:migrate` (scripts/db-migrate.js) runs the files in order, skips any
--     listed here, and adds the row only after a file has run successfully. A fresh
--     install from this file already contains every change below, so it starts with all
--     of them recorded. Adding a schema change = edit this file, add a migration file,
--     and add its name to this INSERT.
-- ============================================================
CREATE TABLE schema_migrations (
  version     VARCHAR(100) NOT NULL PRIMARY KEY,
  applied_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO schema_migrations (version) VALUES
  ('task15_company_review'),
  ('task16_user_avatar'),
  ('task16b_avatar_folders'),
  ('task17_instalment_tracking'),
  ('task18_rating_factors'),
  ('task19_purchase_base_price'),
  ('task20_schema_migrations'),
  ('task21_travel_payment_once'),
  ('task22_policy_checks'),
  ('task23_drop_user_email_index'),
  ('task24_claim_deleted_check'),
  ('task25_claim_estimated_amount_check'),
  ('task26_claim_incident_date_check');

-- ============================================================
-- SEED  — status types & statuses
--   Ids are written out, not left to AUTO_INCREMENT order: two constraints in this file
--   compare against literal ids (chk_claim_complete: 12 = claim 'draft';
--   payment.paid_instalment_no: 5 = payment 'completed'), and every seeded row references
--   a status by number. Pinned here, those numbers can't shift if a row is ever added or
--   reordered. utils/statusIds.js's assertPinnedStatusIds() also checks them when the
--   server starts, so an older database that disagrees is caught before it serves a page.
-- ============================================================
INSERT INTO status_type (id, name) VALUES (1, 'purchase'), (2, 'payment'), (3, 'claim');

INSERT INTO status (id, status_type_id, name, description) VALUES
  -- purchase statuses (type 1)
  (1,  1, 'active',    'Policy is currently active'),
  (2,  1, 'expired',   'Policy period has ended'),
  (3,  1, 'cancelled', 'Policy was cancelled by customer or system'),
  -- payment statuses (type 2)
  (4,  2, 'pending',   'Payment initiated but not confirmed'),
  (5,  2, 'completed', 'Payment successfully processed'),
  (6,  2, 'failed',    'Payment attempt failed'),
  (7,  2, 'refunded',  'Payment was refunded'),
  -- claim statuses (type 3)
  (8,  3, 'submitted', 'Claim submitted, awaiting review'),
  (9,  3, 'reviewing', 'Claim is under review'),
  (10, 3, 'approved',  'Claim approved for payout'),
  (11, 3, 'rejected',  'Claim was rejected'),
  -- Last ON PURPOSE (Task 9.1, D38): added after the others, so every seeded row's
  -- literal status id stayed the same. Display order is a view concern
  -- (CLAIM_STATUS_NAMES lists it first); storage order is not.
  (12, 3, 'draft',     'Claim saved by the customer but not yet submitted');

-- ============================================================
-- SEED  — policy types
-- Note: the original seed had these in English only, inconsistent with the rest of
-- the (Armenian-first) data. name_am/description_am are now the source of truth,
-- matching every other seeded table; the original English strings become name_en.
-- ============================================================
INSERT INTO policy_type (name_am, name_en, name_ru, description_am, description_en, description_ru) VALUES
  ('Մեքենա',            'Auto',     'Авто',        'Ավտոմեքենայի ապահովագրություն՝ բախում, պատասխանատվություն, համալիր ծածկույթ', 'Vehicle insurance — collision, liability, comprehensive',       'Автострахование: столкновения, ответственность, комплексное покрытие'),
  ('Առողջություն',    'Health',   'Здоровье',    'Բժշկական և ատամնաբուժական ծածկույթ',                                          'Medical and dental coverage',                                    'Медицинское и стоматологическое покрытие'),
  ('Կյանք',           'Life',     'Жизнь',       'Ժամկետային և ցմահ կյանքի ապահովագրություն',                                   'Term and whole-life insurance',                                  'Срочное и пожизненное страхование жизни'),
  ('Գույք',           'Property', 'Имущество',   'Բնակարանի և անշարժ գույքի ապահովագրություն',                                  'Home and real-estate coverage',                                  'Страхование дома и недвижимости'),
  ('Ճամփորդություն',  'Travel',   'Путешествие', 'Կարճաժամկետ ճամփորդական և պատահարների ապահովագրություն',                      'Short-term travel and accident coverage',                        'Краткосрочное страхование путешествий и несчастных случаев');