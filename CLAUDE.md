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

1. Profile → "Basic Information" subtitle reads *"Provide accurate information about the
   incident."* — looks like claim-form copy pasted onto the profile page.
2. Claim Detail's status boxes describe the *policy* (start/end date, max coverage) rather
   than the claim (incident date, submitted date, claim status).
~~3. The claim form's "Related Policy" list uses checkboxes, but `claim.purchased_policy_id`
   is a single FK.~~ **Resolved:** radio buttons, one policy per claim — see decisions D24
   and D25 in `docs/BUILD_PLAN.md` (Task 9). Fixed in `views/submit-claim.ejs`,
   `docs/wireframes/submit-claim.html` and both `submit-claim.css` copies.
