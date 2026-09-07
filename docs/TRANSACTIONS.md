# Transactions

Ticket #48 is graded on **database transactions** and **UI simplicity**. This document covers
the first: where the one real transaction in this project lives, what it protects against,
and the decisions taken around it.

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

So a 20-year Life policy on the annual plan stores a 23,423,400 ֏ term total and a
1,171,170 ֏ payment — the first year. Recording the full term as paid on day one would
claim money was collected that wasn't.

The consequence is the **next payment date** shown on checkout and confirmation: the start
date plus one period (one month, or one year), and hidden entirely where there is no second
instalment. It is informational. **There is no billing scheduler in this project** — nothing
actually collects instalment two. That is consistent with payments being simulated
throughout (see `docs/PRODUCTION-GAPS.md`); a real deployment needs a recurring-billing job
plus a real processor, and that job is what would consume this date.

The 11 seeded historical purchases were recomputed to match this convention, so seeded and
live-purchased rows tell the same story (`docs/db/seed_data.sql`).

---

## 6. The purchase is a snapshot, not a view of the catalog

Four values are copied onto the purchase at the moment of sale rather than read back from
`policy` or `user` later. They are all the same decision:

| Column | Why it is copied, not looked up |
|---|---|
| `discount_percent` / `discount_amount` | `policy.annual_discount_percent` is admin-editable (Task 11). Reading it back would restate what an existing customer paid the moment the rate changed. |
| `billing_details` (JSON) | `user` holds only the CURRENT address and the customer's next purchase overwrites it. An old policy would appear to have been sold to an address that did not exist then. |
| `rating_inputs` (JSON) | Records WHY the price was what it was, so the figure stays reproducible. |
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
`instalment count = total / instalment` (exact because Task 6.8 builds the total *as*
instalment × count rather than rounding the two independently).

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
rather than assume an object. This already cost one round of debugging: spreading the raw
string into the pricing inputs produced one property per character and made every
confirmation page fail validation. Tasks 9 and 10 read `notification.params` — same trap.

---

## 8. Known limitation the database cannot enforce

**MySQL `CHECK` constraints cannot contain a subquery**, so the database *cannot* enforce
that a purchase's duration falls inside its own policy's `min_duration_days` /
`max_duration_days`. That check lives in application code only —
`shared/pricing.js`'s assertions, reached on every quote and every purchase.

This is not theoretical: it is exactly how the seed came to contain a 20-year purchase that
was out of range against its own policy (fixed in Task 6.1). `chk_pp_dates` (`end_date >
start_date`) is enforceable and *is* enforced; the range check is not.

---

## 9. Where the other multi-table writes will be

Task 8 is the first transaction in the codebase, not the last. The same pattern is owed to:

- **Task 9 — claim submission**: `claim` + N × `claim_document` + `notification`.
- **Task 11 — admin claim status change**: `claim` status update + `notification` to the
  claim's owner.

Task 12's checklist re-audits every multi-table write for a transaction and a rollback path.
