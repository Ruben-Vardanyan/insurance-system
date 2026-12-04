# Pages

Every page in the app: its route(s), the controller function behind it, what data it
needs, which shared partials it composes, and anything about it worth knowing beyond the
obvious. Read `docs/ARCHITECTURE.md` first for how routing/rendering fits together in
general — this document is the per-page detail underneath that.

---

## The shared shell

**`views/layout.ejs`** wraps every page: `partials/head`, then `partials/nav`, then the
page's own rendered content, then `partials/footer` — unless the page sets `hideFooter:
true`, an opt-out rather than an opt-in, so a new page that forgets the flag still gets a
footer by default. After that, four scripts load on every page (`main.js`,
`compareSelection.js`, `notificationBadge.js`, `notificationActions.js`), then any
`extraScripts` the controller passes (`/shared/pricing.js` on policy detail, `/js/cardForm.js`
on the two card-payment pages), then the page-specific script (`/js/pages/<page>.js`). `<html lang>` is set from the resolved
locale.

**`views/partials/`** — everything used on more than one page:

| Partial | Shared by | What it renders |
|---|---|---|
| `head.ejs` | every page | `<meta>`, title, fonts, `base.css` + the page's own CSS |
| `nav.ejs` | every page | top bar/drawer, language switcher, compare badge, notification bell, avatar menu |
| `footer.ejs` | every page except those with `hideFooter: true` | site footer links |
| `admin-tabs.ejs` | every `/admin*` page | Dashboard/Users/Companies/Claims sub-nav, active tab matched from the current URL |
| `claim-delete.ejs` | claim-detail, submit-claim (edit mode) | delete button + inline confirmation, shown only when `claim.canManage` |
| `company-card.ejs` | company-list, home | one company tile |
| `policy-card.ejs` | home, policy-browse, company-detail | one catalog policy tile (`showCompany` toggles the company/rating line) |
| `my-policy-card.ejs` | my-policies, dashboard | one purchased-policy card (`compact` hides the fact-grid on the dashboard) |
| `review-stars.ejs` | company-detail | one review's 1–5 stars, filled and empty — the viewer's own review and each listed review |

`hideFooter: true` pages: policy-detail, payment, confirmation, instalment-payment,
not-found, error-page — each a single-task page where a "browse away" footer would be
noise, not a help.

---

## Catalog and browsing

### Home — `views/home.ejs`
**Route:** `GET /` (`routes/home.js`) → `homeController.home`.
**Data:** top 3 companies by rating; a 6-card "Top Policies" set — the cheapest policy of
each of the 5 policy types, plus one cheapest runner-up across all types to fill a
3-across, 2-row grid evenly (ties broken by price, then rating, then id, so the result is
deterministic); the 5 policy types for the "browse by type" band.
**Partials:** `company-card`, `policy-card` (both with `showCompany: true`).
**Notes:** the 6th card is a stated ordering rule to fill the grid, not an endorsement —
nothing in the schema ranks one policy above another, so the site never claims one is
"best," only cheapest-per-category.

### Company list — `views/company-list.ejs`
**Route:** `GET /companies` (`routes/companies.js`) → `companyController.listCompanies`.
**Data:** every company with a live count of its own active policies, filterable by a
free-text search (matched against all three locale name columns) and by policy type
(an `EXISTS` check against that company's active policies), ordered by rating.
**Partials:** `company-card`.
**Notes:** filtering is server-side navigation — chips and search are plain links/a GET
form, no client-side filtering — so the result is always a shareable, back-button-safe URL.

### Company detail — `views/company-detail.ejs`
**Route:** `GET /companies/:id` (`routes/companies.js`) → `companyController.companyDetail`.
Also `GET /companies/:id/logo` → `serveCompanyLogo`, which is a file-serving route, not a
page (it probes for a fixed set of extensions under `storage/uploads/companies/`).
Task 15: `POST /companies/:id/review` → `reviewController.saveReview` (create or edit the
viewer's review) and `POST /companies/:id/review/delete` → `deleteReview`, both
`requireAuth`, both one transaction that also refreshes the company's cached rating
(`docs/TRANSACTIONS.md` §15).
**Data:** the company (incl. `rating_count`), its active policies joined to their types, a
deduplicated list of coverage types for the "At a glance" summary, the 20 newest visible
reviews (first name + last initial), and — for a logged-in customer — their own review
(hidden or not) and whether they're eligible to write one (bought ≥1 policy from this
company). Built by `loadCompanyDetail()`, which `saveReview` reuses to re-render the page
with field errors on a 400.
**Partials:** `policy-card` (`showCompany: false`, since every card here is already this
one company).
**Notes:** the reviews section opens with a summary — the average, its stars, the count,
and a 5→1 bar per star level. The review card has four states — guest (log-in link), admin
(link to moderation), customer who never bought from this company (explanation, no form),
eligible customer (5-star radio picker + optional comment). Once saved, the customer's own
review shows read-only with Edit / Delete. Saving and deleting go through `fetch()` and swap
in only the rating badge, the rating lines and the reviews section — no page reload, no
scroll jump; without JavaScript the forms submit normally. Only reviews with a comment are
listed; stars-only ratings count toward the average but aren't shown as entries.

### Policy browse — `views/policy-browse.ejs`
**Route:** `GET /policies` (`routes/policies.js`) → `policyController.listPolicies`.
**Data:** a paginated (6 per page) list, filtered by free-text search, type, a price range
(bounded by hardcoded min/max drawn from the real seeded price range, not a live query),
coverage-amount buckets, minimum company rating, and duration buckets — the count query
and the page query share one `WHERE` builder, so they can never disagree about how many
results there are.
**Partials:** `policy-card`.

### Policy detail — `views/policy-detail.ejs`
**Route:** `GET /policies/:id` (`routes/policies.js`) → `policyController.policyDetail`.
`hideFooter: true`.
**Data:** the policy with its type and company, its covered/not-covered feature list, and
the calculator's risk-input options for this policy's type — narrowed to fit this specific
policy's own duration range, since one type's full duration ladder can exceed what one
particular policy allows.
**Partials:** none — self-contained.
**Notes:** the price shown while adjusting the calculator is computed **client-side**,
through the exact same `shared/pricing.js` module the server uses, purely for instant
feedback — the "Buy" button is a plain GET form that carries the selected term/inputs to
`/payment` with no JavaScript required, and the server always recomputes the price itself
rather than trusting anything the client displayed.

### Compare — `views/compare.ejs`
**Route:** `GET /compare?ids=1,2,3` (`routes/compare.js`) → `compareController.compareView`.
**Data:** up to 3 policies (ids parsed, deduplicated, and capped), a row-by-row comparison
of price/coverage/features with the better cell in each row highlighted (never on a tie),
and a "recommended" index computed as which policy won the most rows *within this specific
comparison* — recalculated fresh if the set of compared policies changes. Comparing across
different policy types is not offered; the set is pruned to the first policy's type.
**Partials:** none — renders its own table.
**Notes:** this recommendation is scoped entirely to the current comparison and claims
nothing about a policy on its own — the schema has no column that would justify a
standalone "best policy" claim. The selection itself lives in the browser's `localStorage`
(`public/js/compareSelection.js`), not the session: "Compare +" on a policy card or the
policy page adds/removes without a reload, while the × on a compared policy rewrites
`?ids=` and loads the page again — the table and its "best" cells are server-computed, so
they are never rebuilt in the browser.

## Auth

### Login — `views/login.ejs`
**Routes:** `GET /login` (`routes/pages.js`, guest-only — an already-logged-in session is
redirected to `/dashboard` before the form ever renders) and `POST /login`
(`routes/auth.js`) → `authController.login`, which re-renders this same view with an
error on failure.
**Partials:** none.
**Notes:** login always runs `bcrypt.compare`, even for an email that doesn't exist (against
a throwaway hash of the same cost factor), so the response time can't be used to tell
whether an address is registered — see `docs/SECURITY.md`.

### Register — `views/register.ejs`
**Routes:** `GET /register` + `POST /register` (guest-only guard on both), handled by
`authController.register`.
**Partials:** none.
**Notes:** `role` is a SQL literal in the `INSERT`, never read from the request body — a
submitted `role=admin` has no effect. Email is intentionally not normalized (that would
rewrite what a customer typed, e.g. stripping Gmail's dots/`+tags`) — a race between two
simultaneous registrations of the same address is instead caught by the `email` column's
own `UNIQUE` constraint.

### Privacy policy — `views/privacy-policy.ejs`
**Route:** `GET /privacy-policy` (`routes/pages.js`, inline handler, no dedicated
controller).
**Data:** none from the database — the "last updated" date is a literal string in the
route.
**Notes:** the one page in the app that's still a static page rather than backed by any
table; the footer's other links (Terms, About, Contact) all point here too, since there's
no dedicated content for them.

## Purchase

### Checkout — `views/payment.ejs`
**Routes:** `GET /payment?policyId=...` (`routes/purchase.js`) →
`purchaseController.checkoutView`; `POST /purchase` → `submitPurchase`, which re-renders
this same view with field errors on a validation failure. `hideFooter: true`.
**Data:** the policy, a quote re-priced entirely server-side from the query/body inputs
(never a price the client submitted), an order summary, and the account's saved billing
fields to prefill the form.
**Partials:** none.
**Notes:** this is the transaction the whole ticket is graded on — `submitPurchase` writes
billing details, the `purchased_policy` row (plus its reference, in a second statement),
the `payment` row, and the `notification` row as one atomic unit. The simulated gateway
"authorization" delay runs **before** the transaction opens, so that slow I/O never holds
a row lock. See `docs/TRANSACTIONS.md`.

### Confirmation — `views/confirmation.ejs`
**Route:** `GET /purchase/:id/confirmation` (`routes/purchase.js`) →
`purchaseController.confirmationView`. `hideFooter: true`.
**Data:** the purchase and specifically its *first* payment (a policy can accumulate more
than one payment over its life, so this is not "any payment").
**Notes:** no email is sent; the on-screen reference number is the customer's only record
of the purchase. Ownership is enforced by `user_id = ?` in the query itself.

## Customer account

### Dashboard — `views/dashboard.ejs`
**Route:** `GET /dashboard` (`routes/dashboard.js`, requires login) →
`dashboardController.dashboard`.
**Data:** live stat tiles (active policy count, sum of completed payments, approved claim
count), plus short previews of policies, notifications, claims, and payments — each
preview reuses the exact same query/view-model shape as its own full page
(`/my-policies`, `/notifications`, `/claims`, `/payments`) rather than a bespoke shape
just for the dashboard.
**Partials:** `my-policy-card` (`compact: true`).
**Notes:** every stat tile is a real query, not a placeholder number.

### My policies — `views/my-policies.ejs`
**Route:** `GET /my-policies` (requires login) → `myPolicyController.listMyPolicies`.
**Data:** every policy the customer owns (unpaginated), filterable by search and status.
**Partials:** `my-policy-card` (`compact: false`).
**Notes:** cancelling a policy does not immediately flip its status off "active" — a
customer who already paid through a certain date keeps coverage (and the "Active" label)
until that date, then the policy simply doesn't renew.

### Purchased policy detail — `views/purchased-policy.ejs`
**Route:** `GET /my-policies/:id` (requires login) → `myPolicyController.myPolicyDetail`.
(Cancellation is `POST /my-policies/:id/cancel` → `cancelPolicy` — no view of its own, it
redirects back here.)
**Data:** the purchase, its coverage (shown without the catalog's `is_active` filter —
owning a policy outlives whether it's still for sale), full payment history and the
instalment-plan math, and a live count of claims filed against this specific policy.
**Notes:** the "Pay next instalment" button only shows when a payment is both due at all
**and** due soon — an instalment that technically exists but isn't due yet stays hidden
rather than inviting an early payment nobody asked for.

### Instalment payment — `views/instalment-payment.ejs`
**Routes:** `GET /my-policies/:id/pay` → `instalmentCheckout`; `POST` → `submitInstalment`
(re-renders on failure). `hideFooter: true`.
**Data:** the policy and the current instalment's amount, number, and due date.
**Notes:** the due date the form was rendered with rides as a hidden field and doubles as
a version token — if it no longer matches the row's actual `next_payment_date` by the time
the POST arrives, the server rejects it. Paired with a `SELECT ... FOR UPDATE` lock, this
is what stops a double-click or two open tabs from charging the same instalment twice.

## Claims

### Choose a policy — `views/claim-select-policy.ejs`
**Route:** `GET /claims/new` (requires login) → `claimController.selectClaimPolicy`.
**Data:** the customer's currently-active policies only — a lapsed or cancelled policy
isn't offered here, since a claim against one would only be rejected on the next step.
**Notes:** step 1 of filing a claim; each policy card is itself the click target.

### Submit / edit a claim — `views/submit-claim.ejs`
**Routes:** create mode is `GET /claims/new/:policyId` → `newClaimForm`, submitted by
`POST /claims` → `submitClaim`; edit mode is `GET /claims/:id/edit` → `editClaimForm`,
submitted by `POST /claims/:id/edit` → `updateClaim`. One template branches on a `mode`
local rather than being two near-duplicate files. File uploads are handled by a wrapper
around multer that turns a rejected upload (too many files, one too large) into the same
kind of friendly re-render as any other validation failure, instead of a generic error page.
**Data:** the related policy, a static "documents to include" checklist, the document-count
and estimated-amount limits (so the client-side check can't drift from the server's), and
— in edit mode — the claim's current fields and its existing documents.
**Partials:** `claim-delete`, edit mode only, when the claim is still in an editable state.
**Notes:** a claim can be saved as an incomplete draft (date and description may be
blank) but never a completely empty one — at least one field or a file must be present. A
claim can only be edited while it's still `draft` or `submitted`; that check is
re-verified **atomically inside the `UPDATE`'s own `WHERE` clause**, not by a separate
read beforehand, so a concurrent admin status change can't slip an edit through in the
gap. Losing that race redirects to the claim's detail page with a one-time explanation
rather than silently discarding what was typed. The form's CSRF token travels in the
POST action's query string rather than a hidden field, because csurf can't read a
multipart body before multer has parsed it.

### My claims — `views/claims-list.ejs`
**Route:** `GET /claims` (requires login) → `claimController.listClaims`.
**Data:** the customer's own claims, including drafts (unlike the admin queue, which never
sees a draft), filterable by search/status and optionally narrowed to one policy.
**Notes:** a withdrawn claim disappears from this list the moment it's deleted, even
though the row itself is kept (see `docs/ERD.md`'s `claim` table).

### Claim detail — `views/claim-detail.ejs`
**Route:** `GET /claims/:id` (requires login) → `claimController.claimDetail`. Also where
`POST /admin/claims/:id/status` redirects back to after an admin changes the status.
**Data:** the claim, its related-policy summary, its uploaded documents (with an actual
image thumbnail for any file whose verified content type is an image — see
`docs/SECURITY.md`), and — for an admin viewer only — the submitting customer's contact
details.
**Partials:** `claim-delete`, only when the viewer owns the claim and it's still editable.
**Notes:** ownership and admin access are both checked in the query's own `WHERE`, and a
soft-deleted claim returns 404 for absolutely everyone, admin included — there is no
special admin view into a withdrawn claim's content.

### Notifications — `views/notifications.ejs`
**Route:** `GET /notifications` (requires login) → `notificationController.listNotifications`.
Related: `POST /notifications/:id/read` (returns 204 for an AJAX request instead of
redirecting, so marking one read from the dashboard doesn't reset scroll position) and
`GET /api/notifications/unread-count`, the JSON endpoint the nav bell polls.
**Data:** a paginated (10 per page) list, each row resolved to its actual sentence in the
viewer's current locale at read time (see `docs/I18N.md`), excluding any notification
whose underlying purchase no longer exists.
**Notes:** the "still resolvable" filter is applied in SQL, so the page count can never
disagree with what's actually shown.

### Payments — `views/payments.ejs`
**Route:** `GET /payments` (requires login) → `paymentController.listPayments`.
**Data:** every payment across every policy the customer owns, unpaginated, filterable by
search/status.
**Notes:** deliberately unpaginated, matching `/claims` and `/my-policies` rather than
`/notifications`'s paginated convention.

### Profile — `views/profile.ejs`
**Route:** `GET /profile` (requires login) → `profileController.showProfile`. Three
independent forms, each its own POST: `POST /profile` (basic info), `POST
/profile/password`, `POST /profile/notifications` — each re-renders this same page on its
own failure. Task 16 adds the profile picture in the hero: `POST /profile/avatar`
(multipart upload/replace) and `POST /profile/avatar/delete` → `avatarController`; a rejected
file re-renders this page with a message under the links. The picture itself is served
by the public `GET /users/:id/avatar`. The edit badge on the picture opens a Change / Remove
menu (or, with no picture, the file picker). Saving a new picture and removing one are
confirmed in modals — native `<dialog>`s opened by `public/js/pages/profile.js`.
**Data:** account fields, billing fields, the resolved on/off state of every
notification-preference toggle, and the profile picture's URL (or the initial).
**Notes:** a failure on any one of the three forms reloads all fresh data from the
database rather than trusting stale values, so the other two cards never show a
half-submitted echo of what was just posted. A successful profile save updates the
session's own copy of the user's name/email immediately, so the nav's avatar reflects it
without needing to log in again.

## Admin

### Admin dashboard — `views/admin-dashboard.ejs`
**Route:** `GET /admin` (requires admin) → `adminController.adminDashboard`.
**Data:** four live counts/sums — total users, active policies, pending (submitted or
reviewing, non-deleted) claims, and total completed-payment revenue.
**Partials:** `admin-tabs`.
**Notes:** two of the four tiles link straight into the filtered list they summarize.

### Admin users — `views/admin-users.ejs`
**Route:** `GET /admin/users` → `adminController.adminUsersList`; `POST
/admin/users/:id` → `updateUserAccount`, which re-renders this same filtered list with an
inline error if the request is rejected.
**Data:** every user, filterable by role/search, with the logged-in admin's own row
flagged separately, and each user's profile picture URL or initial (Task 16) — shown in
front of the name, inside the Name column so the table keeps its 5 columns.
**Partials:** `admin-tabs`.
**Notes:** an admin is blocked server-side, not merely by a disabled control in the UI,
from changing their own role or active status — a client that ignores the disabled
attribute still gets refused.

### Admin companies — `views/admin-companies.ejs`
**Route:** `GET /admin/companies` → `adminController.adminCompaniesList`.
**Data:** every company, searchable across all three locale name columns, with its
computed rating and review count.
**Partials:** `admin-tabs`.

### Admin company edit — `views/admin-company-edit.ejs`
**Routes:** `GET /admin/companies/:id/edit` → `adminCompanyEditForm`; `POST
/admin/companies/:id` → `updateCompany` (logo upload wrapped the same way claim uploads
are, so a rejected file re-renders the form rather than erroring generically).
Task 15: `POST /admin/reviews/:id/visibility` → `reviewController.toggleReviewVisibility`
(hide/unhide one review, recomputing the rating in the same transaction).
**Data:** the company's editable fields and whether it currently has a logo; its rating and
review count (read-only — computed from reviews, not an input); every review of the company,
hidden ones included, for moderation.
**Partials:** `admin-tabs`.
**Notes:** a new logo's real file type is verified by its bytes, never the client's
claimed MIME type; the file is always saved under a deterministic `<company id>.<ext>`
name so the public logo URL never changes across a re-upload, and the old file (if the
extension changed) is cleaned up after the database row commits, not before.

### Admin claims — `views/admin-claims.ejs`
**Route:** `GET /admin/claims` (requires admin) → `claimController.adminClaimsList`.
`POST /admin/claims/:id/status` → `updateClaimStatus`.
**Data:** every non-draft claim (drafts are the customer's own unfinished work and never
reach this queue), filterable by status or a dedicated "Deleted" view, with the submitting
customer's name joined in.
**Partials:** `admin-tabs`.
**Notes:** a customer is only notified of a status change when the status *actually*
changes — compared against the row's real current value, not a stale hidden form field —
so resaving a note without touching the status dropdown stays silent.

## Errors

### 404 — `views/not-found.ejs`
No route of its own — `notFoundHandler` (`middleware/errorHandlers.js`) catches anything
no router matched. `hideFooter: true`.
**Notes:** deliberately minimal — a code, a heading, no action buttons, since the nav
above it already reaches every section of the site.

### 500 — `views/error-page.ejs`
No route of its own — `errorHandler` catches anything passed to `next(err)` anywhere in
the app. `hideFooter: true`.
**Notes:** an expired CSRF token is special-cased before this page is ever reached: a
forged `/logout` just completes anyway, and a stale login/register form re-renders itself
with a fresh token instead of landing here. Everything else renders through this page with
a generic message in production and the real error message otherwise — never a raw stack
trace or SQL error — see `docs/SECURITY.md`.
