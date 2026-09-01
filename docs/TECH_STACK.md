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
| `npm run db:seed` | Fills the database with demo data (companies, policies, users), from `docs/db/seed_data.sql`. Run after `db:setup`. |
| `npm test` | Placeholder — no automated tests exist yet, so this just prints an error. |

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
sets up the shared connection pool that every route uses to run queries.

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
`nodemon` restarts it on every file save. That logged you out constantly, and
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
content types," etc.).
**Why here:** Cheap, standard protection against a handful of common web attacks,
applied with one line (`app.use(helmet())`).

### express-validator
**What:** Checks that form input looks correct (a valid email, a non-empty
password, a price that's actually a number) before the code tries to use it.
**Why here:** Keeps validation logic readable and out of the middle of route
handlers — e.g. "reject registration if the email isn't a valid email."

### express-rate-limit
**What:** Limits how many times someone can hit a route in a given time window
(e.g. 10 login attempts per 15 minutes per IP address).
**Why here:** Stops someone from rapidly guessing passwords against `/login`.

### multer
**What:** Handles **file uploads** — parses a form that includes a file (like a
claim document) and saves it to disk.
**Why here:** Needed for the claims feature, where a user uploads photos/PDFs as
evidence. Files are saved to `storage/uploads/`, not `public/`, so they can't be
accessed by just guessing a URL — a server route checks permission first.

---

## Dev dependency (only needed while coding, not in production)

### nodemon
**What:** Watches your files and automatically restarts the server every time you
save a change, instead of you manually stopping and restarting it.
**Why here:** Used only by `npm run dev`. `npm start` (production) runs plain
`node server.js` without it — production servers don't need to "watch for edits."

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
| `keywords`, `author` | Empty/unset — optional npm metadata, not required for the project to work. |
