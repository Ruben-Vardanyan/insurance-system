# InsureNow

University course project (Ticket #48): online insurance system.
Graded on **database transactions** and **UI simplicity**.

Customers compare insurance policies, calculate premiums, buy policies, and submit claims.
Admins manage companies/policies and review claims.

## Stack

Node.js + Express + EJS + MySQL (mysql2/promise) + vanilla frontend JS.
No React, no TypeScript, no ORM — raw SQL via mysql2 so the queries are visible and gradeable.

## Rules

- `user` is a MySQL reserved word. ALWAYS backtick it: ``SELECT * FROM `user` ``
- Any multi-table write (purchase, claim submission) MUST use an explicit transaction.
- Never trust `role` from client input. It is set server-side only.
- Never trust a price from client input. Recalculate server-side before any insert.
- Passwords are bcrypt-hashed, never stored or logged in plain text.
- All SQL is parameterized. Never concatenate user input into a query string.
- Escape output with `<%= %>`. Do not use `<%- %>` on anything user-supplied.
- Every form carries a CSRF token. Every state-changing route is POST, never GET.
- Ownership is enforced in the query (`WHERE user_id = ?`), not by filtering after the fetch.
- Uploads go to `storage/`, never `public/`. They are served only via an authorised route.
- Reference UI lives in `docs/wireframes/` — match that markup and CSS, don't invent new styles.
- Schema lives in `docs/db/insurance_db.sql` — don't change it without saying so explicitly.
- Never read, write, or edit `.env`. It holds real DB credentials and a session secret
  (enforced via `.claude/settings.local.json` deny rules). Use `.env.example` as the
  template for what keys belong there; tell the user what to add or change and let them
  edit `.env` themselves.
- **Changing something global means checking what it broke, before saying it's done.**
  Global here means `public/css/base.css` (especially `html`/`body` and any shared class
  like `.card`, `.kv`, `.field`), `views/layout.ejs`, `views/partials/`, `public/js/main.js`,
  `shared/`, `utils/`, and the `locales/*.json` keys more than one page reads. These are
  edited to fix ONE page and are silently load-bearing for the others.
  - Name what else uses it first (`grep -rn` the selector, key or helper), then re-check
    at least one of those other pages afterwards — not only the page you set out to fix.
  - **`overflow` on `<html>` is never local.** It governs two things at once: the browser
    only propagates `body`'s overflow to the viewport while the root's overflow is
    `visible`, and the root's overflow decides the scrollport every `position: sticky`
    descendant resolves against. Setting `overflow-x: clip` there once silently disabled
    the nav drawer's scroll lock; setting `overflow: hidden` there once unstuck the topbar.
    Both were "one-line fixes" to unrelated pages. Fix the element that actually overflows.
  - **Verify with real input, not scripted scrolling.** `scrollBy()` ignores
    `overflow: hidden` (which only blocks USER scrolling), and `scroll-behavior: smooth`
    makes an immediate `scrollY` read return the old value — together they will report a
    broken lock as working and a working lock as broken. Dispatch a real wheel/touch event
    (CDP `Input.dispatchMouseEvent`) and assert on the result.

## Where things are

| Path | What |
|---|---|
| `docs/BUILD_PLAN.md` | The 12 build tasks, in order. One task per session. |
| `docs/WORKFLOW.md` | How to run Claude Code sessions on this project. |
| `docs/AUTH.md` | Auth architecture: sessions, CSRF, roles, security decisions (Task 4). |
| `docs/wireframes/` | 14 static HTML pages — the visual reference. Open `index.html`. |
| `docs/db/` | Schema and seed data. |

## Known design questions (unresolved)

Flagged during the wireframe rebuild, still to confirm with the design:

~~1. Profile → "Basic Information" subtitle reads *"Provide accurate information about the
   incident."* — looks like claim-form copy pasted onto the profile page.~~ **Resolved:**
   the subtitle now reads "Keep your personal details up to date." — see Task 10 in
   `docs/BUILD_PLAN.md`. Fixed in `views/profile.ejs` and `docs/wireframes/profile.html`.
~~2. Claim Detail's status boxes describe the *policy* (start/end date, max coverage) rather
   than the claim (incident date, submitted date, claim status).~~ **Resolved:** the three
   hero boxes now show the claim's own status, incident date, and submitted date — see
   decision D36 in `docs/BUILD_PLAN.md` (Task 9). Fixed in `views/claim-detail.ejs` and
   `docs/wireframes/claim-detail.html`.
~~3. The claim form's "Related Policy" list uses checkboxes, but `claim.purchased_policy_id`
   is a single FK.~~ **Resolved:** radio buttons, one policy per claim — see decisions D24
   and D25 in `docs/BUILD_PLAN.md` (Task 9). Fixed in `views/submit-claim.ejs`,
   `docs/wireframes/submit-claim.html` and both `submit-claim.css` copies.
