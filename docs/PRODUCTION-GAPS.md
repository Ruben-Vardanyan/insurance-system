# Production gaps

What would still be required before this project could take real users and real money,
and why each item was left out of a university coursework build. The security measures
that *are* in place — CSRF, parameterized queries, bcrypt, rate limiting, uploads outside
the webroot, ownership checks in every query, a clean `npm audit` — are described in `docs/SECURITY.md`; this
document is specifically about what's missing, on purpose, and what closing each gap
would actually take.

---

## Payments are simulated

`utils/cardPayment.js` validates a card number's format (Luhn check, IIN-derived brand)
and simulates a gateway authorization delay — no card number, expiry, or CVV is ever
stored, logged, or sent anywhere. This is not a shortcut that happens to be safe; it's the
only responsible thing to do without a real payment processor, since handling actual card
numbers puts an application squarely inside PCI DSS scope, an entire compliance regime
this coursework has no reason to take on.

**What real integration would take:** a processor like Stripe or Adyen, where card data
never touches this server at all — the browser talks to the processor directly, and the
application stores only an opaque payment reference.

## No TLS assumed locally

`server.js` conditions the session cookie's `secure` flag, and the CSP's
`upgrade-insecure-requests` directive, on an explicit `IS_PRODUCTION` environment
variable rather than always assuming HTTPS — deliberately, since the app is graded and
demonstrated over plain HTTP on a local network. **What real deployment would take:** TLS
termination in front of the app (a reverse proxy or the hosting platform's own layer),
`IS_PRODUCTION=1` set alongside it so cookies actually require HTTPS, and HSTS.

## No password reset

There's no "forgot password" flow at all — a locked-out account needs direct database
intervention. **What it would take:** a signed, single-use, expiring token emailed to the
account, exchanged for a one-time password-reset form. Bolting this on carelessly is a
classic way to introduce an account-takeover hole (a guessable or non-expiring token, a
reset link that leaks the account's existence); it needs to be designed in from the start
of a real deployment, not added later under pressure.

## No audit trail

Nothing records *who* changed a claim's status, edited a company, hid a customer's review,
or changed a user's role and when — only the current state. Insurance is a regulated domain; a real deployment
needs to be able to answer "who approved this claim, and when" long after the fact.
**What it would take:** an append-only audit table, written inside the same transaction as
the change it's recording (see `docs/TRANSACTIONS.md` for where each of those transactions
already is — the audit insert would join them, not require new ones).

## No database migrations

`docs/db/insurance_db.sql` and `seed_data.sql` build a fresh database. Since Task 15 a
schema change also ships a hand-written script in `docs/db/migrations/` that updates an
existing database in place — but nothing records which scripts a database has already had,
so each one is run by hand by whoever updates the database. **What it would take:** a migration
tool (Knex, Sequelize's migrations, or similar) that tracks applied migrations in a table of
its own and runs the missing ones on deploy, in order.

## No backup or retention policy

Claim documents (potentially medical reports, police reports, receipts), profile
pictures, and payment records are exactly the kind of data that can't be casually lost — and, for the same
regulatory reasons as the missing audit trail, can't be kept forever either.
**What it would take:** automated, tested backups, plus an explicit, deliberately-chosen
retention and deletion policy for personal and financial records — a legal question as
much as a technical one.

## Legal and regulatory compliance

Armenia's personal data protection law and its insurance regulations both apply to the
kind of data this app collects and stores — health information implied by claims, ID
document numbers, incident narratives. This is not a gap a development team closes by
writing more code; it needs a lawyer, and it may gate whether or when a real launch is
even possible, regardless of how complete the software is.

## Two smaller, honest loose ends

- **`middleware/rateLimiters.js`'s counters are in-process memory**, not a shared store —
  they reset on every restart and aren't shared across multiple server instances. Fine for
  a single-process deployment; a real multi-instance deployment behind a load balancer
  would need a shared store (Redis is the usual choice) so the limit actually applies
  per-account/IP rather than per-instance.
- **`middleware/auth.js`'s `requireAdmin` responds with a plain-text 403** rather than the
  site's styled error page — every other rejected request in the app (404, 500, a CSRF
  failure) renders through the normal layout; this one specific path doesn't yet.
- **`csurf` is deprecated upstream.** It still works and, after the dependency audit
  (`docs/SECURITY.md` §14), has no open advisory — but it gets no more fixes. A real
  deployment would replace it with a maintained CSRF middleware (or a small
  synchronizer-token check on the session of its own) before the next advisory lands.

## What this project deliberately does NOT list here

Anything that's actually implemented — CSRF tokens, parameterized queries, bcrypt-hashed
passwords, uploads kept outside `public/` and served only through their own routes (claim documents ownership-checked), rate limiting on
login/register, ownership enforced in the query rather than filtered after the fetch,
profile pictures re-encoded to strip their metadata — is
not a gap, and isn't repeated in this document. See `docs/SECURITY.md` for what's actually
in place and how each control is configured.
