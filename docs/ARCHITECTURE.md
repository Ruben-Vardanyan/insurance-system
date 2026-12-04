# Architecture

How the codebase is organized, how a request actually flows through it, and where the
global/shared pieces live. This is the map to read before `docs/PAGES.md` (one page at a
time) or `docs/SECURITY.md` (one control at a time) — both assume this structure.

---

## 1. The shape of the stack

Node.js + Express + EJS + MySQL (`mysql2/promise`), no framework beyond Express and no ORM.
Every SQL statement in the codebase is hand-written and parameterized, in a
`controllers/*.js` file or a small `utils/*.js` helper it calls — there is no separate
"model" layer with its own classes. That is a deliberate simplicity choice for a project
graded on the SQL itself being visible and correct, not on architectural abstraction.

Mapped onto MVC terms anyway, since the pattern is still there in spirit:

| MVC role | Where it actually lives |
|---|---|
| **Model** | Raw SQL in `controllers/*.js` (via the pool in `config/db.js`) and a handful of `utils/*.js` modules that wrap a query used from more than one controller (`utils/purchasedPolicy.js`, `utils/notifications.js`, `utils/paymentHistory.js`, `utils/statusIds.js`, `utils/companyRating.js`) |
| **View** | `views/*.ejs` content templates, each wrapped in `views/layout.ejs`, composed from `views/partials/*.ejs` |
| **Controller** | `controllers/*.js` — one file per feature area, each exporting the functions its matching `routes/*.js` file wires to a path |

## 2. Directory map

```
server.js          Express app setup, middleware order, route mounting, startup
config/            DB connection pool, session store, session lifetimes
routes/            One file per feature area — path + method + middleware chain, no logic
controllers/       Route handler logic: queries, validation, view-model shaping
middleware/        Cross-cutting request behavior — auth, i18n, rate limits, uploads, errors
views/             EJS templates (one per page) + partials/ + layout.ejs
public/            Static assets served directly: css/, js/ (client-side scripts)
shared/            Code required by BOTH Node and the browser (see §6)
utils/             Small, reusable helpers — formatting, icons, localization, shared queries
locales/           am.json / en.json / ru.json — every UI string, see docs/I18N.md
storage/           Uploads (claim documents, company logos, profile pictures) — outside public/, never served directly
scripts/           One-off scripts: db:setup, db:seed, verify:pricing
docs/              This documentation
```

`routes/*.js` and `controllers/*.js` come in matched pairs by feature area (`auth`,
`home`, `companies`, `policies`, `compare`, `purchase`, `claims`, `myPolicies`,
`dashboard`, `notifications`, `payments`, `profile`, `admin`, plus `pages.js` for the
handful of routes — login/register GET, privacy policy — and `lang.js` for the language
switcher's `POST /lang`, both too small to need their own controller). Two controllers have
no route file of their own: `reviewController.js` (company reviews, wired from
`routes/companies.js` and `routes/admin.js`) and `avatarController.js` (profile pictures,
wired from `routes/profile.js`). A route file's job is purely "which path, which method, which middleware,
which controller function" — it contains no query logic and no view-model building.

## 3. The request lifecycle

Every request passes through the same pipeline, in this order (`server.js`):

```
 1. helmet()                        security headers, incl. Content-Security-Policy
 2. express.static(public/)         serves css/js/images directly, bypasses everything below
 3. express.static(shared/, at /shared)   serves shared/pricing.js to the browser (see §7)
 4. cookieParser()                  req.cookies
 5. express.urlencoded() / .json()  req.body — must run before csrf(), which reads _csrf from it
 6. session()                       loads/creates the session, backed by MySQL (config/sessionStore.js)
 7. attachCurrentUser               res.locals.currentUser / loggedIn
 8. attachUnreadNotificationCount   res.locals.unreadNotificationCount (nav bell badge)
 9. attachI18n                      res.locals.locale / t / localize / originalUrl
10. csrf()                          verifies the token on any state-changing request
11. res.locals.csrfToken            issues the token every form/view needs
12. every feature router, in turn   the first one whose path matches handles the request
13. notFoundHandler                 no router matched -> styled 404
14. errorHandler                    anything thrown/passed to next(err) anywhere above -> styled 500
```

Steps 7–9 all run **before** `csrf()` deliberately: if CSRF verification fails, the error
handler re-renders the page the request came from, and that page's `views/partials/nav.ejs`
needs `loggedIn`, the notification count, and `t()`/`locale`/`originalUrl` to already be set
on `res.locals` — registering any of them after `csrf()` would leave that re-render
crashing on an undefined variable instead of showing a friendly "session expired" message.

A single request handler inside a route typically does three things in order: **validate**
(ownership/role checked in the query itself, never after fetching — see
`docs/SECURITY.md`), **write or read** (a multi-table write always inside an explicit
transaction — see `docs/TRANSACTIONS.md`), then **render** (`renderPage()`, below).

## 4. Views: layout + partials

`utils/renderPage.js` is the one function every route uses to produce HTML:

```js
function renderPage(res, next, page, locals) {
    res.render(page, locals, (err, html) => {
        if (err) return next(err);
        res.render('layout', { ...locals, page, body: html });
    });
}
```

It renders the page-specific template first (`views/<page>.ejs`), then renders
`views/layout.ejs` with the resulting HTML as `body` — so every page gets the same
`<head>`, nav, and footer without repeating any of it. `views/layout.ejs` includes
`partials/head.ejs`, `partials/nav.ejs`, and (unless the page passes `hideFooter: true`)
`partials/footer.ejs`.

`views/partials/` holds every piece of markup used on more than one page:

| Partial | Used by |
|---|---|
| `head.ejs` | Every page, via `layout.ejs` — `<head>` tags, stylesheet links |
| `nav.ejs` | Every page, via `layout.ejs` — top nav, mobile drawer, language switcher, logged-in/out state |
| `footer.ejs` | Every page except those passing `hideFooter: true` (policy detail, the 404/500 pages) |
| `policy-card.ejs` | Home, company detail, policy browse — one policy tile |
| `review-stars.ejs` | Company detail (the viewer's own review and the review list) — one review's 1–5 stars, filled and empty |
| `company-card.ejs` | Home, company list — one company tile |
| `my-policy-card.ejs` | My policies, dashboard's preview list |
| `admin-tabs.ejs` | Every admin page — the dashboard/users/companies/claims tab strip |
| `claim-delete.ejs` | Claim detail, the claim edit form — the delete confirmation control |

## 5. Global/shared pieces

- **`config/db.js`** — the one `mysql2/promise` connection pool every controller queries
  through. Every connection it opens is switched to the strict `sql_mode` in
  `config/sqlMode.js` first (see `docs/SECURITY.md` §10). `checkConnection()` pings it once
  at startup, logging the mode it got, so the app fails fast on a bad DB connection instead
  of serving a page that 500s on its first query.
- **`config/sessionStore.js`** — an `express-mysql-session` store on that same pool, so
  logins and the CSRF secret (which lives inside the session) survive a server restart.
- **`config/sessionDuration.js`** — the two session lifetimes ("Remember me" ticked or not),
  shared between `server.js`'s default cookie `maxAge` and `authController.js`'s login logic.
- **`middleware/errorHandlers.js`** — `notFoundHandler` (404) and `errorHandler` (500), the
  last two links in the middleware chain. `errorHandler` never leaks a stack trace or raw
  SQL to the response; see `docs/SECURITY.md`.
- **`middleware/auth.js`, `middleware/i18n.js`, `middleware/notifications.js`,
  `middleware/rateLimiters.js`, `middleware/upload.js`, `middleware/uploadLogo.js`,
  `middleware/uploadAvatar.js`** — see
  `docs/SECURITY.md` for what each one guards and why.

## 6. `shared/` — the one module both sides load

`shared/pricing.js` exports `calculatePremium()` (and a couple of small formatting
helpers). It is `require()`d by Node in every controller that needs a price, and it is
**also** served as a plain `<script>` at `/shared/pricing.js` via its own
`express.static()` mount — a policy's live calculator preview in the browser and the
server's authoritative price come from the exact same function, so they can never
disagree. This is the only file in the project loaded both ways: `utils/` holds
Node-only helpers and `public/js/` browser-only scripts — never mixed.

## 7. Uploads and static files

`public/` is served directly and unconditionally — anything placed there is reachable by
anyone who knows (or guesses) the URL. `storage/uploads/` (claim documents, company logos,
profile pictures) is **not** under `public/` and has no static mount at all; every file in
it is reached through a route of its own. Claim documents are private: their routes check
ownership (or admin) in the query first (`GET /claims/:claimId/documents/:docId` and its
`/preview` sibling). Company logos (`GET /companies/:id/logo`) and profile pictures
(`GET /users/:id/avatar`) are public by design — they appear on public pages — and their
routes build the file path only from the numeric id (plus, for a picture, the version
stored in the database), never from anything else the request sends — see
`docs/SECURITY.md`.

## 8. Errors

`notFoundHandler` and `errorHandler` (`middleware/errorHandlers.js`) are the last two
middleware registered, so anything that falls through every router, or is explicitly
passed to `next(err)`, ends up here. Both render through the same `renderPage()` every
other page uses (nav, footer, current locale intact), rather than a bare Express default
error page. `errorHandler` also has a specific recovery path for an expired CSRF token on
`/login`/`/register`: it re-renders the form the request came from, with a fresh token,
instead of a dead-end 403.
