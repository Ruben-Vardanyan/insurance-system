# InsureNow — Ticket #48

Online insurance system. University course project.

**Stack:** Node.js · Express · EJS · MySQL · vanilla JS · Figma

---

## What's in here right now

The app is fully built and running: authentication, three-language UI (Armenian/English/
Russian), policy browse/compare/purchase with a real server-side pricing engine, claims
(submission, file uploads, admin review), an admin panel, notifications, and a customer
dashboard. `docs/BUILD_PLAN.md` is the build log this was built from — read it for the
reasoning behind specific decisions, not as a "start here" checklist.

```
server.js                 ← Express app entry point
config/                   ← DB pool, session store, session duration
controllers/ routes/      ← one pair per feature area (auth, policies, claims, admin, ...)
middleware/               ← auth guards, i18n, rate limiting, uploads, error handlers
views/ public/            ← EJS templates + CSS/client JS
shared/                   ← shared/pricing.js — the ONE pricing engine, used by both
                             the server and the browser's live calculator preview
utils/ locales/           ← helpers, and the am/en/ru translation JSON files
storage/                  ← claim document uploads (outside public/, never served directly)
scripts/                  ← db:setup / db:seed / db:migrate / verify:pricing, see below

CLAUDE.md                 ← Rules for Claude Code. Loaded automatically every session.
docs/
  README.md               ← Index of everything below, with a guide to where to start
  BUILD_PLAN.md           ← The full build log: every task, decision, and amendment
  WORKFLOW.md             ← How Claude Code sessions are run on this project
  AUTH.md                 ← Auth/session/CSRF architecture in detail
  TRANSACTIONS.md         ← Every multi-table write and why it's (or isn't) a transaction
  TECH_STACK.md           ← What each dependency is for
  ERD.md                  ← Schema diagram and constraints
  ARCHITECTURE.md         ← MVC layering and the request lifecycle
  PAGES.md                ← Every page: route, controller, data, design notes
  SECURITY.md             ← The security system end to end
  I18N.md                 ← How the multi-language system works
  PRODUCTION-GAPS.md      ← What's deliberately out of scope for this coursework, and why
  wireframes/             ← The original visual reference (open index.html)
  db/
    insurance_db.sql       ← schema: 14 tables, PK/FK/UNIQUE/CHECK/INDEX
    insurance_schema.dbml  ← same schema, dbdiagram.io format
    seed_data.sql          ← Armenian sample data + admin accounts
```

## Start here

1. Follow "Running the app" below to install, seed the database, and start the dev server.
2. Log in with a demo account (see "Running the app") and click through the app itself —
   it's the real thing, not a mockup.
3. For the reasoning behind how something works, start at `docs/README.md` — it indexes
   every document below and points to the right one for what you're looking for.

## The two things this project is graded on

The ticket title is *"տվյալների բազայի տրանզակցիաներ և UI-ի պարզություն"* — database
transactions and UI simplicity.

1. **Transactions.** Every multi-table write — buying a policy, submitting or editing a
   claim, an admin changing a claim's status, paying an instalment, cancelling a policy —
   is wrapped in an explicit `beginTransaction`/`commit`/`rollback` block, so a failure
   partway through never leaves the database in a state no later request can make sense of.
   See `docs/TRANSACTIONS.md` for every one of them, in detail.
2. **UI simplicity.** Solved by the original wireframes (`docs/wireframes/`) and preserved
   through the build — every page still matches that markup and CSS.

## Running the app

```bash
npm install
npm run db:setup && npm run db:seed   # first time only — see "Database quick start" below
npm run dev                           # node --watch, restarts on save
```

Other scripts:

| Command | What it does |
|---|---|
| `npm start` | Runs the server without the file watcher (`node server.js`) |
| `npm test` | Runs `verify:pricing` — regression-tests `shared/pricing.js` against the worked examples in BUILD_PLAN.md's pricing spec |
| `npm run verify:pricing` | Same as `npm test`, callable directly |

On startup the server prints every URL it can be reached on:

```
InsureNow running:
  Local:    http://localhost:3000
  Network:  http://192.168.x.x:3000
```

Demo login for all seeded accounts — password **`InsureNow2026!`**:
- `aram.petrosyan@mail.am` — customer (one of 8 seeded customer accounts)
- `admin@insurenow.am` or `moderator@insurenow.am` — admin (two seeded admin accounts)

### Viewing it on your phone

Use the `Network:` URL from the banner, with the phone on the same Wi-Fi. The address is
DHCP-assigned, so re-read the banner if it stops working — or reserve a fixed IP in your
router.

If the page loads but appears unstyled, or the phone can't connect:

- **Type `http://` explicitly.** Phone browsers like to auto-upgrade to `https://`, which
  this dev server doesn't speak.
- **Don't set `IS_PRODUCTION=1` while testing over the network.** That flips the session
  cookie to `secure: true` (HTTPS-only), so the cookie is never sent and **login fails
  silently** with no error message.
- **Check the phone is on Wi-Fi, not mobile data**, and not on a guest SSID — many routers
  isolate guest clients from each other.
- **Windows Firewall** must allow inbound TCP for `node.exe` (usually prompted for on first
  run).

## Database quick start

**Prefer the npm scripts** — `npm run db:setup && npm run db:seed`. `db:seed`
(`scripts/db-seed.js`) checks whether the database already has data before inserting
anything, and refuses to run again without an explicit `--force`: a raw SQL import has no
such guard, and re-running it against an already-seeded database inserts a second copy of
everything (this happened once during development — see the comment at the top of
`scripts/db-seed.js`).

**Already have a database from an earlier task?** Run `npm run db:migrate` instead of
rebuilding it: it applies only the migrations the database is missing (see
`docs/db/migrations/`). `npm run db:migrate -- --list` shows what it has.

If you do need the raw SQL path (e.g. importing into a tool that expects a plain `.sql`
file, or a completely fresh database with no guard to worry about):

```bash
mysql -u root -p < docs/db/insurance_db.sql
mysql -u root -p < docs/db/seed_data.sql
```

Note: `user` is a MySQL reserved word, so it must be backticked in every query —
``SELECT * FROM `user` WHERE role = ?``
