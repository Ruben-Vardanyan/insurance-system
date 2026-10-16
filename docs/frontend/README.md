# InsureNow — frontend only

A self-contained, backend-free version of InsureNow (Task 14). Open `index.html` by
double-clicking it — no server, no database, no build step. Everything is plain HTML, CSS and
vanilla JS, and works from `file://`.

It is based on `docs/wireframes/` but behaves like a real site: real policy pages, a working
premium calculator and compare tool, login/logout, buying a policy, a profile that saves,
company reviews, and three languages. `docs/wireframes/` and the Node/MySQL app are not
touched by it. It shows every user flow of the live app — the ones that need a backend
(claims, payments, notifications, admin tables) as sample pages — ready to be wired to the
Express routes next semester.

## Try it

| Account | Email | Password |
|---|---|---|
| Customer — Ruben Vardanyan | `user@user.com` | `root` |
| Admin — Tigran Adminyan | `admin@admin.com` | `root123456` |

Ruben is the live seed's customer #1: he owns two policies (Ararat Insurance, Cascade Life),
has reviewed both companies, and has a profile picture. You can also register a new customer
account — it starts with no picture, no billing details and no purchases (the sample account
pages still show the sample data).

Everything the site remembers lives in `localStorage` under `insurenow.*` (passwords as
plain text — acceptable only because this demo has no backend). The role is never read from a
form. **To reset the demo**, clear the site's local storage (DevTools → Application → Local
Storage → Clear, or `localStorage.clear()` in the console).

| Key | What |
|---|---|
| `insurenow.session` | who is logged in |
| `insurenow.users` | accounts created on the Sign-Up page |
| `insurenow.profiles` | the user's own Profile edits (name, contact, billing, password, notification preferences, picture), saved over the account |
| `insurenow.purchases` | policies bought here (only a card's first and last four digits are kept) |
| `insurenow.compareSelection` | the compare list (max 3, one policy type) |
| `insurenow.readNotifications` | the sample notifications marked as read |
| `insurenow.locale` | `am` / `en` / `ru` |

The admin link and the `admin-*.html` pages are visible only to the admin. Pages that need a
login redirect guests to `login.html` (and back afterwards).

## What is live, what is sample

**Live** — works and, where it says so, is saved:

| Flow | Pages |
|---|---|
| Browse + filters (search, type, price, coverage, company rating ★ 3+ / 4+ / 4.5+, duration) | `policy-browse.html` |
| 12 policies with a per-type premium calculator | `policy.html?slug=...` |
| 5 companies, the company list, and each company's **customer reviews** (Task 15) | `company-list.html`, `company.html?slug=...` |
| Compare (max 3, same type) — saved | `compare.html` |
| Register, log in, log out, role gate — saved | `register.html`, `login.html` |
| **Buying a policy**: Buy → checkout (re-priced from the calculator selection, card + billing validation, billing pre-filled from the profile, simulated authorisation) → receipt — saved | `payment.html`, `confirmation.html?id=` |
| **Profile** (the user's own data): basic information, change password, notification preferences, and the **profile picture** (Task 16) — saved | `profile.html` |
| am / en / ru switcher — saved | every page |

**Sample** — the live app's pages with its seed data, rendered in the current language. Their
controls still work on the sample rows, so each flow can be shown — the **search box and
status / role chips** filter the list (from the URL, `?q=&status=`, like the live pages, with
the live "no matches" message), **Mark as read** fades a notification and counts the bell
down (remembered), a claim's **Delete** opens the live "Delete this claim?" bar whose
**Yes, delete** returns to My Claims, and a policy's **Cancel Policy** opens "Cancel this
policy?" whose **Yes, cancel** shows the cancelled state on the page — but nothing that needs the backend's tables and
transactions is saved:

| Flow | Pages |
|---|---|
| Dashboard | `dashboard.html` |
| My policies → one policy (payment history, cancel) → pay the next instalment | `my-policies.html`, `purchased-policy.html`, `instalment-payment.html` |
| Payments | `payments.html` |
| Claims: choose a policy → submit / save draft → list → detail → edit / delete (the claim form's file picker works like the live one — pick or drop files, image thumbnails, Remove, at most 10, wrong types refused — but nothing is uploaded) | `claim-select-policy.html`, `submit-claim.html`, `claims-list.html`, `claim-detail.html` (submitted), `claim-detail-approved.html` (approved: locked, with the admin's note), `claim-edit.html` |
| Notifications | `notifications.html` |
| Admin: dashboard, users (role / active), companies, company edit (logo, read-only rating, review moderation), claims queue, claim review | `admin-*.html`, `claim-detail.html` as admin |

Where a sample page shows the demo customer (admin users, admin claims, the claim's
submitter, the review moderation table), his name, email and picture are read from his
account — so his own Profile edits show there too.

### Ratings and reviews (Task 15)

A company's rating is the average of its customers' 1–5 star reviews, `ROUND(AVG(stars), 1)`,
shown with the review count — no longer a typed-in 0–10 number. `js/data.js` holds the live
seed's reviews and the ratings they give (Ararat 4.7 from 3, Cascade 4.3 from 3, Shield 4.0
from 1, VitaSecure 3.5 from 2, ProGuard 3.0 from 1). Every "Company · ★ x.x" line links to the
company page.

The company page's review card follows who is looking, as on the live site:

| Viewer | Card |
|---|---|
| Guest | "Bought a policy from this company? Log in to rate it." |
| Admin | a link to the moderation table |
| Customer who bought from the company (Ruben: Ararat, Cascade; or anyone after a purchase here) | the 1–5 star form, or their own review read-only with **Edit** / **Delete** |
| Any other customer | "You can rate this company once you have bought a policy from it." |

Saving, editing or deleting a review updates the page — the badge, the summary and its bars,
every "★" line — exactly as the live page does without a reload, but it is not stored: a
reload shows the seed's reviews again (reviews are the company's data, not the user's).

### Profile picture (Task 16)

The edit badge on the picture opens **Change picture** / **Remove picture** (or the file picker
when there is no picture). A picked file is checked by its bytes — JPG, PNG, GIF or WebP, at
most 2 MB, with the live app's messages — shown in a preview modal, and on **Save picture**
re-encoded in the browser to a 256×256 WebP (a canvas centre-crop: the job sharp does on the
server, which also drops the photo's camera and GPS data). **Remove** asks first. The
picture shows in the nav, the profile, next to the user's reviews and on the admin users list.

## User flows — demo script

**The six main user flows** — buying and paying for a policy, comparing policies, leaving a
review, submitting a claim with documents, following claim statuses, and notifications — are
defined step by step, with a diagram each, in [`USER_FLOWS.md`](USER_FLOWS.md).

Below, a walkthrough of every flow (those six plus sign-up, profile and admin), in the order a
lecturer would follow it.

1. **Guest** — open `index.html`. Top companies and policies; switch the language (top right).
   Open **Companies** → a company → its policies and **Customer Reviews** (summary with 5→1
   bars, the list, "Log in to rate it").
2. **Browse** — **Policies**: filter by type, price, coverage, **★ 4.5+**, duration; paginate.
   Open a policy → change the calculator inputs → the price updates. **Compare +** on up to 3
   policies of one type → **Compare** (the better cell in each row highlighted).
3. **Sign up** — **Sign Up** → a new account → the dashboard. The new account has no picture
   or billing details yet, and can review a company only after buying from it.
4. **Log in** as `user@user.com` / `root` (Ruben).
5. **Buy** — a policy page → **Buy Policy** → checkout pre-filled with Ruben's billing details →
   test card `4242 4242 4242 4242`, any future expiry, any CVV → **Pay** → the receipt with its
   `INS-…` reference.
6. **My account (sample)** — avatar menu → **My Policies** → a policy (payment history,
   **Cancel Policy**, **Pay now** → the instalment checkout); **My Payments**; the bell →
   **Notifications**; **New Claim** → choose a policy → the claim form (draft / submit) →
   **My Claims** → a claim (documents, Edit / Delete).
7. **Profile** — avatar menu → **Profile**: change the name or city → **Save Changes** (the
   heading and the nav avatar follow); a wrong current password → the error; **Change Password** for real; toggle a
   notification preference → **Save Preferences**; the picture badge → **Remove picture** →
   confirm → the initial; the badge again → upload a photo → preview → **Save picture**. Reload:
   everything is kept. Log out and back in with the new password.
8. **Review a company** — **Companies → Ararat Insurance** → "Your review" → **Edit Review** →
   3 stars → **Update Review**: the rating drops from 4.7 to 4.0 on the page. **Delete
   Review** → 4.5 and the empty form. Then **Shield Armenia** → "You can rate this company
   once you have bought a policy from it."
9. **Admin** — log in as `admin@admin.com` / `root123456` → **Administration**: dashboard,
   **Users** (Ruben with his picture; the admin's own row can't be changed), **Companies**
   (rating + review count) → **Edit** (read-only rating, **Customer Reviews** moderation with
   Hide / Unhide), **Claims** → a claim → the **Admin Review** card (status + note).
   On any company page the admin sees "Moderate reviews" instead of the form.

**Possible next flows** (not in the live app either, so not shown): forgot password / reset by
email, sending the contact form, and email receipts.

## Layout

```
index.html, *.html          top-level pages (policy.html and company.html render any policy or company from ?slug=)
css/                        base.css + css/pages/*.css (from the wireframes / live app)
js/data.js                  seed data (from docs/db/seed_data.sql): catalogue, ratings, reviews, demo accounts
logos/                      one SVG logo per company (frontend-only; the seed's logo_url is NULL)
avatars/                    profile pictures of the seeded accounts (256×256 WebP)
js/pricing.js               copy of shared/pricing.js — same formulas as the real app
js/calc-config.js           copy of utils/calculatorConfig.js — risk inputs, defaults, duration labels
js/purchase-dates.js        copy of utils/purchaseDates.js — start/end/next-payment dates
js/store.js  guard.js       localStorage wrapper (auth, profile, compare, purchases, read notifications), auth/role guards
js/list-filter.js           search + filter chips on the sample list pages
js/notifications-read.js    "Mark as read" on notifications.html and the dashboard
js/i18n.js                  t(), data-i18n hooks, number/date formatting
js/layout.js                injects topbar (with the profile picture), drawer and footer on every page
js/cards.js  sample.js      shared card renderers and the "Company · ★" link, sample-data localiser
js/card-form.js             card number formatting, network detection, Luhn check
js/pages/*.js               scripts for pages that have behaviour (the sample ones need none)
locales/*.js                translations, one file per language (window.I18N.<code>)
```

**Next semester:** `js/store.js` is the only file that knows the data lives in the browser.
Its `Auth`, `Profile` and `Purchases` functions each stand in for one live route
(`Profile.update` → `POST /profile`, `Profile.changePassword` → `POST /profile/password`,
`Profile.setAvatar` → `POST /profile/avatar`, `Purchases.add` → `POST /purchase`, …) and return
the same validation keys, so connecting the backend means replacing their bodies with
`fetch()` calls — the pages stay as they are.

## Translations

Pages load `locales/{am,en,ru}.js` (each sets `window.I18N.<code>`) with a `<script>` tag, because
`fetch()` of a `.json` file is blocked on `file://`. Edit those files directly. They carry every
key of the live app's `locales/*.json`, plus `profile.saved` / `profile.passwordChanged` for the
demo's save confirmations.

Markup hooks: `data-i18n="group.key"`, `data-i18n-attr="placeholder:group.key"`,
`data-i18n-params='{"count":3}'` with `{{token}}` placeholders. Armenian is the default and the
fallback.

## Premium calculator

`js/pricing.js` is the real app's formula: `base_price × durationFactor × risk factors`, a 9%
discount for annual payment (none for Travel), per-period amount rounded to the whole dram. Inputs per
type: Auto (vehicle age), Health (age, chronic conditions), Life (age, smoker), Property
(building age, security system), Travel (age, days).

## Notes

- Texts left in English on purpose: the brand name, card/file-format names, and sample
  names, emails and claim numbers. Review comments stay in the customer's own words
  (Armenian), as in the live app.
- Currency is shown as `֏` everywhere.
