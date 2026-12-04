# Authentication & Authorization

How login, registration, logout, sessions and role checks work in InsureNow.

This document explains the design, the reasoning behind each decision, and where every
piece lives — so the code can be defended, not just demonstrated.

---

## 1. Overview

InsureNow uses **server-side sessions**, not tokens (JWT). The pages are server-rendered
with EJS, so there is no separate API client that would need to carry a bearer token.

The flow in one line:

```
browser  ──POST /login──▶  validate ──▶ look up user ──▶ bcrypt.compare
                                                              │
                          ┌───────────────────────────────────┘
                          ▼
            regenerate session id ──▶ store user in session ──▶ save to MySQL
                          │
                          ▼
            Set-Cookie: connect.sid=<signed id>   ──▶  redirect /dashboard
```

The cookie holds **only a signed session id**. The user's identity and role live
server-side in the `sessions` table. A client can never edit its own role, because it
never holds it.

---

## 2. Files

| File | Responsibility |
|---|---|
| `routes/auth.js` | The three routes: `POST /register`, `POST /login`, `POST /logout` |
| `controllers/authController.js` | All auth logic: validators, password hashing, session creation |
| `middleware/auth.js` | `attachCurrentUser`, `requireAuth`, `requireAdmin`, `redirectIfAuthenticated` |
| `middleware/rateLimiters.js` | Per-route brute-force limits |
| `middleware/errorHandlers.js` | 404/500 handling + graceful recovery from a stale CSRF token |
| `config/sessionStore.js` | MySQL-backed session store |
| `config/sessionDuration.js` | The two session lifetimes ("Remember me") |
| `config/db.js` | `mysql2/promise` connection pool |
| `utils/renderPage.js` | Renders a page into `layout.ejs` (shared by pages + auth) |
| `server.js` | Middleware order, session setup, CSRF setup, route mounting |
| `views/login.ejs`, `views/register.ejs` | The forms, inline error display, sticky values |
| `views/partials/nav.ejs` | Logged-in vs logged-out navigation, logout form |
| `public/js/pages/login.js`, `register.js` | Client-side pre-validation (convenience only) |
| `public/js/main.js` | Show/hide password toggle |
| `docs/db/insurance_db.sql` | `user` and `sessions` table definitions |

---

## 3. Middleware order (`server.js`)

Order matters. Each layer depends on the ones above it:

```
1. helmet()                     security headers, incl. CSP
2. express.static()             /public assets, and /shared (shared/pricing.js)
3. cookieParser()                parse cookies
4. express.urlencoded/json      parse request bodies  ← must precede CSRF
5. session()                    load session from MySQL by cookie id
6. attachCurrentUser            expose user to all views  ← before CSRF, see note
7. attachUnreadNotificationCount  the nav bell's badge count  ← before CSRF, same reason
8. attachI18n                   locale + t() for all views ← before CSRF, same reason
9. csrf()                       verify token on POST/PUT/DELETE
10. res.locals.csrfToken        expose a fresh token to all views
11. routers (auth → lang → every feature router → pages)
12. notFoundHandler / errorHandler
```

Two details worth knowing:

- **Body parsing must come before CSRF**, because `csurf` reads the `_csrf` field out of
  `req.body`.
- **`attachCurrentUser`, `attachUnreadNotificationCount`, and `attachI18n` all run before
  `csrf()`** deliberately. If CSRF verification fails, the error handler re-renders the
  page — and that page's `nav.ejs` needs `loggedIn`, the unread-notification count, `t()`,
  `locale`, and `originalUrl` to all already exist. Registering any of them after `csrf()`
  means it never runs on a CSRF failure, and the re-render crashes on an undefined
  variable.
- There is no `debug` router. A `GET /debug/db` route existed early on for confirming the
  seed data loaded, but nothing in the app depends on it and it is not mounted.

---

## 4. Registration — `POST /register`

0. **Guest-only** (`redirectIfAuthenticated`): an already-logged-in session is redirected
   to `/dashboard` before anything else runs — see §8's note on this guard. Applies to the
   `GET /register` form too (`routes/pages.js`).
1. **Rate limit** (`registerLimiter`).
2. **Validate** (`express-validator`): names non-empty, valid email, phone format,
   password ≥ 8 characters, terms accepted. A final async validator checks the email
   isn't already taken.
3. On failure → re-render `register.ejs` with **400**, per-field errors, and the submitted
   values kept in the form (the password included, so nothing has to be retyped).
4. **Hash the password** with bcrypt, cost factor 12.
5. **Insert** the user. `role` is written as a **literal `'customer'` in the SQL string**,
   never bound from `req.body`.
6. **Regenerate** the session id, store the user, **save**, redirect to the user's home — `/admin` for an admin, `/dashboard` for a customer (`homeFor`, `middleware/auth.js`).

### Why `role` is a SQL literal

```js
"INSERT INTO `user` (email, phone, password, first_name, last_name, role, is_active)
 VALUES (?, ?, ?, ?, ?, 'customer', TRUE)"
```

There is no code path that can read a role from the client. Submitting `role=admin`
in the form body has no effect — verified by test. Same for `is_active`.

### The duplicate-email race

The uniqueness validator is a `SELECT`, and the `INSERT` happens later — so two
simultaneous registrations of the same address can both pass the check. The `UNIQUE`
index on `email` is what actually guarantees correctness; the application check exists
only to produce a friendly message.

When the race does happen, the loser's `INSERT` fails with `ER_DUP_ENTRY`. That is caught
explicitly and turned into the same "An account with this email already exists." message,
rather than a 500 that leaks the constraint name.

---

## 5. Login — `POST /login`

0. **Guest-only** (`redirectIfAuthenticated`): same guard as registration — an
   already-logged-in session never reaches this handler at all, and can't view or
   resubmit `GET /login` either.
1. **Rate limit** (`loginLimiter`).
2. **Validate** the email format and that a password was supplied.
3. **Look up** the user by email (parameterized query).
4. **`bcrypt.compare`** the submitted password against the stored hash — or against a
   throwaway hash when no user was found, so both paths cost the same (see below).
5. Reject if the user doesn't exist, the password is wrong, **or the account is inactive**.
6. On success: **regenerate** the session id, store `{id, email, firstName, lastName, role, avatarVersion}`
   (`avatarVersion` — Task 16 — versions the nav's profile-picture URL; `null` with none),
   apply the "Remember me" lifetime, **save**, redirect.

### One generic failure message

Every failure — unknown email, wrong password, deactivated account, malformed input —
returns the identical string:

```
Invalid email or password.
```

Distinguishing "no such user" from "wrong password" tells an attacker which addresses are
registered, turning any leaked email list into a confirmed-account list. The email is kept
in the form on failure; the password never is.

### Equal timing on the miss path

An identical message is not enough on its own. Comparing only when a user was found
meant an unknown address skipped bcrypt entirely and was rejected measurably sooner —
about 300 ms sooner, which is trivially detectable over the network. That timing gap
re-opened exactly the account enumeration the generic message exists to prevent.

`controllers/authController.js` therefore always compares:

```js
const passwordMatches = await bcrypt.compare(
    password,
    user ? user.password : DUMMY_PASSWORD_HASH
);
```

`DUMMY_PASSWORD_HASH` is generated once at startup from 32 random bytes at the same
cost factor (12) as real passwords. The plaintext is never stored and never leaves the
process, so no submitted password can match it. Measured interleaved over 40 runs, the
two paths differ by ~1 ms on a ~300 ms operation (0.3%).

It is generated at startup rather than per request because hashing on each miss would
itself take longer than the compare it replaces — reintroducing the same signal.

### Session-id regeneration (session fixation)

`req.session.regenerate()` issues a **new** session id at the moment privileges change.

Without it, an attacker who can plant a known session id in a victim's browser (via a
shared link or an XSS foothold) would still hold a valid id *after* the victim logs in —
silently inheriting the authenticated session. Regenerating invalidates the pre-login id.

### Why `req.session.save()` before redirecting

Sessions are written to MySQL asynchronously. Without an explicit `save()`, the redirect
can be sent before the row is committed, so the very next request (`GET /dashboard`) may
look up a session that isn't there yet and bounce the user back to `/login`. Saving first
makes the sequence deterministic.

---

## 6. Logout — `POST /logout`

`req.session.destroy()` → deletes the row from `sessions` → clears the cookie → redirects
to `/`. Destroying server-side matters: clearing only the cookie would leave a valid
session row that a copied cookie could still use.

It is a **POST**, reached from a small form in `nav.ejs`, because a `GET /logout` can be
triggered by any `<img>` tag or prefetch on a third-party page.

---

## 7. Sessions

### Storage

Sessions are stored in MySQL (`sessions` table) via `express-mysql-session`, configured in
`config/sessionStore.js`.

`express-session`'s default `MemoryStore` keeps sessions in the Node process's RAM. Its own
documentation marks it dev-only: it leaks memory, and **every restart drops every session**.
In practice that meant being logged out on each dev-server reload, and — because `csurf`
keeps its secret inside the session — every already-open page's CSRF token became invalid,
producing "403 invalid csrf token" on the next submit.

Moving sessions to the database fixes login persistence and CSRF-after-restart together,
since both live in the same session record.

Expired rows are swept every 15 minutes (`clearExpired`).

### Lifetime — "Remember me"

Defined once in `config/sessionDuration.js`:

| Checkbox | Lifetime |
|---|---|
| unticked | **24 hours** |
| ticked | **182 days** (~6 months) |

`server.js` applies the 24-hour default to every session; the login controller upgrades it
when the box is ticked. The checkbox controls **lifetime only** — it is never trusted for
anything else.

### Cookie flags (`server.js`)

| Flag | Value | Why |
|---|---|---|
| `httpOnly` | `true` | JavaScript cannot read the cookie, limiting XSS damage |
| `sameSite` | `'lax'` | Cookie isn't sent on cross-site POSTs — CSRF defence in depth |
| `secure` | `IS_PRODUCTION` | HTTPS-only in production; off locally so http works |
| `maxAge` | 24h / 182d | See above |

The cookie is signed with `SESSION_SECRET` from `.env`, so a tampered id is rejected.

---

## 8. Authorization

`middleware/auth.js` exports four functions:

| Function | Behaviour |
|---|---|
| `attachCurrentUser` | Sets `res.locals.currentUser` and `res.locals.loggedIn` on every request |
| `requireAuth` | Redirects to `/login` if there is no session user |
| `requireAdmin` | Responds 403 unless `req.session.user.role === 'admin'` |
| `redirectIfAuthenticated` | The mirror image of `requireAuth`: redirects an already-logged-in session to its home — `/admin` for an admin, `/dashboard` otherwise (`homeFor`). Guards `GET`/`POST /login` and `GET`/`POST /register` (`routes/pages.js`, `routes/auth.js`). Without it, an already-logged-in session could still load the login/register forms via a bookmark or the back button, or resubmit valid credentials for a *different* account and silently switch identity mid-session, since `register()`/`login()` both call `req.session.regenerate()` unconditionally with no "already logged in" check of their own. |

`requireAuth` guards every route that needs a logged-in customer: `GET /dashboard`
(`routes/dashboard.js`), the profile routes (`routes/profile.js`), and every
customer-facing claims/policies/payments/notifications route. `requireAdmin` is stacked
after `requireAuth` on all six admin routes in `routes/admin.js` (dashboard, user list,
user role/status update, company list, company edit form, company update) — it is in
active use, not reserved for a future task.

The role is read from `req.session.user.role` — set server-side at login from the database
row. It is never read from a form field, query string, or cookie.

> **Note for later tasks:** role checks answer *"may this user use this feature?"*. They do
> **not** answer *"does this record belong to them?"*. Per-record ownership must be enforced
> inside the query (`WHERE user_id = ?`), not by filtering after the fetch.

---

## 9. CSRF protection

`csurf` is applied globally in `server.js`. The token is exposed to every view as
`res.locals.csrfToken`, and every form includes:

```html
<input type="hidden" name="_csrf" value="<%= csrfToken %>">
```

The secret lives in the session; the token in the form is derived from it. A cross-site
form can't read the token, so its forged POST fails.

### Handling a stale token

A token goes stale when its session expires or is destroyed — for example a form left open
overnight, or logging out in another tab. `middleware/errorHandlers.js` intercepts
`EBADCSRFTOKEN`:

| Route | Behaviour |
|---|---|
| `/login`, `/register` | **Submission is still rejected** (403, credentials never processed). The form is re-rendered with a **fresh token** and "Your session expired. Please try again.", values preserved, so retrying works. |
| `/logout` | Session destroyed and user redirected. A forged logout is not destructive — it merely ends a session — so stranding the user on an error page costs more than it protects. |
| everything else | Normal error handling. |

This is presentation only for login/register: no state changes on a failed token.

---

## 10. Rate limiting

`middleware/rateLimiters.js` — separate `express-rate-limit` instances per route, so
exhausting one doesn't lock the others.

| Route | Limit |
|---|---|
| `POST /login` | 20 per 15 min per IP |
| `POST /register` | 20 per 15 min per IP |
| `POST /logout` | 100 per 15 min per IP |

Ten seeded accounts with unlimited password guesses would be an open invitation to
brute-force. Login and register are capped tighter than logout specifically because they
are the two routes a guessing attack would actually hit — 20 per 15 minutes is tight enough
to make guessing impractical while still comfortably covering a real user who mistypes
their password a few times in a row. Logout has no brute-force concern of its own, so it
stays at the more permissive 100. When the limit is hit, a custom handler re-renders the
styled page with the message instead of
`express-rate-limit`'s default plain-text response.

> Counters are in memory, so they reset on restart. Acceptable here; a shared store
> would be required behind multiple instances.

---

## 11. Password handling

- Hashed with **bcrypt, cost factor 12** (`BCRYPT_ROUNDS` in `utils/passwordHash.js`, shared by `authController.js` and
  `profileController.js`).
- Verified with `bcrypt.compare` — never by comparing hashes directly.
- Never logged, never stored in the session, never rendered into HTML.
- The stored value is always a 60-character bcrypt hash (verified across all rows).

Seeded accounts share the development password **`InsureNow2026!`**, including
`admin@insurenow.am` and `moderator@insurenow.am`. That is a *development* convenience,
documented so the graders can log in — it is not a production pattern.

---

## 12. Validation: two layers

| Layer | Where | Purpose |
|---|---|---|
| Client | `public/js/pages/login.js`, `register.js` | Instant feedback, no round trip |
| **Server** | `controllers/authController.js` | **The authoritative check** |

The client rules mirror the server's, but are pure convenience — anyone can bypass them with
devtools or `curl`. Every rule is enforced again server-side, and only the server can check
email uniqueness or verify a password.

The email input is `type="text"`, not `type="email"`, so the browser's native validation
bubble never fires and *all* messages appear in one consistent style under the field.

### Output escaping

All user-supplied values render through `<%= %>`, which HTML-escapes. A name submitted as
`<script>alert(1)</script>` is redisplayed as inert text — verified by test.

---

## 13. Database

### `user` (`docs/db/insurance_db.sql`)

| Column | Notes |
|---|---|
| `email` | `VARCHAR(150)`, **UNIQUE**; CI collation, so case-only duplicates are rejected |
| `password` | `VARCHAR(255)` — bcrypt hash |
| `role` | `ENUM('customer','admin')`, default `'customer'` |
| `is_active` | Login is refused when false |

`user` is a **MySQL reserved word** — it must always be backticked: ``FROM `user` ``.

### `sessions`

Written and read only by `express-mysql-session`; column names are fixed by that driver.

| Column | Purpose |
|---|---|
| `session_id` | Primary key; matches the signed value in `connect.sid` |
| `expires` | Unix timestamp; drives expiry and cleanup |
| `data` | JSON — the session user and the CSRF secret |

---

## 14. Verified behaviour

The implementation was tested against a live server and database (43 checks):

- Register → auto-login → dashboard; logout; login as seeded customer and admin
- Every validation rule, duplicate email (including different case), sticky form values
- All four login failure modes return the identical message and status
- `role=admin` / `is_active=0` in the request body ignored — DB shows `customer`, active
- SQL injection attempts (`' OR '1'='1`) → generic message, no error (parameterized queries)
- XSS payload HTML-escaped on redisplay
- CSRF: bad and missing tokens both 403 on login and register
- `GET /logout` → 404; state changes are POST-only
- Session id changes on login (anti-fixation)
- Logout deletes the session row; deactivated user cannot log in
- Session lifetimes measured at 1 day / 182 days
- Login and CSRF token both survive a server restart

---

## 15. Known gaps

Out of scope for the coursework; see `docs/PRODUCTION-GAPS.md`.

| Gap | Impact |
|---|---|
| **No password reset** | A locked-out user needs manual DB intervention |
| **Rate limits are per-process** | Counters reset on restart and aren't shared across instances |
| **No TLS assumed locally** | `secure` cookies only apply when `IS_PRODUCTION=1` |
| **No audit trail** | No record of logins or role changes — regulated insurance would require one |
| **`requireAdmin` returns plain text** | Should render a styled 403 page matching the rest of the site |
