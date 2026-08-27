# InsureNow — Ticket #48

Online insurance system. University course project.

**Stack:** Node.js · Express · EJS · MySQL · vanilla JS · Figma

---

## What's in here right now

This repo currently contains **planning and reference material only** — no application code
yet. Everything here exists to make the build phase fast and consistent.

```
CLAUDE.md                 ← Rules for Claude Code. Loaded automatically every session.
docs/
  BUILD_PLAN.md           ← 12 build tasks, in order, ready to paste into Claude Code
  WORKFLOW.md             ← How to run the sessions (one task at a time, /clear, commit)
  wireframes/             ← 14 static HTML pages — the visual reference
    index.html            ← open this to click through the whole site
    README.md             ← what changed from v1, and open design questions
  db/
    insurance_db.sql      ← schema: 11 tables, PK/FK/UNIQUE/CHECK/INDEX
    seed_data.sql         ← Armenian sample data + admin accounts
```

## Start here

1. Read `docs/WORKFLOW.md` — it explains how to drive the build sessions.
2. Open `docs/wireframes/index.html` in a browser and click through the site so you know
   what you're building.
3. Open `docs/BUILD_PLAN.md` and start with Task 1.

## The two things this project is graded on

The ticket title is *"տվյալների բազայի տրանզակցիաներ և UI-ի պարզություն"* — database
transactions and UI simplicity.

1. **Transactions.** The purchase flow must write `purchased_policy` + `payment` +
   `notification` atomically and roll back cleanly on failure. That's Task 8, and it's the
   single most important task in the plan.
2. **UI simplicity.** Already solved by the wireframes. The job is not to regress it.

## Running the app

```bash
npm install
npm run db:setup && npm run db:seed   # first time only
npm run dev                           # nodemon, restarts on save
```

On startup the server prints every URL it can be reached on:

```
InsureNow running:
  Local:    http://localhost:3000
  Network:  http://192.168.x.x:3000
```

Demo login for all seeded accounts — password **`InsureNow2026!`**
(`aram.petrosyan@mail.am` for a customer, `admin@insurenow.am` for an admin).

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

```bash
mysql -u root -p < docs/db/insurance_db.sql
mysql -u root -p < docs/db/seed_data.sql
```

Note: `user` is a MySQL reserved word, so it must be backticked in every query —
``SELECT * FROM `user` WHERE role = ?``
