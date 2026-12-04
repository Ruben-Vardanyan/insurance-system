# Documentation index

Every document in `docs/`, what it covers, and where to start depending on what you're
trying to understand.

---

## Start here

| Doc | What it covers |
|---|---|
| [`SETUP.md`](SETUP.md) | Installing and running the app locally: prerequisites, `.env`, npm scripts, demo accounts, opening it on a phone, and how the database setup/seed/migrate scripts behave. |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | How the codebase is organized, how a request flows from `server.js` through to a rendered page, and where the global/shared pieces (DB pool, session store, layout, error handlers) live. Read this first. |
| [`PAGES.md`](PAGES.md) | Every page in the app: its route(s), controller, the data it needs, the partials it composes, and notable design/logic points. The per-page detail underneath `ARCHITECTURE.md`'s general shape. |

## How specific systems work

| Doc | What it covers |
|---|---|
| [`SECURITY.md`](SECURITY.md) | The security system end to end — every security-relevant middleware in request order, CSRF, sessions, password handling, rate limiting, ownership checks, SQL injection/XSS prevention, and file uploads. |
| [`AUTH.md`](AUTH.md) | Login, registration, logout, sessions, and role checks in full detail — the design behind each decision, not just the behavior. Overlaps with `SECURITY.md`'s auth-related rows but goes much deeper. |
| [`TRANSACTIONS.md`](TRANSACTIONS.md) | Every multi-table write in the app (buying a policy, filing/editing a claim, an admin changing a claim's status, paying an instalment, cancelling a policy, writing or hiding a company review, uploading a profile picture) — what each one protects against, and why the few single-statement writes that are *not* transactions don't need to be. |
| [`I18N.md`](I18N.md) | How the three-language system (Armenian/English/Russian) works: locale resolution, the `t()` and `localize()` helpers, and how a notification renders in whatever locale the viewer currently has. |

## The database

| Doc | What it covers |
|---|---|
| [`ERD.md`](ERD.md) | A diagram of all 16 tables plus every constraint (PK/FK/UNIQUE/CHECK/INDEX), table by table. |
| [`db/insurance_db.sql`](db/insurance_db.sql) | The schema itself — the actual source of truth. `ERD.md` describes this file; if the two ever disagree, this one is right. |
| [`db/insurance_schema.dbml`](db/insurance_schema.dbml) | The same schema in dbdiagram.io's format, for a visual diagram tool. |
| [`db/seed_data.sql`](db/seed_data.sql) | Demo data — companies, policies, users, purchases, claims, company reviews. |
| [`db/migrations/`](db/migrations/) | Hand-written SQL scripts that bring an existing database up to date with a later task's schema change without rebuilding it — Task 15 (adds `rating_count` and `company_review`, inserts the demo reviews, recomputes every rating), Task 16 (adds `user.avatar_updated_at`; then 16b renames it to `avatar_uploaded_at` and adds `avatar_path` for per-user folders) and Task 17 (stores each purchase's instalment plan and numbers its payments), and Task 18 (adds the risk multipliers to every purchase's `rating_inputs`; data only), Task 19 (snapshots the base price on every purchase) and Task 20 (adds the `schema_migrations` table). Apply them with `npm run db:migrate`, which runs only the ones a database hasn't had. |

## Tech choices and working process

| Doc | What it covers |
|---|---|
| [`TECH_STACK.md`](TECH_STACK.md) | A plain-language explanation of every dependency in `package.json` — what it is, why it's here, and (for the security-relevant ones) how it's configured. Written for someone with no prior background in these tools. |
| [`WORKFLOW.md`](WORKFLOW.md) | How Claude Code sessions are run on this project — the task-based cycle, and habits that keep sessions from drifting. |
| [`BUILD_PLAN.md`](BUILD_PLAN.md) | The full build log: every task, decision, and amendment made while building this project. A history, not a spec — the documents above describe how things work *now*; this describes how they got that way and why specific calls were made along the way. |

## What's deliberately not built

| Doc | What it covers |
|---|---|
| [`PRODUCTION-GAPS.md`](PRODUCTION-GAPS.md) | What would still be needed before this could take real users and real money — real payments, TLS, password reset, an audit trail, migrations, backups, legal compliance — and why each was left out of this coursework build rather than half-implemented. |

## Visual reference

| Path | What it covers |
|---|---|
| [`wireframes/index.html`](wireframes/index.html) | The original static wireframes every page's markup and CSS still matches. Open it in a browser and click through. |
| [`wireframes/README.md`](wireframes/README.md) | Notes on the wireframe set itself, including the extra state pages (review states, profile-picture states, browse filters opened). |
| [`wireframes/user-flows.html`](wireframes/user-flows.html) | The six main user flows as colour-coded charts, each page box linking to its wireframe. |
| [`wireframes/style-guide.html`](wireframes/style-guide.html) | The design system: colours, type, shape, layout and every shared component, Task 15/16 pieces included. |
| [`frontend/README.md`](frontend/README.md) | A self-contained, backend-free version of the site (Task 14) that opens from `file://`. |
| [`frontend/USER_FLOWS.md`](frontend/USER_FLOWS.md) | The six main user flows (buy and pay, compare, review a company, submit a claim with documents, follow claim statuses, notifications), page by page with a diagram each, as the frontend shows them. |
