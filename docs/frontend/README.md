# InsureNow — frontend only

A self-contained, backend-free version of InsureNow (Task 14). Open `index.html` by
double-clicking it — no server, no database, no build step. Everything is plain HTML, CSS and
vanilla JS, and works from `file://`.

It is based on `docs/wireframes/` but behaves like a real site: real policy pages, a working
premium calculator and compare tool, login/logout, and three languages. `docs/wireframes/`
and the Node/MySQL app are not touched by it.

## Try it

| Account | Email | Password |
|---|---|---|
| Customer | `user@user.com` | `root` |
| Customer | `ruben.vardanyan1.y@gmail.com` | `root123456` |
| Admin | `admin@admin.com` | `root123456` |

You can also register a new customer account. Accounts and the session live in
`localStorage` (passwords are stored as plain text — acceptable only because this demo has
no backend). The role is never read from a form.

Purchases are saved there too (`insurenow.purchases`), along with the billing details last
used at checkout (`insurenow.billing`, pre-filled next time). Like the live app, only a card's
first and last four digits are kept, and a receipt is read back as saved — never re-priced.
New purchases are not yet listed on the (static) dashboard or My Policies pages.

The admin link and the `admin-*.html` pages are visible only to the admin. Pages that need a
login redirect guests to `login.html`.

## What is real, what is static

| Real (works) | Static (wireframe sample data) |
|---|---|
| Browse + filters (`policy-browse.html`) | Instalment payment |
| Buying a policy: the policy page's Buy button → `payment.html` (re-priced from the calculator selection, card + billing validation, simulated authorisation) → `confirmation.html?id=` receipt | |
| 12 policies (`policy.html?slug=...`) with a per-type premium calculator | Dashboard, my policies, purchased policy, payments |
| 5 companies (`company.html?slug=...`), company list | Notifications, profile |
| Compare (max 3, same type, saved in `localStorage`) | Claims: select policy, submit, list, detail, edit |
| Login, register, logout, role gate | All `admin-*.html` pages |
| am / en / ru switcher (remembered) | |
| Card number grouping + brand detection on the payment forms | |

Static pages show sample data localised through `js/sample.js`; nothing they do is saved.

## Layout

```
index.html, *.html          top-level pages (policy.html and company.html render any policy or company from ?slug=)
css/                        base.css + css/pages/*.css (from the wireframes)
js/data.js                  seed data (from docs/db/seed_data.sql), plus a `logo` path per company
logos/                      one SVG logo per company (frontend-only; the seed's logo_url is NULL)
js/pricing.js               copy of shared/pricing.js — same formulas as the real app
js/calc-config.js           copy of utils/calculatorConfig.js — risk inputs, defaults, duration labels
js/purchase-dates.js        copy of utils/purchaseDates.js — start/end/next-payment dates
js/store.js  guard.js       localStorage wrapper (auth, compare, purchases), auth/role guards
js/i18n.js                  t(), data-i18n hooks, number/date formatting
js/layout.js                injects topbar, drawer and footer on every page
js/cards.js  sample.js      shared card renderers, sample-data localiser
js/card-form.js             card number formatting, network detection, Luhn check
js/pages/*.js               scripts for pages that have behaviour (the static ones need none)
locales/*.js                translations, one file per language (window.I18N.<code>)
```

## Translations

Pages load `locales/{am,en,ru}.js` (each sets `window.I18N.<code>`) with a `<script>` tag, because
`fetch()` of a `.json` file is blocked on `file://`. Edit those files directly.

Markup hooks: `data-i18n="group.key"`, `data-i18n-attr="placeholder:group.key"`,
`data-i18n-params='{"count":3}'` with `{{token}}` placeholders. Armenian is the default and the
fallback.

## Premium calculator

`js/pricing.js` is the real app's formula: `base_price × durationFactor × risk factors`, a 9%
discount for annual payment (none for Travel), per-period amount rounded to 10 ֏. Inputs per
type: Auto (vehicle age), Health (age, chronic conditions), Life (age, smoker), Property
(building age, security system), Travel (age, days).

## Notes

- Texts left in English on purpose: the brand name, card/file-format names, and sample
  names, emails and claim numbers.
- Currency is shown as `֏` everywhere.
