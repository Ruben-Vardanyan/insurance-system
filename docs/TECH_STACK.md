# Tech Stack — plain-language guide

This explains every technology in `package.json`: what it is, why this project uses it,
and how to actually use it. Written for someone with no prior background in these tools.

---

## Scripts (`npm run <name>`)

Commands you type in the terminal to do something with the project.

| Command | What it does |
|---|---|
| `npm run dev` | Starts the server for **development**. Auto-restarts every time you save a file. Use this while coding. |
| `npm start` | Starts the server for **production**. No auto-restart. Use this on the real deployed server. |
| `npm run db:setup` | Creates the MySQL database and all its tables, from `docs/db/insurance_db.sql`. Run once, or whenever you want to rebuild the schema from scratch. |
| `npm run db:seed` | Fills the database with demo data (companies, policies, users), from `docs/db/seed_data.sql`. Run after `db:setup`. Refuses to run twice without `--force` — see `scripts/db-seed.js`'s own comment for why. |
| `npm run db:migrate` | Brings an existing database up to date: runs the files in `docs/db/migrations/` it hasn't had yet, in order, and records each in `schema_migrations`. `-- --list` shows what's applied or pending. Not needed after a fresh `db:setup`. |
| `npm test` | Runs `verify:pricing` (below) — real assertions, not a placeholder. |
| `npm run verify:pricing` | Runs `scripts/verify-pricing.js`, which checks `shared/pricing.js`'s `calculatePremium` against a set of worked examples with known correct totals — the same formula the server and the browser's live calculator both use, so this is the one regression check the project has. |

Note: `start` and `test` are special npm names, so they run without the word `run`
(`npm start`, `npm test`). Everything else needs it: `npm run dev`, not `npm dev`.

**Typical first-time setup:** `npm install` → `npm run db:setup` → `npm run db:seed` → `npm run dev`

---

## Runtime

### Node.js
The program that runs JavaScript **outside a browser** — on a server. Normally
JavaScript only runs inside web pages; Node.js lets the same language run as a
backend, handling requests, talking to the database, etc. Everything below is a
Node.js package.

---

## Dependencies (packages the app needs to run)

### express
**What:** A web framework for Node.js — the thing that listens for incoming web
requests (`GET /policies`, `POST /login`, ...) and decides what code runs for each one.
**Why here:** It's the backbone of the whole backend. Every route (`routes/*.js`) is
defined using Express.
**Analogy:** If Node.js is the engine, Express is the steering wheel and pedals —
it's what lets you say "when someone visits this URL, do this."

### ejs
**What:** A template language that lets you write HTML with little bits of
JavaScript mixed in (`<%= user.name %>`) so pages can show real, changing data
instead of hardcoded text.
**Why here:** Pages are rendered on the server from `views/*.ejs` files, using real
data pulled from MySQL, then sent to the browser as plain HTML. No React, no
separate frontend build step — the server just fills in a template.

### mysql2
**What:** The library that lets Node.js talk to a **MySQL database** — send SQL
queries and get results back. This project uses its `mysql2/promise` variant,
which lets you `await` a query instead of dealing with callbacks.
**Why here:** All policy, user, claim, and payment data lives in MySQL. `config/db.js`
sets up the shared connection pool that every route uses to run queries. Each connection
in it switches to a **strict `sql_mode`** as soon as it opens (`config/sqlMode.js`), because
XAMPP's MariaDB default quietly turns a missing value into 0 and cuts an over-long string
to fit. Strict mode makes both an error instead. See `docs/SECURITY.md` §10.

### dotenv
**What:** Loads settings from a `.env` file (database password, session secret,
port number, etc.) into `process.env` so the code can read them.
**Why here:** Keeps secrets and machine-specific settings (like your local MySQL
password) out of the code itself. `.env` is never committed to git; `.env.example`
shows what keys are needed without real values.

### express-session
**What:** Keeps track of **who is logged in** across multiple page requests, using
a cookie in the browser plus data stored on the server.
**Why here:** HTTP on its own has no memory between requests — without sessions,
the server would forget you're logged in the moment you click a new link.

### express-mysql-session
**What:** A storage add-on for `express-session`. On its own, `express-session`
keeps every logged-in session in the Node process's memory; this package moves
them into a MySQL table (`sessions`) instead.
**Why here:** Memory-held sessions vanish every time the server restarts — and
the dev server (`node --watch`) restarts it on every file save. That logged you out constantly, and
because the CSRF secret lives inside the session too, every already-open page's
form token went stale and submits failed with "403 invalid csrf token". Keeping
sessions in the database survives restarts, so both problems disappear.
It is configured in `config/sessionStore.js`, which also sweeps expired rows
every 15 minutes so the table doesn't grow forever.

### bcrypt
**What:** A library for **hashing passwords** — turning `"mypassword123"` into an
unreadable scrambled string that can be checked but not reversed.
**Why here:** Passwords are never stored as plain text in the database. When you
register, bcrypt hashes the password before saving it; when you log in, bcrypt
checks your typed password against the saved hash.

### csurf
**What:** Protects against **CSRF (Cross-Site Request Forgery)** — a hidden token
added to every form that proves the form submission actually came from this site,
not from a malicious page tricking your browser into submitting it.
**Why here:** Every form in the project includes a hidden `_csrf` field for this reason.

### cookie-parser
**What:** Reads cookies sent by the browser and makes them easy to access in code
(`req.cookies`).
**Why here:** Needed for sessions and CSRF protection to work, since both rely on cookies.

### helmet
**What:** Automatically sets a bunch of security-related HTTP headers (things that
tell the browser "don't allow this page to be embedded in a frame," "don't guess
content types," a Content-Security-Policy that restricts what a page is even allowed
to load, etc.).
**Why here:** Cheap, standard protection against a handful of common web attacks.
`server.js` configures it with two small overrides on top of helmet's defaults: it
drops the CSP's `upgrade-insecure-requests` directive outside production (otherwise
testing over a LAN IP on a phone silently breaks every stylesheet and script, since
the browser tries to upgrade them to `https://` on a server that only speaks `http://`),
and it adds `blob:` to `img-src` so the claim form's not-yet-uploaded image previews
(`URL.createObjectURL`, a `blob:` URL) aren't blocked by the CSP that would otherwise
allow only `'self'` and `data:` for images.

### express-validator
**What:** Checks that form input looks correct (a valid email, a non-empty
password, a price that's actually a number) before the code tries to use it.
**Why here:** Keeps validation logic readable and out of the middle of route
handlers — e.g. "reject registration if the email isn't a valid email."

### express-rate-limit
**What:** Limits how many times someone can hit a route in a given time window — 20
attempts per 15 minutes per IP address, on both login and registration, tight enough to
make guessing a password against the seeded accounts impractical while still comfortably
covering a real user who mistypes theirs a few times in a row.
**Why here:** Stops someone from rapidly guessing passwords against `/login`.

### multer
**What:** Handles **file uploads** — parses a multipart form that includes a file (like a
claim document) and hands your code the file's bytes in memory.
**Why here:** Needed for two upload flows: claim documents (`middleware/upload.js`, up to
10 files per claim) and an admin's company logo (`middleware/uploadLogo.js`, one image).
Both use multer's `memoryStorage()`, not disk storage — nothing touches disk until the
code has verified the file's *actual* content (via `utils/fileSignature.js`, which reads
the file's real byte signature rather than trusting the extension or the browser's claimed
MIME type) and, for claims, until the database row it belongs to actually exists. Only
then is it written to `storage/uploads/`, never `public/`, so it can't be reached by
guessing a URL — a server route checks ownership first. A third, smaller flow came with
Task 16: the profile picture (`middleware/uploadAvatar.js`, one image, up to 2 MB).

### sharp
**What:** An image-processing library — decodes an image, resizes/crops/rotates it and
encodes it again (here as WebP). Ships prebuilt binaries, so nothing needs compiling.
**Why here:** Profile pictures (Task 16) are public — they show next to reviews — and a
photo straight from a phone carries EXIF metadata, often including the GPS position it was
taken at. Re-encoding every upload with sharp (`utils/avatar.js`) drops all of that, and
also turns any picture into a small 256×256 square, so every avatar is the same shape and a
few KB instead of a multi-megabyte original. Company logos and claim documents are not
re-encoded: logos are admin-supplied marketing images, and claim documents must stay
exactly as the customer sent them, as evidence.

---

## Dev server (no dev dependency)

### `node --watch`
**What:** Node.js's built-in file watcher: it restarts the server every time you save
a change, instead of you manually stopping and restarting it.
**Why here:** Used only by `npm run dev`. `npm start` (production) runs plain
`node server.js` without it — production servers don't need to "watch for edits."
It replaced `nodemon`, whose file-watching dependencies (`chokidar` → `braces`) carry
advisories that no nodemon release fixes; Node has had the same feature built in since
v18.11 (stable since v22), so `npm run dev` needs at least Node 18.11.

---

## Other fields in `package.json`

| Field | Meaning |
|---|---|
| `name`, `version`, `description` | Basic identity of the project. |
| `main` | The file Node.js treats as the entry point (`server.js`). |
| `directories.doc` | Points to `docs/` — informational, not functional. |
| `repository`, `bugs`, `homepage` | Links to the GitHub repo, for npm's metadata / tooling. |
| `license` | `ISC` — a permissive open-source license type. Not critical for a course project. |
| `type: "commonjs"` | Tells Node.js to use the classic `require(...)` / `module.exports` syntax (as opposed to the newer `import`/`export` syntax). Every file in this project uses `require`. |
| `allowScripts` | A setting some package managers use to explicitly approve a package (`bcrypt`) running native build scripts during install, since `bcrypt` compiles some C++ code on your machine. |
| `overrides` | Forces a version of a package that another package depends on. Two are set, both to clear `npm audit` advisories: `express-mysql-session` pins an old, vulnerable `mysql2` (3.10.2), so it is pointed at the project's own `mysql2` (`$mysql2`); `csurf` pulls an old `cookie` (0.4.0), so it gets the `0.7.2` that Express already uses. See `docs/SECURITY.md` §14. |
| `keywords`, `author` | Empty/unset — optional npm metadata, not required for the project to work. |
