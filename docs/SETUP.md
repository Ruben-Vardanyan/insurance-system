# Setup and running locally

The full version of the README's "Quick start": prerequisites, every npm script, demo
accounts, opening the app on a phone, and how the database scripts behave.

## Prerequisites

- **Node.js 20.9+** (required by `sharp`; `npm run dev` uses `node --watch`)
- **MySQL or MariaDB** (developed against XAMPP's MariaDB)

Copy `.env.example` to `.env` and fill in your database connection, a long random
`SESSION_SECRET`, and the port. `.env` is gitignored — never commit it.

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
