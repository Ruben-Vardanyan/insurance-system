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

### Decision points — ask, don't guess

Three things the wireframes display have no column behind them. Do not invent a rule and
move on; stop and ask, then record the answer here in the plan.

**D1 — company logos and policy-type icons.**
`insurance_company.logo_url` exists but is NULL for all five seeded companies, and
`policy_type` has no icon column at all. Yet every card across home, browse, companies,
compare and detail renders an emoji (🏛 🔵 🟢 for companies, 🚗 🏥 🏠 ✈️ 💼 for types).
Options: (a) populate logo_url and add an icon column to policy_type; (b) keep a static
code-side map and treat iconography as a presentation concern deliberately outside the
DB; (c) drop icons for a neutral placeholder tile. Affects 5.1, 5.2 and 5.3 — decide once.

**D2 — the "Top Pick" badge.**
No `is_top_pick` or `featured` column on `policy`. Options: add one; derive it (e.g.
highest-rated company within that policy_type); or drop the badge. Appears on both the
home page and the browse grid — one rule for both.

**D3 — "Since 1998" on company cards.**
`insurance_company` has no founded-year column. Options: add a nullable
`founded_year SMALLINT`; or drop the text from the UI.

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

Before writing any card that renders a logo tile, resolve D1 (see above) with me.
D3 also lands here — the wireframe's "At a glance" box and the list cards both show
"Since ...", and there is no column for it.
```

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

D2 (the Top Pick badge) shows up here. Resolve it before building the policy cards.
```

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
- Reuse whatever D2 rule was agreed in 5.2. Don't derive "Top Pick" a second, different
  way here.
```

---

> **Review gate.** Open the browser and walk company list -> company detail -> home ->
> browse. Look for design and logic problems, not just crashes. Fix what you find before
> Task 6 — the whole reason Task 5 is split is to catch issues while the surface is small.

---

## Task 6 — Policy detail page and premium calculator

Merged deliberately: the calculator lives on the detail page and needs that page's policy
row already loaded. Building them separately means loading the same record twice and
reviewing the same page twice.

```
Build the full policy detail page, including the premium calculator.

Detail page:
- GET /policies/:id: full detail matching docs/wireframes/policy-detail.html — company
  info (logo, name, rating), the policy's headline stats, and the pricing sidebar.
- Title, details, policy_type name and company name all via localize().

DECISION POINT — D4, the coverage checklists.
The wireframe shows "What's Covered" and "Not Covered" lists (Collision damage,
Third-party liability, Driving under influence, ...). Nothing backs these: policy.details
is a single free-text field per locale, not a list of items. Options:
  (a) add a policy_coverage_item table (policy_id, label_am/en/ru, is_covered,
      sort_order) — clean and properly translatable, but a schema change this late,
  (b) keep static per-policy-type coverage copy in the locale JSON files, not the DB,
      and document it as a known simplification,
  (c) parse it out of policy.details at render time — fragile, don't.
Ask me before building this section. Do not fabricate coverage items to fill the layout.

DECISION POINT — D5, the calculator's coverage rule.
The original rule said "apply a multiplier if the user selects above the base coverage,
capped at max_coverage_amount" — but there is no base coverage column. policy has only
max_coverage_amount. So "above the base coverage" refers to nothing. Options:
  (a) treat max_coverage_amount as the only coverage: no user choice, no multiplier.
      Duration scaling and the discount still exercise the calculator fully.
  (b) let the user pick any coverage between some floor and max_coverage_amount, and
      scale price linearly against max. No new column needed.
  (c) add base_coverage_amount to policy.
Ask me which. Do not silently invent a baseline.

Calculator, once D5 is settled:
- Start from policy.base_price.
- Scale by the chosen duration relative to a 365-day baseline.
- Enforce min_duration_days and max_duration_days — reject out-of-range input server-side,
  don't just clamp it in the UI.
- Apply the coverage rule agreed in D5.
- Apply a discount for durations of 6 months or longer.
- Implement the calculation ONCE, in a shared module. The copy in public/js/ may mirror it
  for live preview, but the server value is authoritative at purchase time. Never trust a
  price submitted by the browser — Task 8 depends on this being true.
- Show the live-updating breakdown (base, adjustments, discount, total) in the existing
  sidebar layout.

Write the rounding rule down explicitly (round to whole AMD? round at each step or only
the total?). Prices that differ by one dram between the preview and the charged amount
look like a bug during a demo.
```

---

## Task 7 — Compare tool

```
Build the policy comparison feature.

- "Add to compare" on the browse page collects up to 3 policy ids client-side.
- GET /compare?ids=1,2,3 fetches those policies and renders the existing compare table.
- Highlight the best value per row (lowest price, highest coverage).
- Handle the empty state and the "more than 3 selected" case gracefully.

Policy titles, details, and company names in the table go through localize() (Task 4.6),
same as the browse page.
```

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
