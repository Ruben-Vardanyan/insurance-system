# Security

The security system end to end: every middleware in the request pipeline and what it
guards, the libraries behind each control, and the rules applied consistently across
every route and query in the app. `docs/AUTH.md` covers login/session/authorization in
much more depth; this document is the wider picture, including everything AUTH.md
doesn't cover — uploads, injection, output escaping, and how the pieces fit together.

---

## 1. The middleware stack, security-relevant order

From `server.js`, in the order they actually run (see `docs/ARCHITECTURE.md` §3 for the
full, non-security-focused version of this list):

| # | Middleware | What it enforces |
|---|---|---|
| 1 | `helmet()` | Security headers — see §2 |
| 5 | `express.urlencoded()` / `.json()` | Populates `req.body` — must run before CSRF, which reads the token out of it |
| 6 | `session()` | Loads the session from MySQL by its signed cookie id |
| 10 | `csrf()` | Rejects any state-changing request without a valid token — see §4 |
| 12 | every feature router | Each route's own `requireAuth`/`requireAdmin`/`redirectIfAuthenticated` guard runs here, plus any rate limiter |

**`attachCurrentUser`, `attachUnreadNotificationCount`, and `attachI18n` all run before
`csrf()`**, specifically so that if CSRF verification does fail, the page the error
handler re-renders still has everything its nav needs — a security-adjacent ordering
choice, since the alternative is a broken re-render instead of a clean recovery.

## 2. `helmet` — security headers

Applied with two explicit overrides on top of its defaults:

- **`upgrade-insecure-requests` is dropped outside production** (`isProduction`, driven by
  the `IS_PRODUCTION` environment variable — deliberately *not* `NODE_ENV`, see §9).
  Left on, this directive rewrites every `http://` subresource request to `https://`,
  which silently breaks every stylesheet and script when the app is reached over a plain
  HTTP LAN address (testing on a phone) rather than through TLS.
- **`img-src` includes `blob:`** alongside helmet's default `'self' data:`, because the
  claim form's not-yet-uploaded image preview uses `URL.createObjectURL()`, which produces
  a `blob:` URL — without this, the CSP silently blocks the preview image with no
  console error pointing specifically at the CSP as the cause.

Every other default helmet directive (frame-ancestors, script-src, object-src `'none'`,
etc.) is left untouched.

## 3. Session and cookies

- Cookie flags: `httpOnly` (JavaScript in the browser can never read it),
  `sameSite: 'lax'`, `secure: isProduction` (HTTPS-only once `IS_PRODUCTION` is set).
- Sessions persist in MySQL (`express-mysql-session`, `config/sessionStore.js`), not in
  the default in-memory store — so a restart never silently logs everyone out or
  invalidates every open form's CSRF token.
- `req.session.regenerate()` runs on every successful login and registration, before the
  new session is populated — this defeats session fixation (an attacker priming a known
  session id before the victim logs into it).
- An already-authenticated session cannot reach `GET`/`POST /login` or `/register` at all
  (`redirectIfAuthenticated`, `middleware/auth.js`) — without this, a logged-in session
  could resubmit valid credentials for a *different* account and silently switch identity,
  since login/registration regenerate the session unconditionally with no "already logged
  in" check of their own.

See `docs/AUTH.md` §5–§8 for the full login/session design, including the constant-time
login comparison and the generic failure message.

## 4. CSRF

`csurf`, applied globally — every state-changing request needs a valid token, checked
against a secret stored in the session. `res.locals.csrfToken` makes a fresh token
available to every view for a hidden `_csrf` field.

Three multipart forms (claim submission/edit, admin company-logo upload, profile picture
upload — Task 16) carry the token in
the POST action's **query string** instead of a hidden field: `csurf` runs as global
middleware ahead of multer, so for a `multipart/form-data` request it can only ever read
`req.query._csrf` at verification time — `req.body._csrf` doesn't exist yet, since multer
hasn't parsed the body. This is a supported, deliberate variant, not an oversight; every
other form in the app uses the ordinary hidden-field pattern.

A stale/expired CSRF token is recovered gracefully rather than dead-ending in a raw 403:
a forged `/logout` just completes (logging out is never destructive), and a stale
login/register submission re-renders the same form with a fresh token
(`middleware/errorHandlers.js`).

## 5. Role trust and authorization

`role` is never read from `req.body`, a query string, or a cookie in any code path that
decides what a request is allowed to do:

- Registration writes `role` as a **literal `'customer'`** in the `INSERT` SQL string —
  not a bound parameter, so there is no value in the request that could change it.
- Every authorization check (`requireAuth`, `requireAdmin`) reads
  `req.session.user.role`, set server-side at login from the database row.
- The one place `req.body.role` *is* read (`adminController.js`'s `updateUserAccount`,
  behind `requireAuth` + `requireAdmin`) is an admin explicitly setting *another* user's
  role, validated against a fixed allow-list before the write — not a path any request
  can use to escalate its own privileges. The same handler blocks an admin from editing
  their own row server-side, not just via a disabled UI control.

## 6. Ownership — enforced in the query, never after the fetch

Every route that touches a customer's own data binds `user_id = ?` (or the equivalent
join condition) **inside the SQL `WHERE` clause**, so a mismatched id simply returns zero
rows — never a broader fetch filtered down afterward in application code. The recurring
pattern for a resource an admin can also reach, e.g. a claim: `WHERE claim.id = ? AND
(purchased_policy.user_id = ? OR ? = 'admin')`, binding the *session's* role, never a
client-supplied one. This is the same discipline behind every purchased-policy, claim,
payment, and notification query in the app.

## 7. Password handling

- `bcrypt`, cost factor 12, for every stored password — never plaintext, never logged.
- Login always runs `bcrypt.compare`, even when the submitted email doesn't exist, against
  a throwaway hash generated once at startup — so the unknown-address and
  wrong-password paths take the same amount of time and can't be told apart by timing.
- Every login failure — unknown email, wrong password, deactivated account, malformed
  input — returns the identical message, so a response can't be used to enumerate which
  email addresses are registered.

## 8. Rate limiting

`express-rate-limit`, one instance per route so exhausting one never locks out another:
`POST /login` and `POST /register` at 20 attempts per 15 minutes per IP, `POST /logout`
at 100 (no brute-force concern of its own). A hit renders the site's own styled page with
a translated message, not the library's default plain-text response. Counters are held in
process memory — they reset on a restart and aren't shared across multiple instances; see
`docs/PRODUCTION-GAPS.md`.

## 9. `IS_PRODUCTION`, not `NODE_ENV`

The session cookie's `secure` flag, the CSP's `upgrade-insecure-requests` directive, and
`/lang`'s cookie flags are all keyed on a project-specific `IS_PRODUCTION` environment
variable, not the more conventional `NODE_ENV`. This is a deliberate, explicit switch
rather than an oversight — but it means an operator has to remember to set
`IS_PRODUCTION=1` specifically; setting `NODE_ENV=production` alone has no effect on any
of these flags.

## 10. SQL injection

Every query in the codebase is parameterized — user-controlled values are always bound
placeholders (`?`), never concatenated into the SQL string. Where a query is built up
conditionally (search filters, admin list filters), what varies is a **fixed SQL fragment
selected from a whitelist** (e.g. `'role = ?'` pushed onto a conditions array), never raw
user text spliced into the statement; the actual values still travel through the bound
parameters array. `` `user` `` is backticked at every reference, since it's a MySQL
reserved word.

### Strict `sql_mode`

XAMPP's MariaDB 10.4 ships with a global `sql_mode` of only
`NO_ZERO_IN_DATE,NO_ZERO_DATE,NO_ENGINE_SUBSTITUTION`, with no `STRICT_TRANS_TABLES`. In that
mode MariaDB *repairs* a bad write instead of refusing it, and only leaves a warning:

| The write | Non-strict (server default) | Strict (what the app uses) |
|---|---|---|
| `INSERT` that leaves a `NOT NULL` column out | stores `''` / `0`, warning 1364 | `ER_NO_DEFAULT_FOR_FIELD`, nothing stored |
| a 34-char phone into `user.phone VARCHAR(30)` | stores the first 30 chars, warning 1265 | `ER_DATA_TOO_LONG`, nothing stored |

So every connection the project opens sets its own session mode
(`config/sqlMode.js`): the app pool runs `SET SESSION sql_mode = ?` from the pool's
`connection` event (`config/db.js`), once for each physical connection, before that
connection serves its first query. `scripts/db-setup.js` and `scripts/db-seed.js` set it
right after connecting. The session store shares the app pool. Nobody has to edit `my.ini`,
and the mode is an explicit list rather than `@@sql_mode` plus a flag, so the app behaves
the same on any server. If the `SET` fails, the connection is destroyed rather than used
non-strict. The startup log prints the mode the pool actually got:
`Database connected (…, sql_mode=IGNORE_SPACE,STRICT_TRANS_TABLES,…)`.

A strict database turns "too long" from a silent cut into an error, so every free-text
column a form writes is length-checked first and the user gets a field error, not a 500.
The limits live in `utils/columnLimits.js`, mirroring the column sizes: names, email,
billing address, claim location, and claim description / admin note (TEXT, capped at
16,000 characters, which always fits in 65,535 bytes of utf8mb4). The one exception is a
claim document's original filename, which is display-only, so an over-long one is
shortened (extension kept) rather than refused. Company fields already had these checks.

## 11. Output escaping (XSS)

EJS's `<%= %>` HTML-escapes its output; `<%- %>` does not and is used exactly where it's
safe — rendering another server-side partial (a trusted template, never user-supplied
data). Every occurrence of `<%-` in the codebase is a `partials/*` include; there is no
case where raw, unescaped user input reaches the page.

## 12. Uploads

Three upload paths (`middleware/upload.js` for claim documents, `middleware/uploadLogo.js`
for a company logo, `middleware/uploadAvatar.js` for a profile picture), all
`multer.memoryStorage()` — nothing touches disk until the code
has validated the file. The client's declared filename, extension, and MIME type are all
untrusted and discarded:

- **The real file type is detected from the file's own bytes** (`utils/fileSignature.js`),
  checking magic-byte signatures for every accepted format (images, PDF, Office documents
  via their ZIP structure, audio/video containers, and a heuristic last-resort check for
  plain text). A file renamed to claim a different extension is identified by what it
  actually is, not what it's called — a PDF renamed to `photo.png` is still detected and
  stored as a PDF.
- **The on-disk filename is always server-generated** (a random UUID for a claim document,
  a deterministic `<id>.<ext>` for a company logo, `<user id>/<uuid>.webp` for a profile
  picture) — the client's original filename is
  kept only in a database column for display, never used to build a filesystem path,
  which closes off path traversal entirely.
- **Files live under `storage/`, never `public/`.** There is no static mount serving that
  directory; every uploaded file is reached through a route of its own. A claim document's
  route checks ownership (or admin) in its query *before* touching the filesystem —
  `GET /claims/:claimId/documents/:docId` (forces a download) and its `/preview` sibling
  (serves an already-verified image inline). Company logos (`GET /companies/:id/logo`) and
  profile pictures (`GET /users/:id/avatar`) are public on purpose — they are shown on
  public pages — a logo's route builds the path only from the numeric id, and a picture's
  route uses the `avatar_path` the server itself stored for that id, never anything else
  the request sends. Both routes also exclude a soft-deleted
  claim's documents, matching the rule that a withdrawn claim is inert everywhere.
- **Profile pictures are re-encoded, never stored as sent** (Task 16, `utils/avatar.js`).
  They are public — `GET /users/:id/avatar` needs no login, because pictures appear next to
  reviews — so the upload is decoded and rewritten by `sharp` as a 256×256 WebP. That drops
  every byte of metadata, in particular the GPS position a phone writes into a photo's
  EXIF, which would otherwise be published with it. `limitInputPixels` caps what a small
  file may claim to decode to (a decompression bomb). Only JPG/PNG/GIF/WebP are accepted.

## 13. Error handling

`middleware/errorHandlers.js` is the last stop for any error. In production
(`IS_PRODUCTION` set), the response body is always the generic "Internal Server Error" —
never the real exception message, and never a stack trace or raw SQL. Outside production,
the real message is shown to make local debugging practical, but even then nothing beyond
`err.message` is ever sent — the stack trace itself only ever goes to the server's own
console log.

## 14. Libraries

See `docs/TECH_STACK.md` for what each dependency is and why it was chosen; the security-
relevant ones are `helmet`, `csurf`, `cookie-parser`, `bcrypt`, `express-validator`,
`express-rate-limit`, `multer`, `sharp` (profile pictures are re-encoded to strip their
metadata), and `express-mysql-session`. This document describes how
each is actually *configured* in this app; TECH_STACK.md explains what each one is for in
plain terms.

**Dependency audit (2026-10-14).** `npm audit` reported 12 advisories (1 critical, 6 high,
3 moderate, 2 low), all in dependencies, none in the app's own code. Now 0:

| Package | Was | Fix |
|---|---|---|
| `proxy-addr` (via express) — critical, IP spoofing via IPv4-mapped IPv6 | 2.0.7 | 2.0.8 (`npm audit fix`) |
| `multer` — DoS on crafted field names / aborted uploads, size-limit race | 2.2.0 | 2.4.0 (same 2.x API; the upload middlewares are unchanged) |
| `qs` (via express), `ip-address` (via express-rate-limit) | 6.15.3, 10.5.0 | 6.16.0, 10.7.4 (`npm audit fix`) |
| `mysql2` inside `express-mysql-session` — credential leak via auth-plugin downgrade, zlib bomb | 3.10.2 (pinned exactly by express-mysql-session 3.0.3, its latest release) | `overrides` → the project's own `mysql2` (3.24.2). `npm audit fix --force` would have *downgraded* express-mysql-session to 2.x instead. |
| `cookie` inside `csurf` | 0.4.0 | `overrides` → 0.7.2 (what Express uses; same API, and csurf here keeps its secret in the session, not a cookie) |
| `nodemon` → `chokidar` → `braces`, `brace-expansion` (dev only) | — | nodemon removed; `npm run dev` is `node --watch server.js` |

`csurf` itself is **deprecated upstream** (no longer maintained). It has no open advisory
after the override and still works, so it stays for now — replacing it (e.g. with a
synchronizer-token middleware of our own on the session) is a separate task.
