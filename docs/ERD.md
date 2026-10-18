# Entity-Relationship Diagram & Constraints

The schema behind InsureNow: 16 tables, defined in `docs/db/insurance_db.sql` (the single
source of truth — this document describes it, never the other way around).

---

## 1. Diagram

```mermaid
erDiagram
    status_type ||--o{ status : "status_type_id"
    policy_type ||--o{ policy : "policy_type_id"
    policy_type ||--o{ coverage_feature : "policy_type_id"
    insurance_company ||--o{ policy : "company_id"
    policy ||--o{ policy_coverage : "policy_id"
    coverage_feature ||--o{ policy_coverage : "feature_id"
    "user" ||--o{ purchased_policy : "user_id"
    policy ||--o{ purchased_policy : "policy_id"
    status ||--o{ purchased_policy : "status_id"
    purchased_policy ||--o{ payment : "purchased_policy_id"
    status ||--o{ payment : "status_id"
    purchased_policy ||--o{ claim : "purchased_policy_id"
    status ||--o{ claim : "status_id"
    claim ||--o{ claim_document : "claim_id"
    "user" ||--o{ notification : "user_id"
    insurance_company ||--o{ company_review : "company_id"
    "user" ||--o{ company_review : "user_id"

    status_type {
        TINYINT_UNSIGNED id PK
        VARCHAR_50 name UK
    }
    status {
        SMALLINT_UNSIGNED id PK
        TINYINT_UNSIGNED status_type_id FK
        VARCHAR_50 name
        VARCHAR_255 description
    }
    policy_type {
        TINYINT_UNSIGNED id PK
        VARCHAR_100 name_am
        VARCHAR_100 name_en
        VARCHAR_100 name_ru
        TEXT description_am
        TEXT description_en
        TEXT description_ru
    }
    insurance_company {
        INT_UNSIGNED id PK
        VARCHAR_150 name_am
        VARCHAR_150 name_en
        VARCHAR_150 name_ru
        DECIMAL_2_1 rating
        INT_UNSIGNED rating_count
        VARCHAR_255 site_url
        VARCHAR_150 email
        VARCHAR_30 phone
        VARCHAR_255 logo_url
    }
    policy {
        INT_UNSIGNED id PK
        INT_UNSIGNED company_id FK
        TINYINT_UNSIGNED policy_type_id FK
        VARCHAR_200 title_am
        VARCHAR_200 title_en
        VARCHAR_200 title_ru
        TEXT details_am
        TEXT details_en
        TEXT details_ru
        DECIMAL_15_2 max_coverage_amount
        SMALLINT_UNSIGNED min_duration_days
        SMALLINT_UNSIGNED max_duration_days
        DECIMAL_10_2 base_price
        DECIMAL_5_2 annual_discount_percent
        BOOLEAN is_active
        TIMESTAMP created_at
    }
    coverage_feature {
        SMALLINT_UNSIGNED id PK
        TINYINT_UNSIGNED policy_type_id FK
        VARCHAR_120 label_am
        VARCHAR_120 label_en
        VARCHAR_120 label_ru
        SMALLINT_UNSIGNED sort_order
    }
    policy_coverage {
        INT_UNSIGNED policy_id PK_FK
        SMALLINT_UNSIGNED feature_id PK_FK
        BOOLEAN is_covered
        VARCHAR_120 value_am
        VARCHAR_120 value_en
        VARCHAR_120 value_ru
    }
    "user" {
        INT_UNSIGNED id PK
        VARCHAR_150 email UK
        VARCHAR_30 phone
        VARCHAR_255 password
        VARCHAR_80 first_name
        VARCHAR_80 last_name
        ENUM role
        BOOLEAN is_active
        VARCHAR_100 country
        VARCHAR_100 city
        VARCHAR_255 address
        VARCHAR_50 id_document_number
        JSON notification_preferences
        VARCHAR_500 avatar_path
        TIMESTAMP avatar_uploaded_at
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }
    purchased_policy {
        INT_UNSIGNED id PK
        VARCHAR_20 reference UK
        INT_UNSIGNED user_id FK
        INT_UNSIGNED policy_id FK
        DATE start_date
        DATE end_date
        SMALLINT_UNSIGNED status_id FK
        DECIMAL_10_2 base_price
        DECIMAL_10_2 calculated_price
        SMALLINT_UNSIGNED instalment_count
        DECIMAL_10_2 instalment_amount
        JSON rating_inputs
        JSON billing_details
        ENUM payment_frequency
        DECIMAL_5_2 discount_percent
        DECIMAL_10_2 discount_amount
        DATE next_payment_date
        TIMESTAMP cancelled_at
        TIMESTAMP purchased_at
    }
    payment {
        INT_UNSIGNED id PK
        INT_UNSIGNED purchased_policy_id FK
        TIMESTAMP payment_date
        SMALLINT_UNSIGNED status_id FK
        ENUM payment_method
        VARCHAR_50 provider
        CHAR_4 card_first4
        CHAR_4 card_last4
        DECIMAL_10_2 amount
        SMALLINT_UNSIGNED instalment_no
        SMALLINT_UNSIGNED paid_instalment_no
    }
    claim {
        INT_UNSIGNED id PK
        VARCHAR_20 reference UK
        INT_UNSIGNED purchased_policy_id FK
        VARCHAR_255 incident_location
        DECIMAL_12_2 estimated_amount
        TEXT description
        DATE incident_date
        TIMESTAMP claim_date
        SMALLINT_UNSIGNED status_id FK
        TEXT note
        BOOLEAN is_deleted
        TIMESTAMP deleted_at
    }
    claim_document {
        INT_UNSIGNED id PK
        INT_UNSIGNED claim_id FK
        VARCHAR_500 file_path
        VARCHAR_255 file_name
        VARCHAR_100 mime_type
        TIMESTAMP uploaded_at
    }
    notification {
        INT_UNSIGNED id PK
        INT_UNSIGNED user_id FK
        VARCHAR_100 template_key
        JSON params
        BOOLEAN is_read
        TIMESTAMP created_at
    }
    company_review {
        INT_UNSIGNED id PK
        INT_UNSIGNED company_id FK
        INT_UNSIGNED user_id FK
        TINYINT_UNSIGNED stars
        TEXT comment
        BOOLEAN is_hidden
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }
```

`sessions` (written and read by `express-mysql-session`, never by application SQL) and
`schema_migrations` (bookkeeping for `npm run db:migrate`) have no relationship to any other
table and are omitted from the diagram — see §2 for their columns.

## 2. Tables, column by column

Every `_am`/`_en`/`_ru` triplet follows the same rule throughout: `_am` is `NOT NULL` (the
schema's source of truth), `_en`/`_ru` are nullable, and the application's `localize()`
helper falls back to `_am` when a translation is missing (`docs/I18N.md`).

### `status_type`
`id` (PK), `name` (`NOT NULL`, `UNIQUE`) — the three status families: `purchase`,
`payment`, `claim`.

### `status`
`id` (PK), `status_type_id` (FK → `status_type.id`), `name` (`NOT NULL`),
`description` (nullable). `UNIQUE (status_type_id, name)`. Ids are written out in the INSERT
(Task 20), since `chk_claim_complete` (12 = draft) and `payment.paid_instalment_no` (5 =
completed) compare against them literally; the server checks both at startup. Deliberately not translated at
this level — a small, fixed vocabulary (11 rows, never added to at runtime), translated
through `locales/*.json` keyed by `status.name`, the same way any other UI label is.

### `policy_type`
`id` (PK), `name_am` (`NOT NULL`), `name_en`, `name_ru`, `description_am/en/ru`.
`UNIQUE (name_am)`. Five rows: Auto, Health, Life, Property, Travel — a fixed vocabulary,
not admin-editable.

### `insurance_company`
`id` (PK), `name_am` (`NOT NULL`), `name_en`, `name_ru`, `rating` (`DECIMAL(2,1)`,
`CONSTRAINT chk_company_rating CHECK (rating BETWEEN 0 AND 5)`), `rating_count` (`INT
UNSIGNED NOT NULL DEFAULT 0`),
`site_url`, `email`, `phone`, `logo_url` (all nullable). Index on `name_am` (non-unique,
for search). Task 15: `rating`/`rating_count` are a cache of the company's visible
`company_review` rows — `ROUND(AVG(stars), 1)` (0–5) and `COUNT(*)`, `NULL`/0 with none —
refreshed in the same transaction as every review write (`docs/TRANSACTIONS.md` §15).
Never typed in.

### `policy`
`id` (PK), `company_id` (FK → `insurance_company.id`, `ON DELETE CASCADE`),
`policy_type_id` (FK → `policy_type.id`), `title_am` (`NOT NULL`), `title_en`, `title_ru`,
`details_am/en/ru`, `max_coverage_amount` (`DECIMAL(15,2)`, `NOT NULL`),
`min_duration_days`/`max_duration_days` (`SMALLINT UNSIGNED`, default 30/365),
`base_price` (`DECIMAL(10,2)`, `NOT NULL` — the monthly list premium at this product's
fixed coverage level for every type except Travel, where it's the price of the shortest
trip band; coverage itself is not a customer-selectable input), `annual_discount_percent`
(`DECIMAL(5,2)`, default 0 — the discount for paying annually instead of monthly; 0 for
Travel, which is always paid in full once), `is_active` (`BOOLEAN`, default `TRUE`),
`created_at`. Indexes on `is_active`, `policy_type_id`, `company_id` (all non-unique, for
the browse/filter queries). Task 22 checks, since no app code writes this table:
`chk_policy_base_price` (`base_price > 0`), `chk_policy_coverage`
(`max_coverage_amount > 0`), `chk_policy_discount` (`annual_discount_percent` from 0 to
below 100) and `chk_policy_duration` (`min_duration_days` at least 1 and not above
`max_duration_days`).

### `coverage_feature`
`id` (PK), `policy_type_id` (FK → `policy_type.id`, `ON DELETE CASCADE`), `label_am`
(`NOT NULL`), `label_en`, `label_ru`, `sort_order` (default 0). `UNIQUE (policy_type_id,
label_am)`. A shared vocabulary per policy type, so coverage can be compared across
policies of the same type — a free-text label on each policy individually couldn't be
aligned across rows for a compare table.

### `policy_coverage`
Composite primary key `(policy_id, feature_id)` — no surrogate `id`, which makes "one
statement per policy per feature" a database guarantee rather than an application rule to
remember. `feature_id` FK → `coverage_feature.id`, `policy_id` FK → `policy.id`, both
`ON DELETE CASCADE`. `is_covered` (`BOOLEAN`, `NOT NULL`), `value_am/en/ru` (nullable).
Three distinct states, not interchangeable: `is_covered = TRUE` with a `value_*` sub-label
means covered; `is_covered = FALSE` means explicitly excluded; no row at all means "not
stated for this policy," rendered as `—` wherever coverage is compared.

### `user`
Backtick-quoted everywhere in application SQL — `user` is a MySQL reserved word. `id`
(PK), `email` (`NOT NULL`, `UNIQUE`, and that UNIQUE is also its index; there's no
separate one), `phone`, `password` (bcrypt hash, never plaintext), `first_name`/
`last_name` (`NOT NULL`), `role` (`ENUM('customer','admin')`, default `'customer'`,
`NOT NULL` — see `docs/SECURITY.md` for why this is never trusted from client input),
`is_active` (`BOOLEAN`, default `TRUE`), `country`/`city`/`address`/`id_document_number`
(billing fields, all nullable — a seeded or freshly-registered account predates them;
checkout requires all four and writes them back on every purchase),
`notification_preferences` (`JSON`, nullable — `NULL` means "use the defaults"),
`avatar_path` (`VARCHAR(500)`, nullable, Task 16 — the profile picture's file relative to
`storage/uploads/`, e.g. `avatars/12/<uuid>.webp`), `avatar_uploaded_at`
(`TIMESTAMP NULL` — when it was last uploaded, read as `UNIX_TIMESTAMP()` to
version the picture's URL), `created_at`, `updated_at`. Both avatar columns `NULL` = no
picture; `CHECK chk_user_avatar` keeps them set or cleared together. Index on `role`
(non-unique).

### `purchased_policy`
`id` (PK), `reference` (`VARCHAR(20)`, nullable, `UNIQUE` — permits multiple `NULL`s; the
customer-facing policy number, e.g. `INS-2026-00030`, embeds the row's own `id` so it
can't be written by the same `INSERT` that creates the row — it's filled in by a second
`UPDATE` inside the same transaction, and no committed row is ever actually missing it),
`user_id` (FK → `` `user`.id ``, `ON DELETE CASCADE`), `policy_id` (FK → `policy.id`),
`start_date`/`end_date` (`DATE`, `NOT NULL`, `CHECK (end_date > start_date)` as
`chk_pp_dates`), `status_id` (FK → `status.id`), `base_price` (`DECIMAL(10,2)`, `NOT NULL`,
`CHECK chk_pp_base_price > 0` — Task 19: the policy's base price at the moment of sale,
snapshotted because `policy.base_price` is admin-editable), `calculated_price` (`DECIMAL(10,2)`,
`NOT NULL` — always server-computed via `shared/pricing.js`, never accepted from the
client; the whole-term total, not necessarily what the first payment charged),
`instalment_count` (`SMALLINT UNSIGNED`, `NOT NULL`) / `instalment_amount` (`DECIMAL(10,2)`,
`NOT NULL`) (Task 17 — the plan as sold: 12 × the monthly instalment, 20 × the yearly one,
1 × the total for Travel or `once`; `CHECK chk_pp_instalments` requires
`calculated_price = instalment_amount × instalment_count` and a count of at least 1),
`rating_inputs` (`JSON`, nullable — the risk inputs the premium was derived from, plus
under `factors` the multiplier each was priced at, Task 18),
`billing_details` (`JSON`, nullable — a snapshot of who the policy was sold to, since
`user`'s own billing fields hold only the current address and get overwritten by the next
purchase), `payment_frequency` (`ENUM('monthly','annual','once')`, `NOT NULL`),
`discount_percent`/`discount_amount` (snapshotted at sale, deliberately not re-read from
`policy.annual_discount_percent` later, since that column is admin-editable and would
restate what an existing customer paid the moment the rate changed),
`next_payment_date` (`DATE`, nullable — `NULL` for Travel, a single-instalment term, a
fully-paid term, or a cancelled policy), `cancelled_at` (`TIMESTAMP`, nullable, set once
and never cleared), `purchased_at`. Indexes on `user_id`, `policy_id`, `status_id`
(non-unique).

### `payment`
`id` (PK), `purchased_policy_id` (FK → `purchased_policy.id`, `ON DELETE CASCADE`),
`payment_date`, `status_id` (FK → `status.id`), `payment_method`
(`ENUM('card','bank_transfer','cash','online_wallet')`, `NOT NULL`), `provider`
(nullable — the card network, derived server-side from the card number's IIN prefix, never
trusted from the client; `NULL` for a non-card payment), `card_first4`/`card_last4`
(`CHAR(4)`, nullable — only these 8 digits total are ever kept, for a receipt like
"4111 •••• 1111"; no card number, expiry, or CVV is ever stored), `amount`
(`DECIMAL(10,2)`, `NOT NULL` — what *this* payment charged, not necessarily equal to
`purchased_policy.calculated_price`, since only the first instalment is charged at
checkout for a multi-period plan), `instalment_no` (`SMALLINT UNSIGNED`, `NOT NULL`,
Task 17 — which instalment of the purchase this pays; `CHECK chk_payment_instalment_no`
requires at least 1), `paid_instalment_no` (generated, `PERSISTENT` — `instalment_no` for a
`completed` payment, `NULL` otherwise). `UNIQUE (purchased_policy_id, paid_instalment_no)`
as `uq_payment_instalment`: an instalment can be completed at most once, while failed or
refunded attempts don't block a retry. Indexes on `purchased_policy_id`, `status_id`,
`payment_date` (non-unique).

### `claim`
`id` (PK), `reference` (`VARCHAR(20)`, nullable, `UNIQUE`, permits multiple `NULL`s — the
same two-step, embeds-its-own-id pattern as `purchased_policy.reference`; assigned only
when a claim is *submitted*, so a draft legitimately has no reference yet),
`purchased_policy_id` (FK → `purchased_policy.id`, `ON DELETE CASCADE`),
`incident_location` (nullable — customer-reported, not authoritative),
`estimated_amount` (`DECIMAL(12,2)`, nullable — same trust level as `description`, never
server-recalculated; NULL means not stated, and `CHECK chk_claim_estimated_amount`
(Task 25) requires a stated one to be positive), `description` (`TEXT`, nullable),
`incident_date` (`DATE`, nullable; `CHECK chk_claim_incident_date` (Task 26) keeps it on or
before the submit day, `DATE(claim_date)`, for everything but a draft), `claim_date` (when the claim was submitted — what every
page shows as "Submitted"; a draft carries its creation time until submitting it
overwrites that), `status_id` (FK → `status.id`), `note` (`TEXT`, nullable —
admin-authored, visible to both the claim's owner and any admin, never translated since
it's free text), `is_deleted` (`BOOLEAN`, default `FALSE`), `deleted_at` (`TIMESTAMP NULL`
— the explicit `NULL` matters: under a MariaDB default configuration, a `TIMESTAMP` declared
without it silently becomes `NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE
CURRENT_TIMESTAMP`, which would stamp every claim as deleted on any unrelated update).

`CHECK chk_claim_complete (status_id = 12 OR (description IS NOT NULL AND incident_date
IS NOT NULL))` — a draft (status id `12`) may be incomplete; anything else must have both
fields filled in. The literal `12` is the seeded id of the `'draft'` row in `status`
(inserted last, out of otherwise-workflow order, specifically so it lands on this id) and
is kept in step with `utils/statusIds.js`'s cached lookup by hand, since a `CHECK`
constraint cannot contain a subquery to look it up dynamically.

`is_deleted`/`deleted_at` implement a soft delete: a customer can withdraw a claim while
it's still theirs to manage, but the row is never physically removed, so an admin's review
queue keeps a full audit trail of withdrawn claims even though the owner's own list and
detail page treat it as gone. This is a boolean flag rather than another `status` row
because "deleted" is orthogonal to the claim's workflow state — unlike `draft`, which is a
genuine stage the claim passes through, "deleted" can happen from more than one stage and
isn't itself a stage. `CHECK chk_claim_deleted (is_deleted = (deleted_at IS NOT NULL))`
(Task 24) keeps the pair moving together, the way `chk_user_avatar` does for the avatar
columns: `deleted_at` is set exactly when `is_deleted` is `TRUE`.

Indexes on `purchased_policy_id`, `status_id`, `claim_date` (non-unique).

### `claim_document`
`id` (PK), `claim_id` (FK → `claim.id`, `ON DELETE CASCADE`), `file_path` (`VARCHAR(500)`,
`NOT NULL` — server-generated, under `storage/uploads/claims/`, never derived from the
client's original filename), `file_name` (nullable — the client's original filename, kept
only for display), `mime_type` (nullable — the *detected* type from the file's actual
bytes, never the client's claimed one; see `docs/SECURITY.md`), `uploaded_at`. Index on
`claim_id` (non-unique).

### `notification`
`id` (PK), `user_id` (FK → `` `user`.id ``, `ON DELETE CASCADE`), `template_key`
(`VARCHAR(100)`, `NOT NULL` — e.g. `'claim.approved'`), `params` (`JSON`, nullable — e.g.
`{"purchasedPolicyId": 6, "days": 3}`), `is_read` (default `FALSE`), `created_at`. No
message column at all — see `docs/I18N.md` §4 for how the actual sentence is produced at
read time. Indexes on `user_id`, `is_read` (non-unique).

### `company_review`
Task 15. `id` (PK), `company_id` (FK → `insurance_company.id`, `ON DELETE CASCADE`),
`user_id` (FK → `` `user`.id ``, `ON DELETE CASCADE`), `stars` (`TINYINT UNSIGNED NOT
NULL`, `CHECK (stars BETWEEN 1 AND 5)`), `comment` (`TEXT`, nullable, the customer's own
words — not translated), `is_hidden` (`BOOLEAN`, default `FALSE` — admin moderation;
excluded from the rating), `created_at`, `updated_at`. `UNIQUE (company_id, user_id)` —
one review per customer per company; resubmitting edits it. Indexes on
`(company_id, is_hidden, created_at)` and `user_id`. "Only the company's customers may
review it" spans `purchased_policy → policy`, so it's checked in the write transaction,
not by a constraint.

### `sessions`
`session_id` (`VARCHAR(128)`, `PRIMARY KEY`), `expires` (`INT UNSIGNED`, `NOT NULL`),
`data` (`MEDIUMTEXT`, nullable). `CREATE TABLE IF NOT EXISTS`, with an explicit
`utf8mb4_bin` collation and its own `ENGINE=InnoDB` — the only table with these overrides,
because its shape is dictated entirely by `express-mysql-session`, not by this project's
own schema conventions. No foreign key to `user`: the logged-in user's identity lives
inside the serialized session `data` blob, not as a separate relational column.

### `schema_migrations`
`version` (`VARCHAR(100)`, `PRIMARY KEY` — a file name in `docs/db/migrations/` without
`.sql`), `applied_at` (`TIMESTAMP`, `DEFAULT CURRENT_TIMESTAMP`). Task 20: which migration
scripts this database has had. `npm run db:migrate` applies the missing ones in order and
adds a row only after a file has run successfully; a fresh install from `insurance_db.sql`
starts with every migration recorded.

## 3. Every foreign key, with its delete/update behavior

| Child.column | Parent.column | ON DELETE | ON UPDATE |
|---|---|---|---|
| `status.status_type_id` | `status_type.id` | RESTRICT (default) | CASCADE |
| `policy.company_id` | `insurance_company.id` | CASCADE | CASCADE |
| `policy.policy_type_id` | `policy_type.id` | RESTRICT (default) | CASCADE |
| `coverage_feature.policy_type_id` | `policy_type.id` | CASCADE | CASCADE |
| `policy_coverage.policy_id` | `policy.id` | CASCADE | CASCADE |
| `policy_coverage.feature_id` | `coverage_feature.id` | CASCADE | CASCADE |
| `purchased_policy.user_id` | `` `user`.id `` | CASCADE | CASCADE |
| `purchased_policy.policy_id` | `policy.id` | RESTRICT (default) | CASCADE |
| `purchased_policy.status_id` | `status.id` | RESTRICT (default) | CASCADE |
| `payment.purchased_policy_id` | `purchased_policy.id` | CASCADE | CASCADE |
| `payment.status_id` | `status.id` | RESTRICT (default) | CASCADE |
| `claim.purchased_policy_id` | `purchased_policy.id` | CASCADE | CASCADE |
| `claim.status_id` | `status.id` | RESTRICT (default) | CASCADE |
| `claim_document.claim_id` | `claim.id` | CASCADE | CASCADE |
| `notification.user_id` | `` `user`.id `` | CASCADE | CASCADE |
| `company_review.company_id` | `insurance_company.id` | CASCADE | CASCADE |
| `company_review.user_id` | `` `user`.id `` | CASCADE | CASCADE |

The pattern is consistent: a row that exists **because of** another row (a policy because
of its company, a purchase because of its user, a claim document because of its claim)
cascades on delete. A row that merely **references a shared lookup value** (a policy's
type, any status) is `RESTRICT` — the six FKs into `policy_type`/`status`/`policy` from
the "owning" side omit `ON DELETE` entirely, so InnoDB's implicit default applies; this is
intentional, since removing a status or policy type out from under rows still using it
would be a data-integrity mistake, not a cleanup.

`policy_coverage` is the only table with a composite primary key instead of a surrogate
`id`. Every other table's constraints follow the two patterns above without exception.
