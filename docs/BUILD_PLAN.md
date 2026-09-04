# InsureNow — Build Plan (Ticket #48)

Copy each task block into Claude Code one at a time. Do **not** paste them all at once —
one task per session/commit keeps the diffs reviewable and the context small.

---

## Stack decision

| Layer | Choice | Why |
|---|---|---|
| Runtime | Node.js (v20+) | Required by your plan |
| Backend | Express | Minimal, matches a course project's scope |
| Database | MySQL + `mysql2/promise` | Required. Promise API gives clean `async/await` + real transactions |
| Views | **EJS** (server-rendered) | Lets you reuse your existing HTML almost verbatim, with `nav`/`sidebar`/`footer` as partials |
| Frontend JS | Vanilla ES modules | The ticket lists "HTML5, CSS3, JavaScript" — this satisfies it literally |
| Auth | `express-session` + `bcrypt` | Simpler than JWT for server-rendered pages; role check is one middleware |
| Uploads | `multer` | Needed for the `claim_document` requirement |
| Validation | `express-validator` | Keeps route handlers clean |

### Why not Next.js

Next.js is a good tool, but for *this* ticket it's a net loss:

- Your 14 wireframes are plain HTML. Next.js means rewriting every one as JSX components — days of work that produces **zero new grade points**, since the UI already exists.
- The ticket's tech list is "MySQL, HTML5, CSS3, JavaScript". A React SPA is a defensible reading of "JavaScript", but a grader looking for hand-written HTML5/CSS3 may not see what they expect.
- The ticket's actual headline is **"database transactions and UI simplicity"** — the points are in your SQL layer and your UX, not your frontend framework.

Pick Next.js only if you specifically want React on your CV and have the extra week. If so,
keep the same Express API and put Next.js in front of it as a separate client — don't try to do
both in one codebase.

### The thing to not lose sight of

The ticket title is *"տվյալների բազայի տրանզակցիաներ և UI-ի պարզություն"*. Two graded themes:

1. **Transactions** — the purchase flow must write `purchased_policy` + `payment` + `notification`
   atomically, and roll back on failure. Task 8 is the single most important task in this plan.
2. **UI simplicity** — you already have this from the wireframes; just don't regress it.

---

## Before Task 1

Copy your reference material into the cloned repo so Claude Code can see it:

```bash
mkdir -p docs/wireframes docs/db
cp /path/to/your/wireframes/*.html docs/wireframes/
cp insurance_db.sql seed_data.sql docs/db/
git add . && git commit -m "docs: add wireframes and schema as build reference"
```

Then create a `CLAUDE.md` at the repo root — Claude Code reads it automatically every session:

```markdown
# InsureNow

University course project (Ticket #48): online insurance system.
Graded on **database transactions** and **UI simplicity**.

## Stack
Node.js + Express + EJS + MySQL (mysql2/promise) + vanilla frontend JS.
No React, no TypeScript, no ORM — raw SQL via mysql2 so the queries are visible and gradeable.

## Rules
- `user` is a MySQL reserved word. ALWAYS backtick it: SELECT * FROM `user`
- Any multi-table write (purchase, claim submission) MUST use an explicit transaction.
- Never trust `role` from client input. It is set server-side only.
- Never trust a price from client input. Recalculate server-side before any insert.
- Passwords are bcrypt-hashed, never stored or logged in plain text.
- All SQL is parameterized. Never concatenate user input into a query string.
- Escape output with <%= %>. Do not use <%- %> on anything user-supplied.
- Every form carries a CSRF token. Every state-changing route is POST, never GET.
- Ownership is enforced in the query (WHERE user_id = ?), not by filtering after the fetch.
- Uploads go to storage/, never public/. They are served only via an authorised route.
- Reference UI lives in docs/wireframes/ — match that markup and CSS, don't invent new styles.
- Schema lives in docs/db/insurance_db.sql — don't change it without saying so explicitly.
- UI text is never hardcoded in views. Use t('key') from locales/{am,en,ru}.json (Task 4.5).
- policy/policy_type/insurance_company content is per-locale (title_am/en/ru, etc). Always
  read through the localize() helper (Task 4.6) — never the bare title/name column, it
  doesn't exist.
- notification has no message column. Use template_key + params (JSON), rendered via
  t() at read time in the viewer's current locale — never a pre-built sentence.
- status/status_type stay single-column; translated via locales/*.json keyed by
  status.name, not by adding DB columns.
- claim.description is free-text, single column, never translated — it's the customer's
  own words, not authored content.
```

> **Note:** this block is the reference copy shown here in the plan. If Task 1 is already
> done, your real repo's `CLAUDE.md` was created before these rules existed — copy the six
> new bullet points above into it by hand so Claude Code actually loads them every session.

---

## Task 1 — Project scaffold

```
Set up the Express project skeleton.

- npm init, install: express, ejs, mysql2, express-session, bcrypt, multer,
  express-validator, dotenv, helmet, csurf, cookie-parser, express-rate-limit.
  Dev: nodemon.
- Create this structure:
    server.js
    config/db.js
    routes/
    controllers/
    middleware/
    views/ (with views/partials/)
    public/css/  public/js/
    storage/uploads/        <-- NOT inside public/, see note below
- server.js: express app, EJS view engine, static /public, helmet, cookie-parser,
  session middleware, urlencoded+json parsers, CSRF protection, a 404 handler and a
  500 error handler, listen on PORT from .env.
- Session cookie config: httpOnly true, sameSite 'lax', secure driven by NODE_ENV
  so it's on in production and off for local http.
- CSRF: apply the csurf middleware globally and expose the token to all views via
  res.locals.csrfToken. Add a hidden _csrf input to every form partial from the start —
  retrofitting this across 14 pages later is miserable.
- config/db.js: mysql2/promise connection pool reading from .env, exported as a pool.
- .env.example with DB_HOST, DB_USER, DB_PASSWORD, DB_NAME, SESSION_SECRET, PORT, NODE_ENV.
- .gitignore: node_modules, .env, storage/uploads/*
- package.json scripts: "dev" (nodemon) and "start".
- Add a GET / route rendering a placeholder view so I can verify the server boots.

Why storage/ and not public/uploads/: claim documents are medical reports, police reports
and receipts. Anything under public/ is served to anyone who guesses the URL, with no login
check. Uploads must live outside the webroot and be streamed through an authorised route.

Don't build any features yet. Show me how to run it.
```

---

## Task 2 — Database wiring

```
Wire up the database and prove the connection works.

- Read docs/db/insurance_db.sql and docs/db/seed_data.sql.
- Add npm scripts "db:setup" and "db:seed" that run those files against MySQL.
- Add a small startup check in config/db.js that pings the pool and logs a clear
  error if the DB is unreachable.
- Create a temporary GET /debug/db route that runs
  SELECT COUNT(*) FROM policy and returns the number, so I can confirm the seed data loaded.

Remember: `user` is a reserved word, backtick it everywhere.
```

---

## Task 3 — Convert wireframes to EJS

```
Convert the static wireframes in docs/wireframes/ into EJS views.

- Extract the repeated markup into views/partials/: head.ejs, nav.ejs (public top nav),
  sidebar.ejs (logged-in dashboard sidebar), footer.ejs.
- Create views/layout.ejs and make each page use it.
- Convert all 14 pages into views/*.ejs. Keep the existing HTML and class names EXACTLY
  as they are — this is a move, not a redesign.
- Move all CSS into public/css/, split as base.css (the :root variables and reset, shared)
  plus one file per page. Update the <link> paths.
- Add real routes in routes/pages.js so every page is reachable, rendering with hardcoded
  placeholder data for now.
- sidebar.ejs should highlight the active item based on a variable passed from the route.

Do not connect to the database in this task. Static data only.
```

---

## Task 4 — Auth and roles

```
Implement authentication.

- POST /register: validate input, check email uniqueness, bcrypt-hash the password,
  insert into `user` with role forced to 'customer' server-side.
- POST /login: look up by email, bcrypt.compare, create the session, redirect to /dashboard.
- POST /logout: destroy the session.
- middleware/auth.js: export requireAuth (redirects to /login) and
  requireAdmin (403 unless req.session.user.role === 'admin').
- Make the logged-in user available to all views via res.locals.
- Wire the existing login.ejs and register.ejs forms to these routes, and render
  validation errors inline using the styling already in those wireframes.
- Add a bcrypt-hashed admin account to the seed file so I can log in as admin.
- Apply express-rate-limit to POST /login and POST /register (e.g. 100 attempts per
  15 minutes per IP). Eight seeded emails with unlimited password guesses is an
  open invitation.
- Regenerate the session ID on successful login (req.session.regenerate) to prevent
  session fixation.
- Login failures must return one generic "invalid email or password" message. Saying
  "no such user" vs "wrong password" tells an attacker which emails are registered.

The seed data has placeholder password hashes — replace them with real bcrypt hashes
of a known dev password and tell me what that password is.
```

---

## Task 4.5 — Multi-language infrastructure (am / en / ru)

```
Add server-side UI translation for Armenian (am, default), English (en), and Russian (ru).
Scope: static UI text only — nav, buttons, headings, form labels, empty states, flash and
validation messages. Do NOT touch data read from the database — that's Task 4.6.
No route in the app is ever prefixed by locale (no /en/..., /ru/...). The language never
appears in any URL, including the switcher itself.

- Create locales/am.json, locales/en.json, locales/ru.json. Each is a nested JSON object,
  e.g. { "nav": { "policies": "..." }, "auth": { "loginTitle": "..." } }. Extract every
  hardcoded UI string currently in views/partials/ and views/*.ejs into am.json FIRST,
  preserving exact current wording, then translate that same key set into en.json and
  ru.json. Every key must exist in all three files — no partial coverage.

- Also add a status.* namespace with one key per row currently in the status table
  (active, expired, cancelled, pending, completed, failed, refunded, submitted, reviewing,
  approved, rejected), translated in all three files. status/status_type stay single-column
  in the DB (see Task 4.6) — these badges are translated through this JSON, not a DB column.
  Wherever a status is displayed, render t('status.' + status.name), never the raw DB value.

- middleware/i18n.js: on every request, resolve the active locale in this order:
    1. the `locale` cookie, if set and one of 'am' | 'en' | 'ru'
    2. best match from the Accept-Language header against ['am','en','ru']
    3. fallback to 'am'

  IMPORTANT — 'am' here is a project-specific code, not the real ISO 639-1 code for
  Armenian (that's 'hy'; 'am' is actually the ISO code for Amharic). This only matters
  in ONE place: a real browser/OS set to Armenian sends 'hy' or 'hy-AM' in the
  Accept-Language header, never 'am'. So step 2 must map incoming 'hy'/'hy-*' tags to
  the app's internal 'am' code explicitly — e.g. a small lookup
  { hy: 'am', en: 'en', ru: 'ru' } — rather than comparing the raw header value against
  ['am','en','ru'] directly. If you skip this mapping, Accept-Language detection will
  silently never match a real Armenian user and everyone lands on the 'am' fallback by
  accident rather than by correct detection. Everywhere else (cookie value, JSON
  filenames, DB column suffixes) just uses 'am' directly, no mapping needed.
  Load the three JSON files once at startup (not per-request) and cache them in memory.
  Attach res.locals.locale = resolved code, and res.locals.t = a function with signature
  t(key, params?) that looks up a dot-notation key in the active locale's JSON (e.g.
  t('nav.policies')), falls back to the same key in am.json if missing in the target
  locale, returns the raw key string (never throws) if missing everywhere, and — when a
  params object is passed — replaces {{token}} placeholders in the string with matching
  values from params (needed by Task 4.6 for notifications).

- POST /lang: reads `code` and `returnTo` from req.body (form-encoded, protected by the
  existing CSRF middleware like every other POST route). Validate code is one of
  am/en/ru (400 otherwise). Set a `locale` cookie (httpOnly, 1 year maxAge). Redirect to
  returnTo only if it starts with '/' and does NOT start with '//' (same-site relative path
  only), otherwise redirect to '/'. This is the only route involved in language switching —
  it never appears in the URL bar after redirect, and nothing else in the app changes path.

- Update views/partials/nav.ejs: replace the existing static "Language" control with:
    <form method="POST" action="/lang">
      <input type="hidden" name="_csrf" value="<%= csrfToken %>">
      <input type="hidden" name="returnTo" value="<%= originalUrl %>">
      <select name="code" onchange="this.form.submit()">
        <option value="am" <%= locale === 'am' ? 'selected' : '' %>>Հայ</option>
        <option value="en" <%= locale === 'en' ? 'selected' : '' %>>EN</option>
        <option value="ru" <%= locale === 'ru' ? 'selected' : '' %>>RU</option>
      </select>
    </form>
  Make sure `originalUrl` (req.originalUrl) is available in res.locals on every request so
  this partial can always fill in the correct returnTo without each route passing it manually.

- Update views/layout.ejs: set <html lang="<%= locale %>"> from res.locals.locale.

- Sweep every partial and all 14 views: replace every hardcoded UI string with
  <%= t('the.key') %>. Leave any output of database fields untouched — that's Task 4.6.

- Route through t() as well: express-validator error messages, and any server-generated
  flash/success messages (e.g. "Registration successful", "Password updated").

If this session runs long, stop after the middleware + locale files + nav.ejs are working
and committed, and do the remaining 13 views as a follow-up session — don't let one session
sprawl across the whole view tree.
```

---

## Task 4.6 — Translated content (companies, policies, policy types) and notification rework

```
Builds on Task 4.5's t() helper. Adds real per-locale content for insurance_company,
policy, and policy_type, and reworks how notification text is produced so it always
renders in the CURRENT viewer's locale — not the locale that happened to be active when
the row was written.

Scope: catalog/business content (companies, policies, policy types) and system-generated
notifications. Does NOT include claim.description — that stays one free-text column. It's
the customer's own words about their own incident, not authored content to translate.
Leave the claim table exactly as it is.

Schema — already applied in docs/db/insurance_db.sql and docs/db/seed_data.sql (read them,
don't regenerate):
- insurance_company.name -> name_am (NOT NULL, source of truth), name_en, name_ru (nullable)
- policy_type.name/description -> name_am/en/ru, description_am/en/ru (am columns NOT NULL)
- policy.title/details -> title_am/en/ru, details_am/en/ru (am columns NOT NULL)
- notification.message -> template_key VARCHAR(100) NOT NULL, params JSON
- status and status_type are UNCHANGED — translated via locales/*.json (Task 4.5), not DB
  columns. Do not touch those two tables in this task.

Application layer:
- Write one small helper, e.g. localize(row, field) -> row[field + '_' + locale] ||
  row[field + '_am'], and use it EVERYWHERE a policy/policy_type/insurance_company field
  is displayed. Never read title/details/name directly — those bare column names no
  longer exist.
- notification rendering (used by GET /notifications and the dashboard notification list
  once Task 10 exists): for each row, if params contains a purchasedPolicyId, join
  purchased_policy -> policy to get that policy's LOCALIZED title via localize(), merge
  it into the params object as policyTitle, then call t('notification.' + row.template_key,
  mergedParams) to produce the sentence. Never write a fully-rendered sentence into
  notification again — that reintroduces the exact bug this redesign avoids.
- Add a notification.* namespace to locales/am.json, locales/en.json, locales/ru.json with
  these template keys (the seed data already uses these exact keys and params, so you can
  verify your output against it directly):
    claim.approved             — {{policyTitle}}, {{days}}
    claim.approved_amount      — {{policyTitle}}, {{amount}}
    claim.reviewing            — {{policyTitle}}, {{days}}
    claim.rejected             — {{policyTitle}}
    claim.submitted            — {{policyTitle}}
    purchase.confirmed         — {{policyTitle}}
    payment.annual_received    — {{policyTitle}}
    welcome.policy_active      — {{policyTitle}}
    policy.active_wish         — {{policyTitle}}
    policy.expiring_soon       — {{policyTitle}}, {{days}}
    policy.cancelled_refunded  — {{policyTitle}}
    admin.claim_status_changed — {{policyTitle}}, {{status}}
  Write natural Armenian, English, and Russian wording for every key — am.json is not
  optional just because it's the seed source; every locale needs every key.

Verify against the seed data: query the 10 seeded notification rows through your new
render path in all three locales and confirm each one produces a sensible sentence with
the correct policy title substituted in.
```

---

## Task 5 — Policies, companies, browse

Split into three sessions. Stop after 5.3 and review all three pages in the browser
before starting Task 6 — that review is the point of the split.

All three share these rules:

- Every policy title/details, policy_type name, and company name shown to the user goes
  through the localize() helper from Task 4.6 (e.g. localize(policy, 'title')). The bare
  title/details/name columns no longer exist — reading them will simply fail.
- Parameterized queries only. No string concatenation into SQL.
- Match the markup in docs/wireframes/ — this is wiring data into an existing design,
  not a redesign.

### Decisions taken

All resolved during the Task 5.1 session. Recorded here so 5.2 and 5.3 reuse the same
rules rather than deriving new ones.

**D1 — company logos and policy-type icons → option (b), code-side, with a fallback.**
policy_type icons come from a static map in `utils/icons.js` keyed by policy_type_id.
That table is a fixed five-row vocabulary that never grows at runtime and is not in the
admin CRUD, so an icon column would only ever store constants. insurance_company IS
admin-editable (Task 11), so companies get no map: the tile renders `logo_url` when set
and falls back to an initial tile, meaning a company added later still renders.
No schema change.

**D2 — the "Top Pick" badge is dropped entirely.**
Supersedes a derived-badge implementation that briefly shipped in 5.1 (highest-rated
company per policy_type). Nothing in the schema ranks one policy above another, so any
badge is editorial — either invented by the app or hand-maintained in a column. Neither
is worth defending for a decoration. `utils/topPick.js` was deleted; the badge is gone
from the shared card partial and from the still-placeholder home and browse views, so
there is no rule for 5.2 and 5.3 to reuse and nothing to keep in sync.

`.top-pick` remains in `public/css/base.css`: base.css mirrors the wireframe stylesheet
and the wireframes still show the badge. Task 12 can drop it as dead CSS.

**D3 — "Since 1998" is dropped from the UI.**
No founded_year column. The card meta line becomes the active-policy count alone.
Note the original wording overstated the reach: only the company-list card ever showed
it. company-detail's "At a glance" box shows Active policies / Rating / Coverage types.

**D6 — the "Claim Response — 24 Hours" card stat is dropped.** (Found in 5.1, not in the
original list.) `policy` has no claim-response column, so the number was invented by the
wireframe. `.pc-stats` becomes a 2-column grid holding Max Coverage and Duration. The
same change is still owed to `home.css` and `policy-browse.css` in 5.2 / 5.3.

**D7 — card prices render as "from 45,000 AMD", not "45,000 AMD/mo."** (Also found in
5.1.) Task 6 fixed base_price as the ANNUAL list premium, and for travel as the price of
the minimum trip length — so a monthly label is wrong on both counts. "from" also sets
the right expectation before the Task 6 calculator, where duration and risk inputs move
the real number. Rendered via `t('policy.priceFrom')`.

**D8 — "Top Policies" on the home page is the cheapest active policy of each
policy_type, five cards.** (Found in 5.2.) One card per category, so the section lines
up with the five type tiles directly above it, and the rule states plainly as "the
cheapest way into each category". This deviates from the plan's "4 policies": four
would silently drop a category from a page that advertises five tiles. The fifth card
centres on the last row via the flex rule 5.1 settled on.

Implemented with `ROW_NUMBER() OVER (PARTITION BY policy_type_id ORDER BY base_price
ASC, c.rating DESC, p.id ASC)` rather than `base_price = (SELECT MIN(...))` — two
policies of one type priced identically would both match the subquery and render a
sixth card. **This is not D2 returning.** D2 removed a badge that asserted one policy
was better than another, which nothing in the schema supports. D8 is a stated ordering
used to CHOOSE which five cards appear; it makes no claim about any of them.

**D9 — the three hero stats stay static marketing copy.** 50+ / 200+ / 98% are not
queried, and the view says so at the point of use. Against the seed a real `COUNT(*)`
reads "5 Insurance Companies", which undercuts the headline worse than the copy
overstates it, and "98% Customer Satisfaction" has no column behind it in any case.
They live in `locales/*.json` like any other UI string. Anyone wiring them to SQL
later has to change the wording too.

**D10 — shared card markup and CSS were extracted, not re-fixed per page.** (Found in
5.2.) `.policy-card`/`.pc-*` existed in `home.css` and `company-detail.css`,
`.company-card`/`.cc-*` in `home.css` and `company-list.css`, and the copies had
already drifted — home was still rendering the three-stat card and `AMD/mo.` price
that D6 and D7 removed. Both cards are now partials under `views/partials/` and their
rules live in `public/css/base.css`; `.co-policy-grid` was renamed `.policy-grid` so
one grid rule serves every page. Deleting home's copy is what applied D6 and D7 there.

`public/css/pages/policy-browse.css` still holds its own copy and is untouched:
`base.css` loads before the page stylesheet, so browse renders exactly as before.
Task 5.3 deletes that copy. (Done — see D15.)

**D11 — the price filter's bounds are the real seeded `base_price` range, 8,000 /
120,000 AMD**, hardcoded as constants in `controllers/policyController.js`. Not a live
`MIN/MAX(base_price)` query: one avoided query against a static seed. The wireframe's
placeholder 15,000–150,000 sat above every real policy, so the slider's top end was
unreachable. Revisit once Task 11's admin CRUD can add policies outside this range.

**D12 — page size is 6.** 12 seeded rows / 6 = an even 2-page result, so
COUNT/CEIL/OFFSET are demonstrably exercised rather than everything fitting on page 1.
6 also divides evenly into the 2-per-row grid (D15) at every width the page renders, so
no page ends on a ragged row.

**D13 — bucket filters put a shared boundary value in the LOWER bucket.** The task spec
fixes this for duration (`short-term <= 90`, `multi-year > 365`); coverage follows the
same convention rather than inventing a second one: `<= 1M` / `> 1M and <= 10M` /
`> 10M`. Consequence worth knowing: Ճամփորդ Եվրոպա, at exactly 10,000,000, is in
"1M–10M", not "10M+". Two lines in `COVERAGE_BUCKETS` if the other reading is wanted.

**D14 — the price filter has BOTH bounds, as two typeable number inputs plus a
dual-handle slider.** This supersedes an earlier single-thumb, max-only control that
matched the wireframe literally. The number inputs are what actually submit
(`minPrice`/`maxPrice`); the slider's two range inputs carry no `name` and never reach
the server — they're a dragging aid kept in sync by `public/js/pages/policy-browse.js`.
This is the only real client-side JS on the page; nothing here filters or submits on
its own, "Filter" (or Enter) still does.

**D15 — browse forces a 2-per-row card grid above 1020px**, overriding base.css's
3-per-row default for this page only. The 270px filter sidebar leaves the results
column ~300px narrower than the full-width grids home/company-detail render into, and
at that width base.css's 3-way `flex-basis` is smaller than the card's content can
shrink to — so `min-width:auto` pushed the cards wider than their basis, only 2 fit per
row anyway, and the space sized for a never-fitting 3rd card sat there as dead gap.
Below 1020px the sidebar stacks above the results and base.css's own 2-column tier is
already correctly sized, so the override stops there. The card ITSELF is never
re-styled here — D10 still holds, only the column count differs.

**D16 — filters split into "apply immediately" and "batched behind Filter".** Type
chips, the rating buttons, per-group Clear and the pager are links: they navigate at
once, keep the URL shareable, and keep the back button working. Company checkboxes
(removed, see D17), coverage, duration and the price inputs are form controls that wait
for "Filter". The rating controls were briefly `<button type="submit" name="minRating">`
and that was a bug, not a style choice: a submit button contributes its value ONLY when
it is the submitter, so submitting the form any other way silently dropped an active
rating.

**D17 — there is no company filter.** The Task 5.3 prompt below still lists
`company -> company_id`; it was built, reviewed and then removed. Companies are still
shown on every card and are still matched by the search box, so the dedicated checkbox
list was a third way to reach the same thing, in the page's most crowded column. An old
`?company=` URL is now ignored rather than erroring.

**D18 — the wireframe's "…" pager truncation is dropped.** `totalPages` is 1–2 against
the real seed, so a sliding-window algorithm has no case to exercise and real off-by-one
risk. Every page number renders; the pager hides itself entirely at a single page.
`.pg.dots` stays in the CSS as dead rules for Task 12's sweep, same as `.top-pick`.

---

## Task 5.1 — Companies

```
Make the companies pages read from the database.

- GET /companies: all insurance companies, each with a count of its active policies.
  That count is COUNT of that company's own policy rows WHERE policy.is_active = TRUE —
  a catalog stat. It is NOT a count of purchased_policy rows. Don't conflate the two.
- GET /companies/:id: company detail page matching docs/wireframes/company-detail.html —
  logo tile, name, rating, contact info (site_url, email, phone), that company's policy
  list, and the "At a glance" sidebar.
- Wire the existing search box (name match) and type chips (filter by policy types the
  company offers) to real query params. Don't redesign the UI.
- Company names via localize(company, 'name'). Policy titles in the detail page's list
  via localize(policy, 'title').

D1 and D3 are settled above — icons come from utils/icons.js with an initial-tile
fallback, "Since ..." is gone from the card, and there is no Top Pick badge to render.
```

### Deviations from the wireframe, agreed during the build

- **The "At a glance" sidebar was dropped.** All three of its rows (active policies,
  rating, coverage types) restated the hero card immediately above it. The policy grid
  takes the full width instead, three across.
- **The policy card carries two stats, not three** — see D6. Its footer stacks the price
  above two equal-width buttons rather than putting them on one row, which wrapped
  raggedly on a narrow card.
- **The policy list heading is just "Policies"**, not "Policies from <company>" — the
  company name is in the `<h1>` directly above it.
- Cards do show the company logo and `company · rating` line, even though every card on
  the page belongs to the same company, so they read identically to home and browse.

---

## Task 5.2 — Home page

```
Replace the hardcoded content on the home page with real data.

- "Top Insurance Companies": top 3 companies by rating.
- "Top Policies": 4 policies. Tell me the selection rule you used (highest base_price?
  newest? one per policy_type?) — pick deliberately and say so, don't choose silently.
- Hero stats ("50+ Insurance Companies", "200+ Active Policies", "98% Customer
  Satisfaction"): tell me whether you made these real COUNT(*) queries or left them as
  static marketing copy. Either is defensible; being unclear about which is not. Note
  that with 5 seeded companies, a real count reading "5+" undercuts the copy — that
  tension is worth raising rather than quietly resolving.
- Company cards and policy "View →" links must carry the real record id, not point at a
  single static page.
- All names/titles via localize().

D2 removed the Top Pick badge — the policy cards here carry no badge.
```

### Deviations from the wireframe, agreed during the build

- **Five policy cards, not four** — see D8. **Amended during Task 6 to SIX:** the five
  category winners plus the cheapest runner-up across all types, so the 3-across grid
  fills two even rows instead of leaving a ragged row of two. The query takes all five
  rn = 1 rows before any runner-up, so every category is still represented — a plain
  "six cheapest" could silently drop one as prices change.
- **The hero `<h1>`'s hard `<br/>` was dropped.** "Find the right / coverage, fast."
  breaks in a place that only makes sense in English; `.hero h1` has a max-width, so
  the line wraps on its own in all three locales.
- **The five type tiles are DB-driven** and link to `/policies?type=<id>`. That param
  is inert until 5.3 wires the browse filters — it is ignored today and correct the
  moment 5.3 lands.
- The section heading is still the wireframe's **"Top Policies"** while the rule under
  it is *cheapest per category*. Worth a look during the review gate: "Top" implies a
  ranking the section no longer makes.

---

## Task 5.3 — Policy browse

```
Make the browse page read from the database.

- GET /policies: policy joined to insurance_company and policy_type.
- Filters, all wired to the existing left rail exactly as designed:
    type          -> policy_type_id
    company       -> company_id
    price range   -> base_price
    coverage      -> max_coverage_amount buckets: up to 1M / 1M–10M / 10M+
    min rating    -> insurance_company.rating
    duration      -> there is no duration column. Derive the buckets from
                     min_duration_days / max_duration_days:
                       short-term  max_duration_days <= 90
                       annual      around 365
                       multi-year  max_duration_days > 365
                     (the seed has 7300 and 3650 for the two life policies, so the
                     multi-year bucket is genuinely exercised)
- Real pagination: LIMIT/OFFSET plus a COUNT(*) for total pages, replacing the static
  "1 2 3 … 8" pager. The static "45 policies found" label must become the real count —
  the seed has 12 policies, so a hardcoded 45 will look obviously wrong.
- Titles/details/type names via localize().
- No "Top Pick" badge on these cards either (D2).
```

### Deviations from the wireframe, agreed during the build

- **The company filter was built, then removed** — see D17. The prompt above still asks
  for it; that line is stale on purpose, kept so the change is traceable.
- **The price control is two number inputs plus a dual-handle slider**, not the
  wireframe's single thumb, and it filters on both bounds — see D14 and D11. The group
  heading is "Price Range", not the wireframe's "Monthly Premium": D7 established
  `base_price` as an annual figure, so the old label was wrong on this page too.
- **Six cards per page, two per row** — see D12 and D15.
- **No "…" pager truncation** — see D18.
- **Rating, type chips, per-group Clear and the pager are links, not buttons** — see
  D16. Rating and Duration gained the per-group "Clear" the wireframe only drew on
  Company/Price/Coverage; with Company gone, all four remaining groups now have one.
- **The filter panel collapses behind a toggle below 1020px.** The wireframe has no
  mobile design for the left rail, and stacking it full-width pushed every result below
  a full screen of filters. The toggle reuses the nav drawer's own pattern (a class
  toggle so the CSS transition can run, `aria-expanded` on the trigger).
- **"Filter"/"Clear" sit in a sticky footer inside the panel** so they stay reachable on
  a long filter list. Note this only takes effect above 1020px: the mobile collapse needs
  `overflow: hidden` on `.filters`, which establishes a scroll container, so the sticky
  bar resolves against the panel rather than the viewport there.
- **Armenian filter wording was shortened** after review (Ֆիլտրեր / Ծածկույթ / Վարկանիշ /
  Ֆիլտրել / Մաքրել), with `en.json` and `ru.json` re-derived to match that brevity rather
  than left at the original longer phrasing.

---

> **Review gate.** Open the browser and walk company list -> company detail -> home ->
> browse. Look for design and logic problems, not just crashes. Fix what you find before
> Task 6 — the whole reason Task 5 is split is to catch issues while the surface is small.

---

## Task 6 — Policy detail page and premium calculator

Split into 6.1 / 6.2 / 6.3 / 6.4, with a review gate before Task 7.

D4 and D5 are **both resolved** — the decisions are recorded below, not left open.

### Decisions taken

**D4 — coverage checklists → option (a), but with two tables, not one.**
A single `policy_coverage_item` with free-text labels per policy cannot be compared across
policies: policy A's "Theft & vandalism" and policy B's "Theft and vandalism" are different
strings and nothing aligns them. Compare needs a shared vocabulary, so the design is a
`coverage_feature` lookup plus a `policy_coverage` junction. See 6.1.

**D5 — coverage is NOT a user choice.**
`policy` rows are products; the coverage level is already priced into `base_price`. There is
no base-vs-max coverage to scale between, so there is no coverage multiplier and
`max_coverage_amount` is display-only. This is a deliberate decision, not an oversight —
say so if asked.

### Other decisions from the same discussion

- `base_price` means the **annual list premium at that product's fixed coverage level**.
  The wireframes implied monthly (28,000 with "Base price (6 mo) 168,000"); the seed implied
  annual. Annual wins: Task 6 already scales against a 365-day baseline, and monthly makes a
  20-year life policy absurd.
- Every policy type gets its own risk inputs, but through **one shared engine** with a
  per-type factor map — not five separate calculators.
- Travel is priced in **bands, not pro-rata**. 14/365 of an annual premium is 307 AMD for a
  two-week trip, which is not a real price.
- The wireframe already fixes the order of operations: the 5% discount applies to the
  subtotal **before** the flat 2,500 fee is added. 168,000 + 2,500 − 8,400 = 162,100.
  Don't reorder it.
- Rounding happens **once, at the very end, to the nearest 10 AMD**. Never round
  intermediate factors.
- **The discount threshold is 180 days, revised down from 182 during the Task 6 review.**
  At 182 the discount was structurally unreachable for an entire policy type: the longest
  travel term anywhere is Ճամփորդ Գլոբալ's `max_duration_days = 180`, so no travel
  policy could ever qualify — by two days. 180 is still "about six months", and it now
  sits just below the 182-day rung the Auto/Health/Property ladders offer, so that rung is
  comfortably inside the discount instead of landing exactly on its boundary.
  Nothing already sold was repriced: no seeded purchase has a term in [180, 182), and all
  11 rows reproduce byte-for-byte after the change. The only price that moved is a
  duration nobody has bought — Global's 180-day rung, 77,500 → 73,750.
  Note this does not mean every travel policy gets a discount: Ճամփորդ Եվրոպա's max is
  90 days, so it still never qualifies. That is a short-term product, not a blind spot —
  the point of the change is that the TYPE can reach the threshold at all.
- Risk-input defaults show the **cheapest** configuration, with an explicit line under the
  price saying the figure rises as real details are entered. Duration defaults to the
  typical term, not the shortest — defaulting auto to 30 days would show ~6,200 against a
  45,000 list price.

---

## Task 6.1 — Coverage schema and seed

```
Add the coverage vocabulary that the detail page and the compare table both read from.

Two tables, not one. A single per-policy item table with free-text labels cannot be
aligned across policies in the compare view, which is the whole point of having it.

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

The composite primary key makes "one statement per policy per feature" a database
guarantee rather than something application code has to remember.

Three display states, and they are not the same thing:
  is_covered = TRUE   -> covered, show value_* as the sub-label
  is_covered = FALSE  -> explicitly excluded
  no row at all       -> not stated; renders as "—" in compare

Seed coverage_feature for all five policy types (roughly 6 features each, translated
am/en/ru), and policy_coverage rows for the 12 seeded policies. Reference wording is in
docs/wireframes/policy-detail-*.html.

Also in this task, add the follow-on schema changes agreed alongside the calculator:

  - policy.base_price: add a COMMENT stating it is the ANNUAL list premium at this
    product's fixed coverage level, and that coverage is not a user-selectable input.
  - policy.max_duration_days for the 20-year life policy (id 7): 7300 -> 7305.
    20 years is 7305 days; five leap days were dropped. The seeded 20-year purchase of
    Կյանքի Վահան currently spans 7305 days and is therefore OUT OF RANGE against its own
    policy — this is a real bug in the current seed.
  - purchased_policy.rating_inputs JSON NULL, with a COMMENT: the risk inputs the premium
    was derived from, e.g. {"vehicleAgeBand":"11+"}. Without it nothing records WHY a
    price was what it was, and Task 8's "recalculated server-side" claim is much weaker.
  - purchased_policy.calculated_price: add a COMMENT that it is always server-computed and
    never accepted from the client.

Note for docs/TRANSACTIONS.md: MySQL CHECK cannot contain a subquery, so the database
CANNOT enforce that a purchase's duration falls inside its policy's min/max. That is
exactly how the row-7 bug above slipped in. The validation lives in application code
(Tasks 6.2 and 8) — record it as a known limitation rather than leaving it implied.

Update docs/db/insurance_schema.dbml to match everything above.
```

---

## Task 6.2 — The pricing engine

```
Write the calculation once, in shared/pricing.js, exporting calculatePremium(policy, inputs).
Node requires it; the browser is served the same file. One implementation, no drift.

FORMULA — in this exact order:

  subtotal = base_price × durationFactor(days, type) × Π(risk factors)
  discount = subtotal × 0.05        only when days >= 180   (REVISED, was 182 — see below)
  total    = round10(subtotal + 2500 − discount)

The 5% discount is taken on the subtotal BEFORE the flat 2,500 fee is added. This is not
arbitrary — it is what the existing wireframes already show
(168,000 + 2,500 − 8,400 = 162,100). Do not reorder it.

round10 = Math.round(x / 10) * 10, applied ONCE at the very end. Never round intermediate
factors, or the server total and the browser preview will disagree by a dram and look
like a bug in a demo.

DURATION FACTOR

  Auto, Health, Property, Life:  days / 365   (pro-rata)
  Travel:                        banded, NOT pro-rata

  Travel bands (multiplier on base_price):
      <= 7 days   1.0
      8–14        1.4
      15–30       2.0
      31–60       3.0
      61–90       4.0
      91–180      5.0

  Travel is banded because pro-rata gives 8,000 × 14/365 = 307 AMD for a two-week trip.
  base_price is therefore the price of the MINIMUM trip length, not an annual figure.
  Ճամփորդ Գլոբալ allows 180 days, which is why the ladder extends past 90.

  Life needs no special case: days/365 on a 20-year term is simply ×20.

RISK FACTORS — a map keyed by policy_type_id. The rule that governs all of them: a risk
input must NOT re-price something already baked into base_price. Coverage is baked in.
Family size is baked into Առողջ Ընտանիք ("for 4 people"). Region is baked into
Europe-vs-Global travel. Using any of those as an input is double-counting.

  Auto      vehicle age      0–3y 1.20 · 4–10y 1.10 · 11y+ 1.00
  Health    age band         18–30 0.90 · 31–45 1.00 · 46–60 1.40 · 60+ 1.90
            chronic          no 1.00 · yes 1.35
  Life      age band         18–30 0.70 · 31–45 1.00 · 46–60 1.80 · 60+ 3.00
            smoker           no 1.00 · yes 1.50
  Property  building age     <10y 0.90 · 10–30y 1.00 · >30y 1.20
            security system  yes 0.90 · no 1.00
  Travel    traveller age    <65 1.00 · 65+ 1.60

  Auto and Travel have ONE input each; the others have two. The engine must handle a
  variable number of factors — don't hardcode "f1 × f2".

  Newer vehicles cost MORE because these are comprehensive products with higher
  replacement value. For a liability-only product the opposite would hold. Be ready to
  justify the direction.

  Factors are hardcoded in this module. No rating_factor table — that is the textbook
  answer but it is scope the ticket does not grade.

VALIDATION
- Reject a duration outside the policy's min_duration_days / max_duration_days
  server-side. Do not silently clamp it in the UI.
- Reject an unknown option value for any risk input rather than defaulting it to 1.00.

WORKED EXAMPLES — the engine must reproduce these exactly:
  Auto Standard,    365d, 4–10y                        49,530
  Family Health,    365d, 31–45, no chronic            83,250
  Life Shield,     7305d, 31–45, non-smoker         1,428,480
  Home Premium,     365d, >30y, alarm                 99,970
  Traveler Europe,   14d, under 65                     13,700
Write these as assertions. If a refactor breaks one, you want to know immediately.
```

---

## Task 6.3 — Detail page and the calculator UI

```
GET /policies/:id — full detail page. Reference implementations, one per policy type,
are in docs/wireframes/policy-detail-{auto,health,life,property,travel}.html.

- Company info, headline stats, coverage lists from Task 6.1, pricing sidebar.
- Title, details, policy_type name, company name, coverage labels and coverage values all
  via localize(). Never the bare columns.
- "What's Covered" = policy_coverage rows WHERE is_covered = TRUE, showing value_* as the
  sub-label. "Not Covered" = is_covered = FALSE. Ordered by coverage_feature.sort_order.

CALCULATOR UI
- Render only the risk inputs belonging to this policy's type. The old wireframe showed
  Vehicle Type / Vehicle Year on every policy, which asks a life-insurance buyer for their
  vehicle year. The inputs are type-specific; the engine is not.
- Live recalculation on every change, through the same shared module as the server.

- A "Calculation details" panel, collapsible (<details>, open by default), showing every
  step with the running value after each one:
      1  annual list price
      2  × duration factor      (show the arithmetic: "365 ÷ 365", or for travel
                                 "14 days falls in the ×1.4 band")
      3+ × each risk factor      (show the chosen option as a sub-label)
         = subtotal
      +  processing fee 2,500
      −  long-term discount 5%   (or state plainly that a term under 180 days is not
                                  eligible — an unexplained zero reads as a bug)
      →  rounding                (show "56,578.75 → 56,580", so the final number never
                                  appears from nowhere)
      =  total
  Two labels earn their place: the discount row must say "5% of subtotal, applied before
  the fee", or a user checking 5% of subtotal+fee gets a different number; and rounding
  must be its own visible step.

  NOTE, found during the 6.2 build: the rounding row needs its OWN 2-decimal formatter.
  utils/format.js's formatAmd uses maximumFractionDigits: 0, so whenever the pre-rounding
  value is already a multiple of 10 both sides render identically — Home Premium reads
  "99,970 -> 99,970" and Family Health "83,250 -> 83,250", making the step look like a
  no-op, which is the "appears from nowhere" problem inverted. It also hides the decimals
  that make the row legible at all: "56,578.75 -> 56,580" renders as "56,579 -> 56,580".
  The number is already available — calculatePremium (shared/pricing.js) returns a steps
  array whose rounding entry carries before and after — but format it, never print before
  raw: it carries float noise (Auto Standard's is 49525.00000000001).

- Defaults: cheapest risk options, plus a line under the price reading "Starts from the
  lowest-risk options — your price rises as you enter your actual details." The spread is
  wide enough to need it — life opens at 1,000,680 and reaches 6,419,390.
  Duration defaults to the TYPICAL term, not the shortest. Defaulting auto to 30 days
  would show ~6,200 against a 45,000 list price, which is the same misleading-headline
  problem in a different form.

- Duration options offered per type. Every option must fall inside that policy's
  min_duration_days / max_duration_days — the select must not offer a term the server
  will then reject:
      Auto      30 / 90 / 182 / 365 days          (policy range 30–365)
      Health    90 / 182 / 365                    (90–365)
      Property  90 / 182 / 365                    (90–365)
      Life      365 / 1825 / 3650 / 7305          (365–7305, after the 6.1 fix)
      Travel    7 / 14 / 30 / 60 / 90 / 180             (7–90, or 7–180 for Global)
                REVISED — the spec here originally read 7/10/15/30/45/60/75/90; see
                the amendments below.
  Ճամփորդ Եվրոպա keeps min_duration_days = 7. A shorter ladder starting at 2 days was
  considered and rejected — it would have required changing the policy minimum. Don't
  "fix" the seed to allow 2-day trips.

- Responsive: below 720px the step rows reflow to two lines, operator under the label,
  value spanning both. Otherwise long labels squeeze the number column into wrapping
  mid-figure.
```

### Amendments after the 6.3 review — the spec above is superseded on these five points

Recorded here because the text above still says otherwise, and a later session reading
only the spec would "fix" these back. All five were decided during the review.

1. **The "Calculation details" panel is CLOSED by default**, not open. The total is
   server-rendered OUTSIDE `<details>`, inside a shared `.calc-panel` wrapper, so
   collapsing the breakdown never hides the headline figure.
2. **The cheapest-defaults disclaimer is gone.** The line the spec requires — "Starts
   from the lowest-risk options…" — was removed, along with "Your price" and the
   "Coverage is fixed at …" note. **This leaves open question 2 below only half
   answered:** the stat was relabelled, but nothing on the page now explains why health
   opens at 75,180 against an 85,000 base price. If that question resurfaces, restoring
   a one-line version of this is the fix.
3. **"Annual list price" is now "Base price" plus its real term** — "(365 days)" for the
   pro-rata types, "(up to 7 days)" for Travel. The old label was factually wrong for
   Travel, where `base_price` is the shortest band, not a year. The term comes from a new
   exported `basePriceTerm(policyTypeId)` in `shared/pricing.js` — use that rather than
   restating 365/7 anywhere, so the label cannot drift from the factor the engine applies.
4. **The footer is hidden on this page**, via a new optional `hideFooter` local in
   `views/layout.ejs`. It is an opt-out: a page that does not pass it keeps its footer.
5. **Below 1020px the sidebar is ordinary flow**, not a viewport-pinned bar. A pinned
   version was built first and rejected on sight — it sat outside the page's rhythm and
   had to reserve padding under itself. The price stays reachable in the calculator card
   directly above it.

---

## Task 6.4 — Reprice the seed

```
Every one of the 11 seeded purchased_policy rows currently has calculated_price equal to
base_price, with no pricing logic applied at all. Recompute them through the Task 6.2
engine and populate rating_inputs so each number is reproducible.

  #   policy            days   rating_inputs                                    price
  1   Ավտո Ստանդարտ      365   {"vehicleAgeBand":"4-10"}                       49,530
  2   Առողջ Ընտանիք      365   {"ageBand":"31-45","chronic":false}             83,250
  3   Ճամփորդ Եվրոպա      14   {"travellerAge":"under65"}                      13,700
  4   Անհատ Պլյուս       365   {"ageBand":"18-30","chronic":false}             49,530
  5   Տուն Պրեմիում      365   {"buildingAge":"10-30","securitySystem":true}   83,730
  6   Ավտո Պրեմիում      365   {"vehicleAgeBand":"0-3"}                       139,300
  7   Կյանքի Վահան      7305   {"ageBand":"31-45","smoker":false}           1,428,480
  8   Ավտո Բեյսիք        365   {"vehicleAgeBand":"11+"}                        26,250
  9   Բժշկական Բեյսիք    365   {"ageBand":"46-60","chronic":true}              56,370
  10  Ճամփորդ Գլոբալ      92   {"travellerAge":"under65"}                      77,500
  11  Ավտո Ստանդարտ      365   {"vehicleAgeBand":"0-3"}                        53,800

ROUNDING HALF-CASES — rows 4, 5 and 9 land on exact halves before rounding
(49,525.00 / 83,725.00 / 56,365.00, i.e. x/10 ends in .5). Different languages break
that tie differently: JavaScript's Math.round rounds half UP (49,530), Python's round()
uses banker's rounding and gives half-to-EVEN (49,520). The spec is
Math.round(x / 10) * 10, so the JS behaviour is authoritative. If you generate seed
values with a script in any other language, check the half-cases explicitly — this is
the same "server and client disagree by a dram" failure the engine spec warns about,
arriving through the seed instead of the app.

Recompute rather than pasting these blindly — if your engine disagrees with a number here,
one of the two is wrong and you need to find out which before Task 8 depends on it.

The 11 payment.amount values must be updated to match, or payment and purchased_policy
will disagree about what was actually paid.

Row 7 also needs the max_duration_days fix from Task 6.1, or it stays out of range.
```

---

> **Review gate.** Walk all five policy types in the browser. The calculator is the most
> visible piece of logic in the project and Task 8 depends on it being right — check the
> arithmetic by hand on at least two types before moving on.

### Open questions to settle during the 6.3 review

Neither blocks the build, but both are visible to anyone clicking around:

1. **Travel band flat spots.** With the duration ladder at 7/10/15/30/45/60/75/90, several
   rungs price identically: 15 and 30 both cost 18,500; 45 and 60 both 26,500; 75 and 90
   both 34,500. Offering a 45-day option priced the same as 60 days looks broken. Either
   split the bands further or drop the redundant rungs.
2. **"Annual List Price" vs the opening price.** With cheapest-first defaults, health opens
   at 75,180 and property at 75,600, both below the "Annual List Price" stat shown two
   cards above (85,000 and 95,000). A user may reasonably ask why the list price is higher
   than the price. Relabel that stat, or drop it.

**Status after the review gate** (all five types walked; arithmetic checked on all five,
not the two the gate asks for):

- Question 2 is **half closed**. The stat was relabelled (6.3 amendment 3), which fixes
  the accuracy problem. The "why is my price below the list price" question is now
  UNANSWERED on the page, because the line that answered it was removed in amendment 2.
- Question 1 is **CLOSED.** The travel ladder is now one rung per band, set at that
  band's maximum: **7 / 14 / 30 / 60 / 90 / 180**. Every rung prices differently and no
  rung is beaten by another at equal cost, which the old ladder could not say — 15 and 30
  days both billed 18,500, 45 and 60 both 26,500, 75 and 90 both 34,500, so choosing the
  shorter trip bought strictly less cover for the same money.

  Fixed UI-side in `utils/calculatorConfig.js` only. `TRAVEL_BANDS` in
  `shared/pricing.js` is untouched, so no price changed and the seed needed no reprice —
  verified: rows 3 (14d, 13,700) and 10 (92d, 77,500) still reproduce exactly.

  Two gaps closed along with it, both of which made seeded data unreachable from the UI:
  there was no 14-day rung despite row 3 being a 14-day trip, and the ladder stopped at
  90 so Ճամփորդ Գլոբալ could never reach the ≤180 band its own `max_duration_days`
  allows (row 10 is a 92-day purchase). Europe now offers 7/14/30/60/90 and Global
  7/14/30/60/90/180.

---

## Task 7 — Compare tool

Reference implementation: `docs/wireframes/compare-preview.html` (three policies, the
feature rows already driven by the Task 6.1 vocabulary).

```
Build the policy comparison feature.

- "Add to compare" on the browse page collects up to 3 policy ids client-side.
- GET /compare?ids=1,2,3 fetches those policies and renders the compare table.
- Highlight the best value per row (lowest price, highest coverage).
- Handle the empty state and the "more than 3 selected" case gracefully.
- Policy titles, details, company names, coverage labels and coverage values all go
  through localize() (Task 4.6).

FEATURE ROWS — this is why Task 6.1 used a shared vocabulary rather than per-policy
free text. Rows align by coverage_feature.id, so nothing has to match on label strings.
Build the rows with a LEFT JOIN from the feature list to each policy's policy_coverage,
so a policy with no row for a feature still produces a cell.

Three cell states, and they are NOT interchangeable:
    is_covered = TRUE   ✓  covered
    is_covered = FALSE  ✕  explicitly excluded
    no row at all       —  not stated for this policy

WHICH FEATURES APPEAR
Show only features that at least one compared policy actually covers:

    HAVING SUM(pc.is_covered = TRUE) > 0

That single condition drops the universal exclusions (driving under influence,
intentional damage, racing) which would otherwise render ✕ ✕ ✕ — technically correct
and completely uninformative. It keeps rows like 24/7 roadside assistance, where one
policy covers it and the others don't, which is exactly what a comparison is for.
Do NOT hardcode a list of excluded labels; the rule does the work.

There is no "Exclusions" section in the compare table. Exclusions belong on the detail
page, where "Not Covered" is genuinely useful. This was tried in the preview and cut.

ALSO FIX: the old wireframe had a "Duration Range" row in BOTH the Coverage section (as
text, "30 – 365 days") and the Features section (as ✓/✓). The second is meaningless —
every policy has a duration range, so it is always ✓. Drop it.
```

### Open question for the Task 7 review

**Cross-type comparison.** coverage_feature rows are scoped by policy_type_id, so
comparing an Auto policy against a Health policy yields almost entirely "—" cells — the
features simply don't overlap. Options: restrict compare to one policy type at a time
(simplest, and arguably what a user wants anyway); or allow it and show the non-applicable
rows dimmed with an explanation. The wireframe has no design for either. Decide before
building, not after.

---

## Task 8 — Purchase and payment (TRANSACTION — most important task)

```
Implement the purchase flow. This is the graded centerpiece of the project, so be thorough.

POST /purchase must run inside a single explicit MySQL transaction:
  1. Recalculate the price server-side (never trust the client's number).
  2. INSERT into purchased_policy with status 'active'.
  3. INSERT into payment linked to that purchased_policy, status 'completed'.
  4. INSERT a notification: template_key = 'purchase.confirmed', params =
     JSON_OBJECT('purchasedPolicyId', <the id from step 2>). NOT a pre-built sentence —
     see Task 4.6 for why and how this renders at read time.
  5. COMMIT. On ANY error, ROLLBACK and surface a clean error to the user.

Use pool.getConnection() + connection.beginTransaction() / commit() / rollback(),
with the release in a finally block.

Also:
- Validate that start_date/end_date respect the policy's duration limits before inserting.
- Redirect to the confirmation page showing the real purchased_policy record.
- Add clear code comments explaining WHY the transaction is needed here — I need to be able
  to talk through this in my defense.

Then write docs/TRANSACTIONS.md explaining the transaction boundary, what partial failure
would look like without it, and the isolation level being used.
```

---

## Task 9 — Claims and file upload

```
Implement the claims feature.

- GET /claims/new: form listing the user's active policies to claim against.
- POST /claims: transaction that inserts the claim (status 'submitted') AND a notification
  with template_key = 'claim.submitted', params = JSON_OBJECT('purchasedPolicyId', <id>).
  claim.description itself is stored exactly as the customer typed it — one plain-text
  column, no per-locale variants. It's their own words about their own incident, not
  content the site authors or translates (see Task 4.6's scope note).
- Configure multer: store into storage/uploads/claims/<claim_id>/ — OUTSIDE public/.
  Accept jpg/png/pdf only, 5MB limit, max 5 files per claim.
- Validate the file type by inspecting the actual file signature, not just the extension
  or the client-sent mime type. Both are trivially spoofed.
- Generate random unique filenames server-side. Never use the client's filename in a path —
  that is a path traversal hole. Keep the original name in claim_document.file_name for
  display only.
- Insert a claim_document row per uploaded file, inside the same transaction as the claim.
- GET /claims/:id: detail page with the status timeline and the uploaded documents list.
- GET /claims: the user's claim history.
- GET /claims/:claimId/documents/:docId: streams a file from storage/ ONLY after confirming
  the session user owns that claim or is an admin. This route is the sole way to reach an
  uploaded document. Set Content-Disposition so files download rather than render inline.
- Authorization: a user can only view their own claims. Admins can view all. Check ownership
  in the query itself (WHERE user_id = ?), not by filtering results afterwards.

Match the existing submit-claim and claim-detail wireframe markup.
```

---

## Task 10 — Dashboard and notifications

```
Build the customer dashboard.

- GET /dashboard: the user's active policies, recent payments, open claims, and unread
  notification count, using the existing dashboard markup.
- GET /notifications: full list, newest first, paginated. Render each row's text via the
  t(template_key, resolvedParams) path from Task 4.6 — never display template_key or the
  raw params JSON to the user.
- POST /notifications/:id/read: mark as read (verify ownership before updating).
- Show the unread count as a badge in the sidebar partial on every page.
- Add GET /api/notifications/unread-count returning JSON, and poll it from
  public/js every 30 seconds to refresh the badge.

Notification delivery approach — deliberate decision, worth being able to defend:
the notification table is the source of truth, and rows are always written inside the
same transaction as the event that caused them. No websockets. Every trigger in this
system (purchase confirmed, claim status changed by an admin hours later, policy
expiring in 30 days) either happens while the user is already looking at the result,
or while they are logged out entirely. A live socket would serve almost no real case
here, and if the push channel ever became the only delivery path, any user who was
offline when the event fired would lose the notification permanently. The 30-second
poll gives the same perceived liveness for about twenty lines of code.

If you later want true push, use Server-Sent Events rather than Socket.IO — this traffic
is one-directional server-to-client, EventSource is native to the browser, and it needs
no extra dependency. Keep it strictly additive on top of the DB write.
- GET /profile and POST /profile: view and update personal info.
- POST /profile/password: change password, verifying the current one first.
```

---

## Task 11 — Admin panel

```
Build the admin panel, gated behind requireAdmin.

- GET /admin: summary stats (user count, active policies, pending claims, revenue).
- CRUD for insurance companies and policies. Each translatable field (company name, policy
  title, policy details) gets three inputs in the form — am/en/ru — not one. am is required;
  en/ru may be left blank (the site falls back to am via localize() until they're filled in).
- GET /admin/claims: all claims, filterable by status.
- POST /admin/claims/:id/status: change a claim's status — in a transaction that also
  inserts a notification to the claim's owner: template_key = 'admin.claim_status_changed',
  params = JSON_OBJECT('purchasedPolicyId', <id>, 'status', <the new status.name>). The
  status value itself renders through t('status.' + status.name) at read time, same as
  every other status badge in the app.
- Read-only user list.

Reuse the existing sidebar/dashboard styling; add an "Admin" section to the sidebar that
only renders when the session user's role is 'admin'.
```

---

## Task 12 — Hardening and submission prep

```
Final pass for submission. Audit the whole codebase against this checklist and report
what you found, fixing as you go.

Correctness
- Consistent server-side validation and friendly error messages on every form.
- Custom 404 and 500 pages using the site's styling. Error pages must never leak
  stack traces or SQL in production.
  DONE EARLY, 404 ONLY: notFoundHandler renders views/not-found.ejs through renderPage,
  so it carries the nav and the locale, returns a real 404 status, and uses hideFooter.
  THE 500 PATH IS STILL PLAIN TEXT — errorHandler ends in a res.send of
  "<status> - <message>". It already withholds err.message unless IS_PRODUCTION is off,
  so nothing leaks; it just does not match the site. Finishing it means a second view,
  with the 404 page as the pattern to copy.
- Verify every multi-table write is inside a transaction with a rollback path.
- Remove the /debug/db route from Task 2.
- Grep for any route that still writes a rendered sentence into notification.params or
  a raw string into notification — every insert must use template_key + params (Task 4.6).
- Grep for any read of policy.title / policy.details / policy_type.name /
  insurance_company.name — those bare columns no longer exist; every read should go
  through localize().

Security audit
- Every SQL query is parameterized. Grep for string concatenation into SQL.
- Every EJS output of user-supplied data uses <%= %>, never <%- %>. Flag every
  single <%- in the codebase and justify each one.
- Every form posts a CSRF token; every state-changing route is POST, never GET.
- Every route touching user data checks ownership IN THE QUERY (WHERE user_id = ?),
  not by filtering after the fetch.
- `role` is never read from req.body anywhere.
- No plaintext passwords in the DB, in logs, or in error output.
- Uploads live outside public/ and are only reachable through the authorised route.
- Session cookie is httpOnly and sameSite; secure is on when NODE_ENV=production.

Documentation
- README.md: setup steps, .env config, how to seed, demo credentials for both roles.
- docs/ERD.md: schema diagram plus the constraints used (PK, FK, UNIQUE, CHECK, INDEX).
- docs/TRANSACTIONS.md from Task 8 is complete.
- docs/PRODUCTION-GAPS.md: see the appendix in this plan — write up honestly what
  would still be required before real users, and why each item was out of scope here.
```

---

## Working notes for Claude Code

- **One task per session.** Start a fresh session for each — long sessions drift and forget
  earlier instructions.
- **Commit after each task**, with the task number in the message. If a task goes sideways,
  `git reset --hard` is much cheaper than untangling it.
- **Review the diff before committing.** You have to defend this code; don't merge anything
  you can't explain. Ask Claude to walk you through anything unclear.
- **Verify against real data** after each task rather than trusting the summary output.
- Task 8 is the one to slow down on. Read that code line by line.

### Site-wide changes made mid-plan

Things later tasks inherit whether or not they touch the page that introduced them.

- **Currency renders as the dram sign, never the letters "AMD".** utils/format.js appends
  U+058F, and the 34 policy_coverage rows carry it in all three locale columns — the live
  database was updated in place inside a transaction, so no re-seed is needed, and
  seed_data.sql matches. The prose in THIS PLAN still writes "AMD" as the unit's name
  (e.g. "the nearest 10 AMD"); that is fine as prose, but nothing user-facing should say
  it. Russian and Armenian keep the declined word ("10 драмов", "10 դրամը") where it
  reads as a word rather than a code.
- **Selects are restyled globally in public/css/base.css** — own chevron, hover/active/open
  states, and, where the browser supports the customisable-select model, a styled dropdown
  matching .lang-menu. Hover and the styled dropdown are both gated on a real pointer, so
  touch devices keep the platform picker. Task 9's claim-type select and Task 10's profile
  fields get this for free; don't re-style them per page.
- **views/layout.ejs takes an optional hideFooter local** (opt-out, see 6.3 amendment 4).
  Used by the policy detail page and the 404 page.
- **A 404 page exists** at views/not-found.ejs — see the Task 12 checklist entry for what
  is and is not done there.

## Rough sequencing

Task 5 is split into 5.1 / 5.2 / 5.3 with a review gate before Task 6, and Task 6 now
carries the policy detail page as well as the calculator. The split exists so design and
logic problems get caught on three small pages rather than surfacing later across the whole
app; don't collapse it back into one session to save time.

Tasks 1–3 are setup and mostly mechanical. Tasks 4–5 unlock everything else. Task 8 deserves
the most care. Task 11 is the one to trim if time gets short — a polished customer flow with a
solid transaction story beats a half-finished admin panel. Don't trim Task 12; the security
audit is fast and it's exactly the kind of thing an examiner probes.

Tasks 4.5 and 4.6 (multi-language) sit between Task 4 and Task 5 deliberately — nothing built
in Task 5 onward has touched the old single-column title/details/name/message shape yet, so
this is the cheapest point in the whole plan to make that change. Doing it later means finding
and rewriting every query and view that assumed one language. Do 4.5 and 4.6 as two separate
Claude Code sessions — 4.6 is schema-level and deserves its own careful review, same spirit
as Task 8.

---

# Appendix — Production gaps

The security measures folded into the tasks above (CSRF, uploads outside the webroot,
parameterized queries, bcrypt, rate limiting, ownership checks) are cheap and belong in the
project regardless. They are good habits, and an examiner may well look for them.

What follows is deliberately **out of scope** for the coursework. Write it up in
docs/PRODUCTION-GAPS.md rather than building it — being able to articulate what's missing
and why demonstrates more judgement than half-implementing it would.

| Gap | Why it matters for real users | What it would take |
|---|---|---|
| Payments are simulated | Handling real card numbers puts you in PCI DSS scope | Stripe or Adyen; card data never touches your server, you store only their reference |
| No TLS assumed | Sessions and passwords travel in cleartext | HTTPS everywhere, HSTS, secure cookies |
| No password reset | Gets bolted on insecurely later if not designed now | Signed, expiring, single-use tokens by email |
| No audit trail | Insurance is regulated; you must know who changed a claim status and when | Append-only audit table written inside the same transactions |
| No migrations | .sql files can seed a fresh DB but can't evolve a live one without data loss | Knex or similar, from the first schema change onward |
| No backups or retention policy | Claim documents and payment records are the kind of data you cannot lose or keep forever | Automated backups plus a defined retention and deletion policy |
| Legal | Armenia's personal data protection law and insurance regulation both apply to health data, ID documents and claim narratives | A lawyer, not a library — and it may gate launch entirely |

### Closed since this list was written

| Former gap | How it was closed |
|---|---|
| Default session store | Task 4 moved sessions out of `express-session`'s dev-only `MemoryStore` into MySQL, via `express-mysql-session` and `config/sessionStore.js`. Logins and CSRF secrets now survive a restart. See `docs/AUTH.md` §7. |

Kept here so the change is traceable. Do **not** write it up in `docs/PRODUCTION-GAPS.md`
as an outstanding gap — it isn't one any more.
