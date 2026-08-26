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
```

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
- Apply express-rate-limit to POST /login and POST /register (e.g. 10 attempts per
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

## Task 5 — Policies, companies, browse

```
Make the policy pages read from the database.

- GET /policies: list from the policy table joined to insurance_company and policy_type.
  Support query filters: type, company, min/max price. Render into the existing
  policy-browse markup, preserving the filter chip UI.
- GET /policies/:id: full detail page, including the company info.
- GET /companies: list all insurance companies with a count of their active policies.
- Replace the hardcoded cards in the home page with the top-rated companies from the DB.

Use parameterized queries only — no string concatenation into SQL.
```

---

## Task 6 — Premium calculator

```
Build the premium calculator on the policy detail page.

Rules:
- Start from policy.base_price.
- Scale by the chosen duration relative to a 365-day baseline.
- Enforce the policy's min_duration_days and max_duration_days.
- Apply a coverage-amount multiplier if the user selects above the base coverage,
  capped at max_coverage_amount.
- Apply a discount for durations of 6 months or longer.

Implement the calculation ONCE in a shared module so the same function runs on the server.
The client-side version in public/js/ may mirror it for live preview, but the server value
is authoritative at purchase time — never trust a price submitted by the browser.

Show the live-updating breakdown (base, adjustments, discount, total) in the existing
sidebar layout on the policy detail page.
```

---

## Task 7 — Compare tool

```
Build the policy comparison feature.

- "Add to compare" on the browse page collects up to 3 policy ids client-side.
- GET /compare?ids=1,2,3 fetches those policies and renders the existing compare table.
- Highlight the best value per row (lowest price, highest coverage).
- Handle the empty state and the "more than 3 selected" case gracefully.
```

---

## Task 8 — Purchase and payment (TRANSACTION — most important task)

```
Implement the purchase flow. This is the graded centerpiece of the project, so be thorough.

POST /purchase must run inside a single explicit MySQL transaction:
  1. Recalculate the price server-side (never trust the client's number).
  2. INSERT into purchased_policy with status 'active'.
  3. INSERT into payment linked to that purchased_policy, status 'completed'.
  4. INSERT a notification for the user confirming the purchase.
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
- POST /claims: transaction that inserts the claim (status 'submitted') AND a notification.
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
- GET /notifications: full list, newest first, paginated.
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
- CRUD for insurance companies and policies.
- GET /admin/claims: all claims, filterable by status.
- POST /admin/claims/:id/status: change a claim's status — in a transaction that also
  inserts a notification to the claim's owner explaining the decision.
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

Tasks 1–3 are setup and mostly mechanical. Tasks 4–5 unlock everything else. Task 8 deserves
the most care. Task 11 is the one to trim if time gets short — a polished customer flow with a
solid transaction story beats a half-finished admin panel. Don't trim Task 12; the security
audit is fast and it's exactly the kind of thing an examiner probes.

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
| Default session store | express-session's MemoryStore leaks memory and drops every session on restart — its own docs say dev-only | Redis or a MySQL-backed session store |
| No TLS assumed | Sessions and passwords travel in cleartext | HTTPS everywhere, HSTS, secure cookies |
| No password reset | Gets bolted on insecurely later if not designed now | Signed, expiring, single-use tokens by email |
| No audit trail | Insurance is regulated; you must know who changed a claim status and when | Append-only audit table written inside the same transactions |
| No migrations | .sql files can seed a fresh DB but can't evolve a live one without data loss | Knex or similar, from the first schema change onward |
| No backups or retention policy | Claim documents and payment records are the kind of data you cannot lose or keep forever | Automated backups plus a defined retention and deletion policy |
| Legal | Armenia's personal data protection law and insurance regulation both apply to health data, ID documents and claim narratives | A lawyer, not a library — and it may gate launch entirely |
