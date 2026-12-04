# Transactions

Ticket #48 is graded on **database transactions** and **UI simplicity**. This document covers
the first: every multi-table write in the project that needs one, what each protects
against, and the decisions taken around it. The purchase transaction below is the one to
start with — every other transaction in the codebase (§9 onward) follows the same shape.

Code: `controllers/purchaseController.js`, `submitPurchase()`.

---

## 1. The transaction boundary

`POST /purchase` writes **four tables in five statements**, inside one explicit transaction:

| # | Table | What it records |
|---|---|---|
| 1 | `user` | the customer's billing details (country, city, address, ID number) |
| 2 | `purchased_policy` | what was bought, for how long, at what price, on which payment plan |
| 2b | `purchased_policy` | the policy reference — a second statement, see below |
| 3 | `payment` | that it was paid for, by what card, for how much |
| 4 | `notification` | that the customer was told (`template_key = 'purchase.confirmed'`) |

**Why step 2b is a separate UPDATE.** The customer-facing reference is
`INS-<year>-<id padded to 5>`, and it embeds the row's own `AUTO_INCREMENT` id — which
does not exist until the INSERT has run. A generated column is not an option either:
MySQL and MariaDB both forbid generated expressions over an `AUTO_INCREMENT` column. So
the flow inserts, then fills the reference in. Being inside the transaction is exactly
what makes that safe: either the row commits *with* its number or neither exists, and no
other session can observe the gap between the two statements. The column is nullable only
to permit that ordering — no committed row has a NULL reference, and a `UNIQUE` index
enforces the rest.

```js
const connection = await pool.getConnection();
try {
    await connection.beginTransaction();
    // ... the four writes ...
    await connection.commit();
} catch (err) {
    await connection.rollback();
    throw err;
} finally {
    connection.release();
}
```

Three details in that skeleton are deliberate:

- **`pool.getConnection()`, not `pool.query()`.** A transaction lives on a single
  connection. `pool.query()` is free to hand each statement a *different* pooled
  connection, which would scatter these four writes across four separate implicit
  transactions — no atomicity at all, while looking exactly like a transaction in the
  source. This is the single easiest way to write a transaction that isn't one.
- **`rollback()` in `catch`.** Any failure — a constraint violation, a dropped connection,
  a bug in the code between two inserts — undoes everything already written.
- **`release()` in `finally`.** On both paths. A connection that is never released is gone
  from the pool permanently; ten of those and the app stops serving requests entirely.

---

## 2. What partial failure would look like without it

The four writes are not four independent facts. They are one event — "this customer bought
this policy" — recorded in four places. Splitting it produces states that are not merely
incomplete but **wrong, and undetectably so**:

- **`purchased_policy` without `payment`** — an active policy nobody was ever charged for.
  The customer is genuinely covered (the row says `status = active`, and every claim check
  in the app trusts that), and the company has no record that money is owed. Nothing later
  can distinguish this from a legitimately free policy.
- **`payment` without `purchased_policy`** — a payment pointing at a policy that doesn't
  exist. This half happens to fail loudly, because `fk_payment_pp` rejects the orphan
  outright. But that is luck: it holds only because the insert order is favourable. Relying
  on FK ordering to get atomicity right is not a design, it's a coincidence.
- **`purchased_policy` + `payment` without `notification`** — the customer is charged and
  covered but never told. The first they hear of it is a bank statement.
- **`user` updated, nothing else** — the billing address changes on the account for a
  purchase that never completed.

With the transaction, exactly two outcomes are possible: all four rows exist, or none do
and the customer sees a clean error and can retry. There is no third state to reconcile.

---

## 3. Isolation level

**MySQL/InnoDB's default, `REPEATABLE READ`.** Not overridden.

The relevant question is what this transaction actually reads. It reads nothing that it
then writes back a value derived from — there is no "read the balance, subtract, write it
back" step, which is the pattern that needs stronger isolation. The policy row is read
*before* the transaction opens (to price the quote), and the four writes are plain inserts
plus one update scoped to a single `user` row by primary key.

So:

- `SERIALIZABLE` would add lock contention and buy nothing here.
- `READ COMMITTED` isn't needed either — nothing in this transaction is long-running enough
  for the throughput difference to matter at this scale.

Worth being able to say out loud: the price is **not** re-read inside the transaction. If an
admin edited `policy.base_price` between the quote and the commit, the purchase would still
commit at the quoted price. That is the correct behaviour — a customer is charged what they
were shown — and `purchased_policy.calculated_price` plus `rating_inputs` records exactly
what that was, so it stays reproducible afterwards.

---

## 4. Price is recalculated server-side, always

The `POST /purchase` form contains **no price field**. There is nothing to tamper with.

What it does submit is the *configuration*: policy id, term, payment plan, and the risk
options. Every one of those is re-validated and re-priced by `shared/pricing.js` —
the same module the browser's live calculator uses, so the two cannot drift — before a row
is inserted:

- an out-of-range term is rejected (`assertMonths` / `assertTravelDays`)
- an unknown risk option is rejected rather than defaulting to a neutral `1.00`
- a payment plan that doesn't suit the term is rejected (`assertPaymentFrequencyForTerm`)

Any of those throws a 400-tagged error, and the request is redirected back to the policy
page rather than being priced on a guess. Verified: a hand-edited `?duration=999` or
`?vehicleAgeBand=hacked` never reaches checkout.

---

## 5. What the single payment row actually charges

A design decision worth being able to defend, because the two numbers differ:

- `purchased_policy.calculated_price` = the **whole-term total** (`calculatePremium()`'s
  `total`).
- `payment.amount` = the **first instalment only** (`period.amount`), or the whole total
  where the term is a single payment (Travel, `once`, or a term that works out to one
  instalment).
- `purchased_policy.instalment_count` / `instalment_amount` (Task 17) = the plan itself,
  `period.count` × `period.amount` (1 × the total for a single payment). The CHECK
  `chk_pp_instalments` rejects the INSERT, and with it the whole purchase transaction,
  unless `calculated_price = instalment_amount × instalment_count`. The first payment is
  `instalment_no = 1`.

So a 20-year Life policy on the annual plan stores a 23,423,400 ֏ term total and a
1,171,170 ֏ payment — the first year. Recording the full term as paid on day one would
claim money was collected that wasn't.

The consequence is the **next payment date** shown on checkout and confirmation: the start
date plus one period (one month, or one year), and hidden entirely where there is no second
instalment.

That date is not purely informational: a customer can pay the next instalment themselves
from their purchased-policy page, and doing so advances the column one period (§12). What
it does not do is trigger anything on its own — **there is still no billing scheduler**,
nothing collects an instalment automatically, and a customer who never comes back is never
charged again. That is consistent with payments being
simulated throughout (see `docs/PRODUCTION-GAPS.md`); a real deployment needs a
recurring-billing job plus a real processor, and that job is what would consume this date.

The 11 seeded historical purchases were recomputed to match this convention, so seeded and
live-purchased rows tell the same story (`docs/db/seed_data.sql`).

---

## 6. The purchase is a snapshot, not a view of the catalog

Four values are copied onto the purchase at the moment of sale rather than read back from
`policy` or `user` later. They are all the same decision:

| Column | Why it is copied, not looked up |
|---|---|
| `discount_percent` / `discount_amount` | `policy.annual_discount_percent` is admin-editable. Reading it back would restate what an existing customer paid the moment the rate changed. |
| `billing_details` (JSON) | `user` holds only the CURRENT address and the customer's next purchase overwrites it. An old policy would appear to have been sold to an address that did not exist then. |
| `base_price` | The policy's base price at the moment of sale (Task 19). `policy.base_price` is admin-editable, so the price is never explained from the live value. |
| `rating_inputs` (JSON) | Records WHY the price was what it was: the options chosen and, under `factors`, the multiplier each was priced at (Task 18), so the figure stays reproducible even after a rate changes. |
| `card_first4` / `card_last4` / `provider` | The card is gone after the request; these eight digits and the network name are all that remain for the receipt. |

`billing_details` is JSON rather than five more columns for the same reason `rating_inputs`
is: it is a record kept whole for audit, never filtered or joined on.

**The confirmation page follows from this.** It reads every figure straight off the
committed rows and does **not** re-run `shared/pricing.js`. Re-pricing an old purchase
against a catalog that has since moved would either print numbers that differ from what
was charged, or — if the stored term no longer fits the policy's current
`min/max_duration_days` — throw and take the page down. For the same reason it loads the
policy *without* the `is_active` filter: whether a product is still on sale has no bearing
on a customer's right to read a receipt for one they already bought. Checkout keeps the
filter, because a delisted policy must not be buyable.

Two receipt figures are derived rather than stored, and both are exact:
`subtotal = total + discount` (how the discount was applied in the first place), and
`instalment count = total / instalment` (exact because the total is built *as* instalment
× count in the first place, rather than the two being rounded independently).

---

## 7. Two engine notes worth knowing

**The gateway call sits OUTSIDE the transaction.** `POST /purchase` pauses ~1.5s to stand
in for a card authorisation, and it does so *before* `beginTransaction()`. That is the
shape a real integration must take: a gateway call is slow network I/O, and holding an
open transaction — and its row locks — across it would tie up a pooled connection and
block other writers for the whole round trip. The payment is recorded `completed` only
because authorisation returned first.

**MariaDB implements `JSON` as an alias for `LONGTEXT`.** MySQL 8 has a native JSON type
that `mysql2` parses into an object for you; MariaDB — which is what XAMPP ships, and what
this project runs against — hands the same column back as a **string**. Anything reading
`rating_inputs`, `billing_details` or `notification.params` must `JSON.parse` defensively
rather than assume an object — spreading the raw string instead produces one property per
character, which is exactly wrong in a way that's easy to miss until something downstream
fails validation. Every reader of `notification.params` (`utils/notifications.js`) parses
it explicitly for this reason.

---

## 8. Known limitation the database cannot enforce

**MySQL `CHECK` constraints cannot contain a subquery**, so the database *cannot* enforce
that a purchase's duration falls inside its own policy's `min_duration_days` /
`max_duration_days`. That check lives in application code only —
`shared/pricing.js`'s assertions, reached on every quote and every purchase.

This is not theoretical: it is exactly the kind of mistake that let a 20-year purchase end
up out of range against its own policy in the seed data, undetected until read closely.
`chk_pp_dates` (`end_date > start_date`) is enforceable and *is* enforced; the
min/max-duration range check is not, and never can be with a plain `CHECK`.

---

## 9. Where the other multi-table writes are

The purchase transaction above is not the only one. More writes each get their own
explicit `beginTransaction`/`commit`/`rollback`, for the same reason: claim submission, an
admin changing a claim's status, editing a claim, paying an instalment, cancelling a policy,
(Task 15) every write to a company review — saving, deleting, or an admin hiding one — and
(Task 16) uploading a profile picture.
All of them are covered below, each with the same shape — a single commit on success, a
single rollback per failure path, and the connection released in a `finally` that always
runs.

Two writes that are deliberately **not** transactions: `adminController.js`'s
`updateUserAccount` and `updateCompany`, and `claimController.js`'s `deleteClaim`. Each is
a single-statement `UPDATE` (or, for `deleteClaim`, a single `UPDATE ... JOIN`), already
atomic under InnoDB's autocommit — wrapping one statement in `BEGIN`/`COMMIT` adds nothing.
Each function's own header comment says so explicitly, in case a later change adds a second
statement and forgets it now needs a real transaction.

---

## 10. Claim submission

Code: `controllers/claimController.js`, `submitClaim()`.

`POST /claims` writes `claim`, one `claim_document` row per uploaded file, and a
`notification` — the same shape of problem as the purchase transaction, minus the
`user`/billing update: a claim, its evidence, and telling the customer it was received
are one event, not three.

```js
const connection = await pool.getConnection();
let claimId;
try {
    await connection.beginTransaction();
    const [result] = await connection.query('INSERT INTO claim ...', [...]);
    claimId = result.insertId;
    for (const file of validatedFiles) {
        await connection.query('INSERT INTO claim_document ...', [...]);
    }
    await connection.query('INSERT INTO notification ...', [...]);
    if (validatedFiles.length > 0) {
        await fs.mkdir(claimUploadDir(claimId), { recursive: true });
        await Promise.all(validatedFiles.map((f) => fs.writeFile(f.diskPath, f.buffer)));
    }
    await connection.commit();
} catch (err) {
    await connection.rollback();
    if (claimId) await fs.rm(claimUploadDir(claimId), { recursive: true, force: true });
    throw err;
} finally {
    connection.release();
}
```

**What partial failure would look like without it.** A claim without its `claim_document`
rows looks exactly like a claim filed with no evidence — indistinguishable from a customer
who genuinely uploaded nothing, which is a materially different (and worse-supported)
claim. A claim and its documents without a notification means the customer never learns
their submission went through at all, and has no way to find `/claims/<id>` to check.

**Files can't be part of the MySQL transaction — the filesystem has no COMMIT/ROLLBACK.**
This is the one real wrinkle claim submission has that the purchase transaction doesn't.
The upload path is
`storage/uploads/claims/<claim_id>/`, and `claim_id` doesn't exist until the `INSERT` runs
— so the files are necessarily written *after* the claim row exists, which means *inside*
the try block, ahead of `commit()`. Two consequences follow from that ordering:

- A write failure (disk full, permissions) after the DB rows were staged still lands in
  the `catch` and rolls the transaction back — the claim and its `claim_document` rows
  never commit, so the database never claims a file exists that isn't there.
- Rolling the transaction back undoes the *rows*, not any files already written before
  the failure. `catch` removes them by hand: `fs.rm(claimUploadDir(claimId), {recursive:
  true, force: true})`. Skipping this step is the one way this transaction could still
  leave the system in a state a later request can't fully explain — an orphaned file on
  disk with no `claim_document` row pointing at it. Harmless (nothing serves a file
  without that row — see below), but worth cleaning up rather than leaking storage.

Multer buffers the upload in memory (`middleware/upload.js`) rather than writing to disk
itself, precisely so nothing touches the filesystem before ownership and the file
signatures are validated — a failed validation costs nothing to clean up.

**File type is checked twice, and only the second check is real.** `middleware/upload.js`'s
`fileFilter` rejects an obviously-wrong client-declared mimetype early, but that value —
like the extension — comes from the client and is trivially spoofed. The check that
matters is `utils/fileSignature.js`'s `detectFileType()`, run on the actual buffered bytes
after upload, which is also where the stored filename's extension comes from. The client's
original filename and extension are discarded entirely (kept only in `claim_document.file_name`
for display) — using either in a path is a path-traversal hole this project doesn't have.

**Isolation level**: `REPEATABLE READ`, MySQL/InnoDB's default, same as every transaction
in this document. Nothing here reads a row it then writes back a derived value from.

---

## 11. Admin claim status change

Code: `controllers/claimController.js`, `updateClaimStatus()`.

`POST /admin/claims/:id/status` writes `claim` (`status_id` and `note`) and a
`notification` to the claim's owner — same reasoning as every transaction above: without
one, a crash between the two leaves a claim whose status changed silently, with the
customer never told. `getStatusId('claim', status)` resolves the name an admin picked
from a fixed four-option `<select>` (never a raw value trusted from the request body) to
its id — the same cached lookup (`utils/statusIds.js`) every status resolution in this
project uses, purchase and payment included.

The claim's owner (`purchased_policy.user_id`) is read in a plain `SELECT` *before* the
transaction opens — it's a read, not a write, and nothing about it needs to be atomic
with what follows.

---

## 12. Instalment payment

Code: `controllers/myPolicyController.js`, `submitInstalment()`.

`POST /my-policies/:id/pay` writes a `payment` row, advances (or NULLs)
`purchased_policy.next_payment_date`, and writes a `notification` — three writes that only
make sense together. Split them and the database is left **wrong**, not merely
incomplete: a payment without the date advance lets the same instalment be paid twice
(nothing in the schema distinguishes the two rows); a date advance without the payment
records an instalment as collected against money that never arrived, and the sum of
payments stops reconciling with `calculated_price`; either without the notification means
charged and never told.

**This is the first transaction in the codebase that needs `SELECT ... FOR UPDATE`, and
the first that needs a version-token re-check.** Section 3 above says of `submitPurchase`
that "nothing here reads a row it then updates based on that value" — the instalment
transaction is exactly that pattern: it reads `next_payment_date` and the payment rows,
then writes a value derived from them.

- `FOR UPDATE` serializes two concurrent submits against the same row (a double-click, two
  tabs), so the second one blocks until the first commits.
- The lock alone is not sufficient, because **paying an instalment early is allowed** —
  there is no scheduler, and forbidding early payment would make the feature untestable
  against a seed whose dates are all in the past. That means a lock cannot distinguish "a
  legitimate second instalment, paid early" from "the same instalment, submitted twice":
  after the first commits, the row still has *some* instalment due, so the second request
  would happily take it too. The form therefore carries the `next_payment_date` it was
  rendered with as a hidden field, and the server refuses the POST unless the locked row's
  date still matches — the first submit advances the date, so the second's token is stale
  and is rejected with a 409. No new column: `next_payment_date` already changes exactly
  once per instalment, which is precisely what a version token has to do.

- **And behind both, the database itself (Task 17).** The new payment row carries
  `instalment_no` = completed payments + 1, and the UNIQUE `uq_payment_instalment` on
  `(purchased_policy_id, paid_instalment_no)` rejects a second COMPLETED payment for the
  same instalment. `paid_instalment_no` is a generated column that copies `instalment_no`
  only while the payment's status is `completed`, so a failed or refunded attempt never
  blocks the retry. Should a bug ever let a duplicate past the lock and the token, the
  INSERT fails and the transaction rolls back. The guarantee lives in the schema, not only
  in this controller.

Every amount is derived from stored columns — the purchase's `instalment_amount` and
`instalment_count`, `calculated_price`, and how many `completed` payments already exist —
never from `shared/pricing.js` (decision D28: a committed purchase is never re-priced).
Refunded payments are excluded from the count, or a refund would read as progress toward
the term.

The gateway simulation runs before `beginTransaction()`, same rule as `submitPurchase`: slow
I/O has no business holding a transaction's locks open.

---

## 13. Claim edit

Code: `controllers/claimController.js`, `updateClaim()`.

A customer can edit their own claim while it is `draft` or `submitted`, including adding
and removing documents — `claim` (the incident fields) and `claim_document` (inserts for
new files, deletes for removed ones) in one transaction, same reasoning as claim
submission.

**The edit window is re-checked atomically, not by a prior `SELECT`.** There is no guard
`SELECT` inside the transaction at all — ownership and the current status are read once,
before `beginTransaction()`, purely to decide whether to attempt the write. The actual
guarantee is entirely in the `UPDATE` itself: `WHERE id = ? AND status_id = ? AND
is_deleted = FALSE`, carrying the status the row was expected to still be in, checked with
an `affectedRows === 0` assertion after the query runs. Zero rows updated means an admin
moved the claim to `reviewing` (or it was withdrawn) in the gap between that earlier read
and this write — caught here as a 409, not silently accepted. A plain `SELECT` then
`UPDATE` — even inside the same transaction — would race exactly that, since nothing stops
a second connection's write from landing between them; folding the check into the
`UPDATE`'s own `WHERE` clause is what makes it atomic.

**New files and removed files are NOT treated symmetrically, and that asymmetry is
deliberate.** New uploads: validate, `INSERT` the rows, `writeFile` inside the try before
commit — on any failure, unlink **the new files individually**, never
`submitClaim`'s whole-directory `fs.rm`, which would delete the original submission's
files along with the failed edit's. Removed documents: `DELETE` the rows inside the
transaction, but unlink the files **after** commit, best-effort. A file unlinked before a
rollback leaves a `claim_document` row pointing at nothing — unrecoverable, and it 500s
the download route forever. A file left behind after a successful commit is an invisible,
harmless, sweepable orphan. When the filesystem can't participate in the transaction,
order the operations so the failure that *can* happen is the recoverable one.

---

## 14. Policy cancellation

Code: `controllers/myPolicyController.js`, `cancelPolicy()`, `POST /my-policies/:id/cancel`.

Cancelling touches only one table (`purchased_policy`: `cancelled_at`, `next_payment_date`,
`end_date`), so a transaction here is not about coordinating multiple tables the way every
other section above is — it exists because the write depends on a value (the row's own
`next_payment_date`) read moments earlier in the same request, and that read has to be
locked against a concurrent request changing it first.

Reuses §12's `SELECT ... FOR UPDATE` pattern: a double-click or two open tabs must not both
read the same pre-cancellation `next_payment_date` and each derive their own `end_date`
from it. The locked read also re-checks eligibility (`status_name === 'active'`, not
already cancelled, has a `next_payment_date` at all — matching the same `canCancel` rule
the page's own "Cancel" button visibility is computed from) before allowing the write.

**Two different failure shapes, on purpose.** A not-found row (wrong id, or someone else's
policy) returns directly rather than throwing — `next()` still needs an explicit
`rollback()` first here, since this path never reaches the `catch` block, and the
transaction's `FOR UPDATE` lock can't be handed back to the connection pool while still
open. An ineligible-to-cancel row instead throws a 409, letting the surrounding `catch`
roll back once — no rollback is called before that throw, since a connection that's
already been rolled back doesn't need rolling back a second time. `submitInstalment` (§12)
follows the identical rule for its own two 409 guards.

---

## 15. Company review → rating recompute

Code: `controllers/reviewController.js` — `saveReview()` (`POST /companies/:id/review`),
`deleteReview()` (`POST /companies/:id/review/delete`), `toggleReviewVisibility()`
(`POST /admin/reviews/:id/visibility`); shared steps in `utils/companyRating.js`.

`insurance_company.rating` is no longer typed in by an admin. It is a **cache** of the
company's visible reviews in `company_review`: `ROUND(AVG(stars), 1)` — the average of the
1–5 stars, e.g. 4.3 — plus `rating_count`. A cache, not computed on every read, because
~15 pages, the browse page's "★ 4+" filter and three `ORDER BY c.rating` queries all read
it — they stay a plain column read and didn't change.

A cache is only safe if it can never disagree with what it caches. So every write to
`company_review` and the refresh of `insurance_company.rating` happen in **one
transaction**, always in this order:

```
BEGIN
  SELECT id FROM insurance_company WHERE id = ? FOR UPDATE        -- 1. lock the company
  (saveReview only) re-check: has this user bought from this company? 403 if not
  INSERT … ON DUPLICATE KEY UPDATE / DELETE / UPDATE is_hidden     -- 2. the review write
  UPDATE insurance_company SET rating = (SELECT ROUND(AVG…)),      -- 3. refresh the cache
                              rating_count = (SELECT COUNT(*)…)
COMMIT          (any error → ROLLBACK: neither the review nor the rating changes)
```

**Why the lock, and why first.** Two customers of the same company submitting at the same
moment would otherwise both compute the average before either commits, and the second
`UPDATE` would overwrite the first with an average that is missing the first review. With
the company row locked, the second request waits at step 1 until the first commits. Lock
order matters too: under REPEATABLE READ, InnoDB fixes a transaction's snapshot at its first
plain (non-locking) read. If a plain `SELECT` came before the lock, the waiting transaction
would keep a snapshot taken *before* the other review committed, and step 3 would still
miss it. A locking read first means the snapshot is taken after the lock is granted. (For
the same reason `toggleReviewVisibility` looks up the review's `company_id` *before*
`BEGIN`: a review never changes company, so that value can't go stale.) Verified against
MariaDB 10.4: two parallel saves for company 1 both ended up in the average.

**What the rollback guarantees.** Verified by injecting a failure after steps 2 and 3:
inside the transaction the company read 2.0 (2 reviews); after `ROLLBACK` it was back to
3.0 (1 review) with no review row left behind. (Run on the original 0–10 scale, where it
read 4.0 -> 6.0; the transaction logic is identical.)

**Eligibility is checked inside the transaction, not only in the UI.** The company page
only shows the form to someone who has bought a policy from that company (any status: an
expired or cancelled policy still made them a customer). But a POST can be sent without
the form, so `saveReview` re-runs the same `EXISTS (purchased_policy JOIN policy)` check
after taking the lock and throws 403 if it fails. `user_id` always comes from the session,
never from the form, and one review per customer per company is a `UNIQUE (company_id,
user_id)` key, so submitting again edits the review instead of adding a second one.

**`ON DUPLICATE KEY UPDATE … VALUES(col)`,** not the MySQL 8.0.19+ row-alias syntax
(`AS new … new.col`), which MariaDB (the XAMPP default this project runs on) doesn't support.

`adminController.js`'s `updateCompany` no longer writes `rating` at all: the field is gone
from the form, and a `rating` value in a forged POST body is ignored.

---

## 16. Profile picture upload

Code: `controllers/avatarController.js`, `uploadAvatar()`, `POST /profile/avatar`; storage
rules in `utils/avatar.js`.

One table (`` `user` ``) plus one file — the file is the reason for the transaction. A
picture is stored as `storage/uploads/avatars/<user id>/<uuid>.webp`; the row holds that path
in `avatar_path`, and `UNIX_TIMESTAMP(avatar_uploaded_at)` is the version in its URL. The
row and the file have to agree: a row pointing at a file that isn't there is a broken image
on every page that shows this user.

```
(outside the transaction) check the bytes, re-encode with sharp, pick a new random path
BEGIN
  UPDATE `user` SET avatar_path = ?, avatar_uploaded_at = CURRENT_TIMESTAMP
   WHERE id = ?                                                         -- row lock
  SELECT UNIX_TIMESTAMP(avatar_uploaded_at) …                           -- the version
  write the file -> avatars/<id>/<uuid>.webp
COMMIT          (any error -> ROLLBACK + delete the new file)
(after the commit) delete this user's other picture files
```

**Why the write is inside.** If writing the file fails, the transaction rolls
back and the row keeps the old version — whose file is still on disk, untouched, because a
new picture is always a new file name, never an overwrite. Only after the commit is the old
file deleted, so there is no moment when the committed row points at a file that doesn't
exist. **Why the slow part is outside.** Decoding and re-encoding the image can take a while
on a large photo; doing it before `BEGIN` keeps the row lock short. The `UPDATE`'s row lock
also queues two uploads from the same account one behind the other.

Removing a picture is a single-statement `UPDATE … SET avatar_path = NULL, avatar_uploaded_at = NULL` (no
transaction needed, same as §9's single-statement writes), with the files deleted after it.
