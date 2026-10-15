# InsureNow — Wireframes v2

Rebuilt from the updated Figma screens. Open `index.html` in a browser and click through —
all top-nav, footer and cross-page links are wired.

## Structure

```
index.html            ← Home
*.html                ← 56 other pages, flat (no subfolder — simpler paths)
css/base.css          ← Design tokens + every shared component
css/pages/*.css       ← Page-specific layout only (none for pages built purely from base.css)
js/main.js            ← Menus, chips, toggles, password show/hide, custom selects
js/pages/*.js         ← One stub per page with TODOs for the real logic
logos/                ← One SVG logo per company (the same files docs/frontend uses)
avatars/              ← Sample profile pictures (256×256 WebP, like the app stores them)
```

Shared components (nav, footer, buttons, cards, badges, forms, key-value rows, info
boxes, file rows) all live in `base.css`. Page CSS files only handle that page's grid.
Change a button once and it changes everywhere.

## Kept in sync with the build

These files are the visual reference the app is built against (see `CLAUDE.md`), so when a
build session changes a page's design the reference is updated to match. Otherwise the next
task "matches the wireframe" and reintroduces something already removed.

### Task 5.1 — Companies

| Page | Change |
|---|---|
| **all pages** | ⭐ **Top Pick badge removed** — nothing in the schema ranks one policy above another, so the badge was editorial either way (decision D2 in `docs/BUILD_PLAN.md`). The `.top-pick` rule is gone from `base.css` too. |
| `company-list.html` | Company cards show an **initial tile**, not an emoji — `insurance_company.logo_url` is NULL for every seeded row and iconography is code-side (D1). **"Since 1998" removed** — no `founded_year` column exists (D3). Search row is a real `<form>`; type chips are `<a>` links, because filtering is navigation. Now shows the **5 seeded companies** rather than 9 repeated placeholders. |
| `company-detail.html` | **"At a glance" sidebar dropped** — all three rows restated the hero above it; the policy grid takes the full width. Heading is just **"Policies"** (the company name is in the `<h1>`). Policy cards rebuilt: type pill on its own line, **two stats** not three, price above two equal-width buttons. |
| `css/base.css` | `+ .co-empty` (shared empty state), `+ .logo-tile img`, `- .top-pick`. |
| `css/pages/company-*.css` | Card grids are **flex, not grid** — `justify-content: center` centres a partial last row, which grid needed per-card `nth-child` arithmetic to fake. |

### Task 5.2 — Home page

| Page | Change |
|---|---|
| `index.html` | Rebuilt from the live page. **Five policy cards, one per insurance type** (cheapest of each — decision D8), replacing four hand-picked placeholders; they now use the same two-stat card as the company pages, so **"Claim Response" and `AMD/mo.` are gone here too** (D6, D7). Company cards are the shared card: initial tile, no **"Since 1998"** (D3), and each links to its detail page. The five type tiles are real links. The hero `<h1>`'s hard `<br/>` was dropped — it breaks in a place that only reads correctly in English. |
| | The three hero stats (**50+ / 200+ / 98%**) are unchanged and stay **marketing copy, not data** (D9). A real `COUNT(*)` would read "5 Insurance Companies". |
| `css/base.css` | Gained a **shared catalog cards** section: `.company-card`/`.cc-*`, `.policy-card`/`.pc-*` and both grids moved here from the three page stylesheets, which had already drifted apart (D10). `.co-policy-grid` was renamed `.policy-grid`. |
| `css/pages/home.css` | Card and grid rules deleted — they live in `base.css` now. Only the hero, bands, type tiles and section headings remain. |
| `css/pages/company-list.css`, `css/pages/company-detail.css` | Same deletion; both keep only their page-specific rules. |

### Task 5.3 — Policy browse

| Page | Change |
|---|---|
| `policy-browse.html` | Rebuilt from the live page. Cards are now the **shared two-stat card** — "Claim Response" and `AMD/mo.` are gone here too (D6, D7), and `css/pages/policy-browse.css` no longer carries its own copy of the card rules (nor the TEMPORARY block that pinned them). **Six cards, two per row** (D12, D15), showing the six cheapest of the 12 seeded policies. Pager is **real pages, no "…"** (D18). |
| | **Company filter removed** (D17) — companies are still on every card and still matched by the search box, so the checkbox list was a third route to the same thing in the most crowded column. |
| | **Price filter rebuilt** (D11, D14): two typeable number inputs **plus a dual-handle slider**, bounded by the real seeded `base_price` range **8,000–120,000 AMD**. Heading is **"Price Range"**, not "Monthly Premium" — D7 made `base_price` an annual figure, so the old label was wrong here too. Only the number inputs submit; the range inputs carry no `name`. |
| | **Rating and Duration gained the per-group "Clear"** the Figma only drew on Company/Price/Coverage. Rating options are **links, not submit buttons** (D16) — as `<button name="minRating">` the value only rode along when that button was the submitter, so submitting the form any other way silently dropped the filter. |
| | Filter panel **collapses behind a toggle below 1020px** (the Figma has no mobile design for the left rail), and **"Filter"/"Clear" sit in a sticky footer** inside the panel. Note the sticky only takes effect above 1020px: the collapse needs `overflow:hidden`, which establishes a scroll container. |
| `css/base.css` | Hover states the Figma never drew: `+ .btn-search:hover`, `+ .chip:hover`, `+ .chip.active:hover` (dims like `.btn-primary`, since it's the same solid accent fill), plus transitions and a `max-width:500px` tier that shrinks the search button so the input keeps room for its placeholder. |
| `css/pages/policy-browse.css` | Card/grid copies deleted (they live in `base.css`); `+ .filters-wrap`, `.filters-toggle`, `.price-inputs`, `.dual-range*`, `.filters-actions`, and hovers for `.pg`/`.f-clear`/`.rating-btn`. `.rating-btn`/`.pg`/`.chip`/`.f-clear` all gained the underline + box resets a `<button>` gets for free but an `<a>` does not. |
| `js/pages/policy-browse.js` | No longer a stub: mirrors the app's file. Everything except the price control is server-rendered GET, so the only real logic is the dual-range ↔ number-input sync and the mobile panel toggle. |

**Policy detail is now ONE page.** There used to be five near-identical
`policy-detail-{auto,health,life,property,travel}.html` files, each inlining its own ~40KB
copy of the CSS *and its own copy of the pricing formula*. That second formula is what
drifted: months after the processing fee was removed from the product, those pages were
still calculating and displaying a 2,500 AMD fee, because nothing connected them to the
engine. They are deleted; `policy-detail.html` is the single reference, and everything that
linked to a type-specific page now points at it.

It no longer carries a formula at all, and is now **fully static**: the calculator and sidebar
show the figures `shared/pricing.js` produces for the default selection (0–3 years, 1 year,
Monthly), written straight into the markup. No pricing script is loaded, so changing a
control does not re-price; `js/pages/policy-detail.js` was deleted. The same applies to
`policy-detail-logged-in.html`.

The remaining divergences from the live page are deliberate: this page shows Auto Standard
only (the live one renders whichever policy was requested), and it keeps `AMD` rather than
`֏`. Deleted along the way: `css/pages/calculator.css`, whose rules live in
`css/pages/policy-detail.css` now, matching the live stylesheet.

*(Deleted in Task 14, along with `coverage-preview.css` — see below.)*
`policy-detail-preview.html` was left alone — it explored a detail-page note for the "not
stated" coverage case, over `css/pages/coverage-preview.css`, and is a different artefact,
not a sixth copy of this page. It used to pair with `compare-preview.html`; that file is
gone as of Task 7 (see below) and `coverage-preview.css` was trimmed to just the one rule
`policy-detail-preview.html` still needs.

### Task 7 — Compare tool

| Page | Change |
|---|---|
| `compare.html` | Rebuilt from the live page. Fixed a mislabeled Features-section row (a copy/paste "Duration Range" duplicating the real Coverage-section row, now dropped per the Task 7 spec). Removed the fixed column-0 `.col-a` highlight, which shared styling with the computed `.best` highlight and made ties look like column A was winning — `.best` is now the only highlight rule anywhere in the table. Folded in the third coverage state from `compare-preview.html` (now deleted — its ideas live here), but **not its dash**: the schema's three states are ✓ covered / ✕ excluded / no row at all, and the preview rendered that third one as `—`. On a row of ticks a dash reads as missing data rather than as an answer, and to a buyer "excluded" and "never stated" mean the same thing — you are not covered — so both render ✕ and the schema distinction survives as the cell's `title` tooltip. `.cov-na` therefore does not exist; the legend is two entries, not three. Reworked the Pricing section for the current schema/pricing model: **Starting Price**, **Annual Total** and **Annual Plan Discount** replace the stale Monthly Premium / Annual Total / Deductible rows. `deductible` has no column anywhere in the schema, so that row is gone for good. Annual Total came back on request, but is no longer `base_price × 12`: the live page runs the real `shared/pricing.js` engine at each policy's cheapest configuration, so it can never drift from the figure the detail page's calculator quotes, and it renders `—` where a year is not a term the product is sold in (Travel, priced per trip). **Third-party Liability moved out of Coverage and into Features** — it's a `policy_coverage` row like any other (checked/excluded/unstated, with an optional value sub-label), not a distinct numeric column. `.cmp-top`/`.cmp-foot` and the section `colspan`s are no longer hardcoded to a 4-item count — they now render correctly at 1, 2 or 3 selections. Added a real 0-selected empty state (`.cmp-empty`, reusing `.co-empty`) and the table is wrapped in `.table-scroll` so a narrow viewport scrolls it horizontally instead of overflowing. All three real states (3/3 full, 2/3 with the add-tile, 0-selected empty) are shown as real markup in the one file rather than only described. |
| `compare-preview.html` | **Deleted.** Fully superseded by the rebuilt `compare.html` above. |
| `css/pages/compare.css` | Rewritten alongside the HTML: one `.best` highlight rule, `.cov-legend` merged in, `.cmp-empty`, `.table-scroll`, `.cmp-remove`, and `var(--radius)`/`var(--radius-sm)` tokens in place of hardcoded pixel radii. |
| **`compare.html` / `compare.css` — columns now line up** | **Found in the browser after the first rebuild, and the reason the layout was restructured again.** The cards, the comparison rows and the Buy/View buttons were three separate blocks — a flexbox card row, a `<table>`, then a flexbox button row. They could not stay aligned: the table reserves a ~26% row-label column that the flex rows knew nothing about, so every value sat shifted right of the card it belonged to, worsening left to right, and the `.best` borders (which move between columns row to row) made the shift read as scrambled columns. Two layout engines cannot be kept in step by hand. All three are now rows of **one** table (`tr.cmp-picks`, the data rows, `tr.cmp-actions`), so the browser sizes each column once from every row at once and a card is always directly above its own values and its own buttons. |
| **`compare.html` — a policy can be removed from the comparison** | Each card carries a `.cmp-remove` "×". Previously the only un-pick control was the "Compare +" button on the policy's own card, so once the list was full it often could not be emptied at all — the card in question may sit on another page of browse results. |
| `css/pages/coverage-preview.css` | Trimmed to just `.cov-note` (still used by `policy-detail-preview.html`). `.cov-na` (dropped outright, see above), `.cov-legend` and a dead-duplicate `.cmp-table td.best` rule were removed now that `compare.css` carries the real, non-duplicated versions. |
| `js/pages/compare.js` | TODOs updated to describe the finalized contract (ids from the query string, empty/full states, best-cell = lowest price / highest coverage) rather than the original open-ended sketch. |
| `base.css`, `policy-browse.html` | Added a shared "already added" visual state for the **Compare +** button (`.js-compare-toggle.is-added` — distinct from the unrelated `.btn-compare` nav badge class) — previously there was no styling anywhere for a toggled compare button, even though four separate pages each carried their own "wire this in Task 7" TODO for the same unstyled button. Demonstrated once, on a single card in `policy-browse.html`, since the real app wires it as one shared script across every page that uses the policy card partial. |
| `base.css` | Also added `.compare-toast` — one shared, transient message style ("list is full", "different policy type") for the real app's `compareSelection.js` to reuse instead of a blocking `alert()`/`confirm()`. Style reference only; this wireframe set has no live trigger for it. |

## What changed from v1

| Area | Before | Now |
|---|---|---|
| **Sidebar** | Dark sidebar on dashboard / profile / claims | **Removed entirely** — every page uses the same top nav |
| **Nav (public)** | Policies · Compare · Companies · Claims + Log in / Get a Quote | Policies · Companies + `Eng ▾` / **Compare 2/3** / Log In / Sign Up |
| **Nav (logged in)** | — | Dashboard · Policies · Companies + `Eng ▾` / Compare 2/3 / New Claim / avatar → Profile · Log Out |
| **Language control** | — | Custom trigger + menu (not `<select>`), full names in the dropdown |
| **Responsive nav** | — | Burger + right-side drawer below **1024px**; slides in right→left over a dimmed backdrop |
| **Progress steps** | 4-step bar on payment + confirmation | Removed |
| **Login / Register** | Split-panel with blue marketing side | Simple centered card |
| **Register fields** | + confirm password, strength meter | Removed — 5 fields plus terms checkbox |
| **Profile** | Avatar, hero stats, 4 tabs, password card, danger zone | Two cards: Basic Information + Notification Preferences |
| **Currency** | `֏168,000` | `168,000 AMD` |
| **Accent** | `#1B4FFF` | `#1F26E8` (logo `#3B3BFF`) |
| **Footer** | Varied | Privacy · Terms · About · Contact + © 2026, on every page — one line above 1024px, two centred tiers below |
| **Static pages** | `static-pages.html` | `privacy-policy.html` |
| Policy detail | — | Premium Calculator card added at the bottom |
| Browse | Filter chips only | Full left filter rail + pagination |
| Compare | Flat table | Pricing / Coverage / Features sections, "Add a policy" slot |

## Two things to confirm with the design

These looked like they might be copy-paste slips in the Figma rather than intent — I built
them as drawn, but flagged both in the relevant `js/pages/*.js` file:

1. **Profile → Basic Information** subtitle reads *"Provide accurate information about the
   incident."* That's the claim-form copy; it probably shouldn't be on the profile page.
2. **Claim Detail** status boxes (Start Date / End Date / Duration / Max Coverage) describe
   the *policy*, not the claim. A claim would more naturally show incident date, submitted
   date and claim status.

Also worth deciding: **Related Policy on the claim form uses checkboxes**, but a claim
belongs to exactly one `purchased_policy` in the schema. Radio buttons would match the data
model — as drawn, a user could tick both.

## Note for the EJS conversion

The nav and footer are now byte-identical across pages, which makes Task 3 of the build plan
much easier. Two nav partials (logged-out and logged-in) plus one footer partial covers
everything.

Where these pages differ from the live app, and why:

- **No language form.** The live `.lang-switcher` wraps a hidden `POST /lang` form; here
  picking a language only swaps the trigger label, since there is no server.
- **Log Out is an inert `<button>`,** not a `POST /logout` form, for the same reason.
- **`.active` is applied by `js/main.js`** from the current filename. The live app sets it
  server-side from the `activeNav` local, so no page hardcodes the class.

### Claim form — Related Policy (decisions D24/D25)

| Page | Change |
|---|---|
| `submit-claim.html` | The "Related Policy" list is **radio buttons**, not checkboxes. `claim.purchased_policy_id` is a single `NOT NULL` FK with no junction table, so a claim points at exactly one purchased policy; the facts panel right below the list — one policy number, one expiry, one max coverage — could never have described two selections anyway. The group is named `purchasedPolicyId`, matching the column and Task 9's notification param. Also removed two facts with no backing column: **Discount (5%)** (a pre-Task-6 pricing leftover) and **Claimed Amount** (no table stores one), on the same grounds as D6. |
| `css/pages/submit-claim.css` | `.rp-row input[type="checkbox"]` → `input[type="radio"]`. |

### Task 9.3–9.5 — My Policies, claim edit/delete, checkout

Everything below is a genuine rebuild, not a touch-up: the radio-list `submit-claim.html`
above (D24/D25) was the *pre-9.3* design. Task 9 kept building after that page was drawn,
and this set had fallen well behind — five pages the app now has never had a wireframe at
all, and the ones that did (`submit-claim.html`, `claim-detail.html`, `admin-claims.html`,
`payment.html`) were stale enough to actively mislead: `payment.html` still charged a
Processing Fee removed from pricing back in Task 6 (D6/D7), and `submit-claim.html` still
had the pre-D40 single-page radio list instead of the two-step picker → form flow.

| Page | Change |
|---|---|
| `my-policies.html` **(new)** | A grid of owned-policy cards — reference, name, status pill, type + company pills, then either an End Date/Next Payment pair (active) or a single Status/End-Date box (not active). "Available Now" gets an accent-tinted tile when the next instalment is payable (within 14 days of its due date); further out it's a plain date. Four cards shown cover all four branches: due soon, due later, paid in full (once/no-next-payment plan), and expired. |
| `purchased-policy.html` **(new)** | One owned policy's full detail: a compact hero (matched to this card grid's own scale, not the much larger hero this page used to imply), a "Next Instalment" callout (shown only within the same 14-day window my-policies uses), coverage lists, a Contract & Payments breakdown (per-period amount, paid-so-far, remaining amount **and** duration, or a paid-in-full state), and a payment history table. |
| `instalment-payment.html` **(new)** | Paying a single instalment on an already-owned policy — one narrow column, not checkout's two-column layout, since there's no billing block left to collect (it was snapshotted at purchase) and the summary is four rows. Card fields are the same shared cluster checkout uses (`field-label-row`/`card-brand` — see below), so the two forms can't drift apart. |
| `claims-list.html` **(new)** | "My Claims" — the same head band/search shape as My Policies, a real table (Claim # → Status → Policy → Incident Date → Submitted → Estimated Amount; Status moved right after the claim number, and Estimated Amount was added since it was already on Claim Details but missing here). `.st-*` are plain colored text, not pills — a pill in every row read heavier than the table wanted. |
| `claim-select-policy.html` **(new)** | Step 1 of filing a claim: pick which ACTIVE policy it's against (the picker doesn't list an inactive one — seeing *why* it can't be claimed against is what My Policies is for). Same owned-policy card as My Policies, but the whole card is the link and a "Choose →" sign sits where the status pill would be, since every card here already reads "Active". |
| `submit-claim.html` **(rebuilt)** | Step 2: the policy chosen in step 1 is now SHOWN (the owned-policy card again, minus its date tiles/buttons) rather than asked for again via a radio list — the single biggest change from the D24/D25 version above. Dropzone is a real `<label>` covering the whole box (used to open only on its text), with drag-and-drop, per-file Remove, and long filenames split into a shrinking base + a never-truncated extension (`.file-name-base`/`.file-name-ext`, promoted to `base.css`). Cancel + Submit are equal width, side by side, at every screen size. |
| `claim-edit.html` **(new)** | The exact same template as `submit-claim.html` in edit mode (same stylesheet, same script) — the policy can't be changed at all here, fields are pre-filled, already-uploaded files get a one-click Remove, and a quiet "Delete" row sits below the form itself (outside its `<form>`: nested forms are invalid HTML, and Delete needs its own). A claim can only be edited/deleted while it's still `draft`/`submitted` — locked the moment an admin starts reviewing it. |
| `claim-detail.html` **(rebuilt)** | Hero shrunk to match the same compact scale as `purchased-policy.html`; status moved into the head row next to the title, so the three info boxes below are the claim's OTHER headline facts (Incident Date/Submitted/Policy) instead of repeating the pill. The description/facts/note/files sub-sections each get a divider (border-bottom + padding on the block *above* it, matching the Related Policy card's own recipe) instead of the plain stacked margins that used to leave no visual seam between them. Edit/Delete shown for a still-editable claim the owner views; an admin viewing a withdrawn one instead sees a plain "Withdrawn on …" notice, never the actions. |
| `admin-claims.html` **(updated)** | Nav sync (see below) plus one added row showing a **Withdrawn** badge next to a claim's ordinary status — a withdrawn claim is never removed (it's the audit trail), so admins keep seeing it, flagged rather than filtered out so the queue doesn't read as still-actionable. |
| `payment.html` **(rebuilt)** | The 4-way method chooser (Bank Transfer / Online Wallet / Cash) is gone — card is the only method that was ever built, and a chooser with one real option isn't a choice. Card number gained the same brand-detection label row `instalment-payment.html` uses. Billing gained an **ID Document Number** field (issuing the policy needs one). Order summary dropped the flat "Discount (5%)" + "Processing Fee" rows (both pre-D6/D7 pricing) for the real shape: Before Discount → Annual Plan Discount (percent shown only when one applies) → Total for Term → the recurring instalment → Paid Today → Next Payment. |
| `confirmation.html` **(updated)** | Nav sync, plus the same pricing-model fix as `payment.html`, and the "email sent to …" line dropped — nothing in this project ever sends one; the reference number is how a customer actually keeps hold of the purchase. "Download PDF" (nothing generates one) is gone too, which moved its sibling CTA ("Go to Dashboard") inside the hero card instead of leaving it as an orphaned half-width cell. |
| `dashboard.html`, `profile.html` **(nav only)** | Same sync as everywhere else — see below. `dashboard.html`'s own claims table also gained `.table-scroll` and lost its now-duplicate copy of `.claims-table`/`.st-*` (promoted to `base.css`, see below). |
| **Navigation, every account page** | The dropdown/drawer gained **My Policies** and **My Claims** — they live in the avatar menu rather than the top bar itself, since the bar already carries Dashboard/Policies/Companies plus Compare, New Claim and the avatar, and collapses to a burger at 1024px. "New Claim" now points at `claim-select-policy.html` (step 1), not straight at the form. |
| `css/base.css` | New shared components, all now used by 2+ pages so they live here rather than per-page: the **owned-policy card** (`.mp-head`/`.mp-body`/`.mp-grid`/`.mp-card*`) backing My Policies, the claim picker and the claim form's Related Policy card; `.claims-table`/`.table-scroll`/`.st-*` (My Claims, Admin Claims, the payment history table, the dashboard); `.claims-card`; the shared card-form cluster `.field-label-row`/`.card-brand`/`.card-details`/`.field-row-tight` (checkout, instalment payment); `.file-name-base`/`.file-name-ext` (a long filename shrinks from the base, never the extension); `.btn-danger` and `.claim-delete-confirm*` (the one destructive action in the app, confirmed inline rather than via `window.confirm()` — the same reasoning `.compare-toast` already documents for its own no-`alert()` choice); status pills `submitted`/`reviewing`/`approved`/`draft` plus the payment statuses; `--purple`/`--purple-l` (claim "reviewing" is now purple, not the same amber as "submitted" — two different not-yet-final stages); `.menu-divider` (fences the nav's new account-scoped links off from Profile/Log Out). |

### Task 14 — synced to `docs/frontend`

`docs/frontend/` (the standalone am/en/ru build) is the approved design, so every page here
was compared against it and brought into line. The comparison was mechanical rather than by
eye: both folders were served locally, each frontend page was rendered in English with the
matching session (guest / customer / admin, plus a compare selection and a saved purchase
where a page needs one), and the two DOMs and the two sets of CSS were diffed. What remains
different is listed at the end — on purpose.

| Area | Change |
|---|---|
| **Company logos** | `logos/` added (the frontend's 5 SVGs). Every `.logo-tile` — company cards, policy cards, heroes, owned-policy cards, compare picks, order summary, admin table and edit form — now holds the company's `<img>` instead of an initial or emoji, in the same order the frontend renders them. |
| **CSS** | `base.css`: styled `<select>` chevrons (hover/focus/open states) and `.field .select-trigger` sharing the input box; `background` → `background-color` on fields; `.select-list` grid + gap; `.kv .v` right-aligned; `.field .field-label-row label`; the coverage list (`.cov-*`) promoted here from `policy-detail.css`/`purchased-policy.css`; the 480px one-step-down tier for cards, info boxes, kv rows, tables, coverage lists and owned-policy cards. Page sheets: `confirmation.css`, `payment.css`, `login.css`, `register.css` replaced by the frontend's versions (no sticky summary, billing first when stacked, phone type scales, top-aligned auth cards with `clamp()` sizing, `.check-field`); `a.chip` overrides dropped from the browse/company-list sheets; browse grid left-aligned. A normalised diff against `docs/frontend/css` now differs only in the two rules noted below. |
| **`js/main.js`** | Ported from the frontend (minus i18n/storage): password show/hide toggle, the custom listbox for the calculator and admin claim-status selects, the detail pages highlighting their parent nav link, and the frequency toggle excluded from the generic chip handler. |
| **Titles** | Every `<title>` now reads `Page — InsureNow`, with the frontend's own wording (e.g. "Create account", "Admin — Claims", "Submit a Claim" on the policy picker). `company-detail.html` said "Ararat Insurance" while showing Cascade Life. |
| **Sample data** | Owned policies are the frontend's: Auto Premium, Individual Plus, Home Premium, Traveler Global (was Comprehensive Auto Shield, Essential Health Plan, Home Shield Basic, Comprehensive Travel; Yerevan Medical Insurance and SecureHome don't exist). Checkout and confirmation show Auto Standard, 1 year, monthly: 540,000 for the period, 45,000 × 12. |
| **Copy** | Sentence-case labels as in the frontend (Start date, End date, Next payment, Payment plan, Paid so far, Pay now, Change policy, Documents to include, …), "For the whole period", "Total per month", "Summary", "Passport or ID number", "Expiry Date", "Choose", "View all →", dashboard notifications in the frontend's wording. |
| `index.html`, `company-*.html`, `policy-browse.html` | Hero heading text in a `<span>`; Compare buttons `type="button"`; company-list chips ordered All · Auto · Health · Life · Property · Travel; hidden empty states added on company-list and browse; company website opens in a new tab; Life Shield duration 365–7,305 days. |
| `policy-detail.html` | Auto Standard's real coverage (5M / 2M / 3M / 5M; roadside assistance under Not Covered). The grid is the GET `<form>` the frontend uses. Guest buy block (this page's nav is logged out): "Log in to buy this policy" + a light button to login. Discount row shows its percent. **No footer.** |
| `compare.html` | Coverage rows rebuilt from the frontend (correct ✓/✕ and amounts, `title="not covered"`); "Replacement Vehicle" dropped; prices read "from 45,000 AMD/mo"; "30–365 days". |
| `login.html`, `register.html` | `.form-error` alert, password field with the eye toggle, per-field `.field-error` slots, `.check-field` wrapper, copy "I accept the terms of service and privacy policy". |
| `payment.html`, `confirmation.html` | Rebuilt summary in the frontend's order and labels; billing card `.pay-billing`; empty billing/card fields as on first checkout. **No footer** on either, as in the frontend. |
| `purchased-policy.html`, `my-policies.html`, `dashboard.html`, claim pages | Coverage lists and description from the policy itself; "Credit / Debit" method; New Claim on a policy card goes straight to `submit-claim.html`; hard-coded "active" drawer links removed. |
| `policy-detail-logged-in.html` **(new)** | The same Auto Standard page as a logged-in customer sees it: account nav (Dashboard · Policies · Companies, New Claim, bell, avatar), the **Calculation details** panel expanded (`<details open>`), and the logged-in buy block — a hidden `slug` plus a primary `type="submit"` Buy that sends the calculator's selection (both selects now carry `name`s) to `payment.html`. `policy-detail.html` stays the guest view. |
| `compare-three.html`, `compare-two.html`, `compare-empty.html` **(new)** | The compare page in each real state, one file per state, matched to the frontend (layout-diffed at 1280px and 375px). Three: 3 of 3, no add slot. Two: Auto Standard + Auto Basic with one "Add a policy" tile, and Features listing only the rows either policy covers. Empty: the `.co-empty` card. The nav badge reads 3/3, 2/3 or 0/3 to match. `compare.html` is the same 3/3 page (its notice banner and reference-state demo blocks were removed once these existed). |
| `claim-detail.html` / `claim-detail-admin.html` **(split)** | Claim Details per role, matching the frontend (which now shows the Admin Review card only to an admin and Edit/Delete only to the claim's owner — `docs/frontend/js/pages/claim-detail.js`). `claim-detail.html` is the customer view: Edit/Delete, no Admin Review, and no "Administration" link in the menu. `claim-detail-admin.html` is the admin view: admin nav, the Admin Review card (submitter details + status/note form), no Edit/Delete. `admin-claims.html` rows open the admin view. Layout-diffed against the frontend at 1280px and 375px with 0 mismatches. |
| `submit-claim.html` / `submit-claim-filled.html` **(steps)** | The claim form before and after filling: `submit-claim.html` is the empty starting state (no values, empty "Selected Files" list, no drag-over highlight); `submit-claim-filled.html` has every field filled in and two attached files with Remove. Submit opens `claim-detail.html`, Save as Draft opens `claim-detail-draft.html`. |
| `claim-detail-draft.html`, `claim-detail-approved.html` **(new)** | Claim Details by status, owner's view. Draft: "#28" (no CLM- reference until submitted), Draft pill, the "finish and submit it" notice above Edit/Delete, blank incident date/amount, no files. Approved: CLM-2026-00025, locked — no Edit/Delete — with the Administrator's Notes shown. My Claims links its draft and approved rows to these; `claim-detail.html` stays the submitted, still-editable claim. |
| `menu-guest.html`, `menu-user.html`, `menu-admin.html` **(new)** | The navigation alone, one page per audience: guest (Policies · Companies, Log In / Sign Up), customer (Dashboard, New Claim, bell, avatar menu without Administration) and admin (the same plus Administration). On desktop the signed-in pages show the avatar menu open; at burger width (≤1024px) the drawer is already open, and `js/pages/menu.js` reopens it whenever the window is resized down (and closes it above 1024px so the body scroll lock never sticks). Verified by resizing real Chrome over CDP. |
| `style-guide.html` **(new)** + `css/pages/style-guide.css` | The design reference, laid out the way a designer hands one over: the colour palette (brand, neutrals, status — each swatch with hex, token and where it is used; hex values are copied from `:root` in `base.css`), the two typefaces and their weights, the type scale (11 roles, each with font, size, line-height, tracking and the class that sets it, shown with the real class), corner radii, shadows, layout metrics, breakpoints, motion, and every shared component (buttons, pills, status pills, chips, icon dots, logo tiles, form fields, info boxes, kv rows, alerts). `style-guide.css` only lays the samples out. |
| **Deleted** | `policy-detail-preview.html`, `css/pages/coverage-preview.css`, and the comment-only `css/pages/admin-companies.css`, `notifications.css`, `payments.css` (the frontend pages don't load them). |

**Deliberate differences from `docs/frontend`:**

- **Currency is `AMD`** (this set's convention), where the frontend shows `֏`. Every `֏` was normalised to `AMD`.
- **Demo states are kept:** the "Compare 2/3" badge, one "✓ Added" card on browse, the "Administration" link in customer R's menu, avatar "R" on the admin pages, — compare's notice banner and "Reference — other states" blocks were later removed (their states now live in `compare-two.html` / `compare-empty.html`), along with the wireframe-only `.cmp-ref-label`/`.cmp-ref` rules.
- **No i18n** (no `html.i18n-pending` rule, English only); file names stay `company-detail.html` / `policy-detail.html`.
- Static-demo affordances: login/register/checkout forms keep an `action` so the click-through works. `policy-detail.html` is fully static (no calculator script, no `#calcStrings` block).

### Task 15 — company ratings from customer reviews

The rating is no longer a number an admin types in: it is the average of customers' 1–5 star
reviews, on the same 0–5 scale (see `docs/BUILD_PLAN.md` Task 15, decisions D43–D48). This
set was brought in line with the live app, and the company page got one file per review
state — same convention as `claim-detail-*.html` and `compare-*.html`.

**The review states** — all Cascade Life, with the seeded reviews (Mari 5★, Aram 4★, Narine
4★ without a comment), comments in English like the rest of this set:

| File | Who's looking | Rating | The review card |
|---|---|---|---|
| `company-detail.html` | guest | 4.3 (3) | "Bought a policy from this company? Log in to rate it." + Log In |
| `company-detail-review.html` **(new)** | customer who bought here, hasn't reviewed | 4.3 (3) | **Rate this company**: ★ 1–5 buttons, optional comment, Submit Review |
| `company-detail-reviewed.html` **(new)** | customer who reviewed (5★) | 4.5 (4) | **Your review**, read-only: stars, date, comment, Edit Review / Delete Review |
| `company-detail-review-edit.html` **(new)** | the same, after Edit Review | 4.5 (4) | **Edit your review**: the form open and prefilled, Update Review / Cancel |
| `company-detail-review-hidden.html` **(new)** | customer whose review an admin hid | 4.3 (3) | Their review with the yellow "An administrator has hidden this review…" note — a hidden review doesn't count, so the rating is back to 4.3 |
| `company-detail-not-eligible.html` **(new)** | customer who never bought here | 4.3 (3) | "You can rate this company once you have bought a policy from it." — no form |
| `company-detail-no-reviews.html` **(new)** | customer who bought here, no reviews yet | ★ — | Summary replaced by "No reviews yet."; the empty form; no list |
| `company-detail-admin.html` **(new)** | admin | 4.3 (3) | "Reviews are moderated from the admin panel." + Moderate reviews → `admin-company-edit.html#reviews` |

Every state has, under Policies, a **Customer Reviews** section: the Google-Play-style summary
(big average, stars filled to it, "Reviews: N", one bar per star value 5 → 1), the card
above, and the list of **written** reviews only (avatar initial, first name + last initial,
stars, date, comment). Stars-only reviews count in the summary but aren't listed, and the
viewer's own review is in their card, never in the list. The hero reads "Active policies: 3 ·
Reviews: N", the count linking to `#reviews`.

**Click-through:** the review forms are static GETs that open the next state — Submit Review
and Update Review open `company-detail-reviewed.html`, Delete Review opens
`company-detail-review.html`. Edit Review / Cancel toggle in place (`js/pages/company-detail.js`),
as on the live page. The live page also saves and deletes **without a reload** (fetch, then
swapping the rating badge, the cards' rating line and the reviews section); a static set has
no server to send to, so that part is not mirrored.

| Area | Change |
|---|---|
| **Ratings everywhere** | 0–10 → 0–5, the seeded averages: Ararat 9.2 → **4.7**, Cascade 8.8 → **4.3**, Shield 8.5 → **4.0**, VitaSecure 8.1 → **3.5**, ProGuard 7.9 → **3.0** (badges, cards, owned-policy tags, compare, checkout, claims, admin, style guide). The company order is unchanged. |
| `policy-browse.html` | Rating filter **★ 3+ / 4+ / 4.5+** (was 7+ / 8+ / 9+). |
| **Company links** | Every "Company · ★ rating" (policy cards, policy detail, compare, checkout, confirmation, purchased policy, claim pages, owned-policy tags) links to the company page: guests to `company-detail.html`, a customer to `company-detail-reviewed.html`, an admin to `company-detail-admin.html`. On checkout, instalment payment and the claim form it opens in a **new tab** so the form in progress isn't lost. Not on the claim picker (`claim-select-policy.html`) — its whole card is already a link. |
| `admin-company-edit.html` | Rating is **read-only** ("★ 4.7 · Reviews: 3", with the hint that it's calculated) and no longer submitted. New **Customer Reviews** moderation table: customer + email, stars, comment, date, Visible / Hidden, Hide / Unhide. One hidden row is included so both buttons show; it doesn't count, so the rating stays 4.7 from 3. |
| `admin-companies.html` | New **Reviews** column (the count). |
| `claim-detail*.html`, `purchased-policy.html` | Edit / Delete and Claims / New Claim are the **review buttons' size**: `.btn-sm`, default corners and weight, no pill or shadow, a step smaller again ≤ 620px. |
| `css/base.css` | `+ .tag-link` (a `.tag` that is a link: accent border on hover) and `+ .company-link` (a text line that is a link: inherits its colour, accent on hover). Nothing existing changed. |
| `css/pages/company-detail.css`, `admin-company-edit.css` | Replaced by the app's versions (they were identical to the app's before Task 15): the reviews section, summary, star picker, list, and the moderation table. |
| `css/pages/claim-detail.css`, `purchased-policy.css` | The button changes above. |

### Task 16 — profile pictures

A customer can upload, change and remove a profile picture (`docs/BUILD_PLAN.md` Task 16).
It replaces the initial in the nav avatar, on the profile page, next to their reviews, and in
front of their name on the admin users list. The sample pictures live in `avatars/`
(generated illustrations, 256×256 WebP — the size and format the app re-encodes every upload
to).

**The profile states** — one file per state, same convention as `company-detail-*.html`:

| File | State |
|---|---|
| `profile.html` | No picture: the initial "R" with the edit badge — the badge opens the file picker directly (a menu would hold one item). |
| `profile-picture.html` **(new)** | With a picture (also in the nav avatar). The badge's menu is closed. |
| `profile-picture-menu.html` **(new)** | The badge menu open: **Change picture** / **Remove picture** (a native `<details>`, styled like the nav's account menu). |
| `profile-picture-preview.html` **(new)** | After picking a file: the **New profile picture** modal — large preview, "It will show on your profile and next to your reviews.", Cancel / Save picture. The page's own picture is unchanged until saved. |
| `profile-picture-remove.html` **(new)** | After Remove picture: the modal with a smaller copy of the current picture (the question leads, not the picture), **Remove your profile picture?**, "Your initial will be shown instead." and Cancel / Yes, remove (focus on Cancel). |
| `profile-picture-error.html` **(new)** | A rejected upload: "That picture is larger than 2 MB." under the contact line, in red. |

The modals are native `<dialog>`s opened with `showModal()` — one shared layout (picture,
title, one line of explanation, buttons), the site's focus ring on the buttons (red on the
destructive one), buttons stacked with the main action on top at ≤ 400px — dimmed backdrop,
focus kept inside, Escape or a backdrop click closes them, and the page behind doesn't scroll (body, never
html — see `CLAUDE.md`). On the two modal state pages, `js/pages/profile.js` opens the marked
dialog on load (`data-open-on-load`, wireframe only). **Click-through:** picking a real file on
`profile.html` opens the preview modal with it; Save picture opens `profile-picture.html`; Yes,
remove opens `profile.html`. Without JS, a `<noscript>` Save shows under the contact line, as in
the app. Phones: the hero stacks and centres, email and phone on separate lines.

| Area | Change |
|---|---|
| `profile.html` hero | Rebuilt to match the app: picture + edit badge, name, contact line (no "Member since" — removed in the app too). |
| `company-detail*.html` | Mari's review shows her picture instead of "M" (the has-photo avatar variant). |
| `admin-users.html` | Picture or initial in front of each name, inside the Name column (Narine has a picture). |
| `css/base.css` | `+ .avatar.has-photo` (the nav avatar holding a picture). Nothing existing changed. |
| `css/pages/profile.css` | The app's version (hero, badge menu, modals, scroll lock). It differs only where this static page has no `<form>` around the password fields. Includes the fix for the upload error showing grey: `.prof-hero p` outranked `.field-error`, in the app too. |
| `css/pages/company-detail.css`, `admin-users.css` | The app's versions (picture avatars; review stars 17px). |
| `js/pages/profile.js` | Mirrors the app's script minus the server, plus opening a state page's modal on load. |

### Policy browse — filters opened on a narrow screen

| File | State |
|---|---|
| `policy-browse-filters-open.html` **(new)** | `policy-browse.html` with the filter panel **opened** — what tapping "Filters" does below 1020px, where the panel otherwise starts collapsed behind that toggle. The toggle carries `aria-expanded="true"` (chevron flipped) and the panel the `.open` class `js/pages/policy-browse.js` adds. Above 1020px it looks the same as `policy-browse.html` (the filters are always shown there); the toggle still closes and reopens it. |

### User flows and the style guide

| File | What |
|---|---|
| `user-flows.html` **(new)** + `css/pages/user-flows.css` | The six main user flows as colour-coded charts, one card each: buying and paying for a policy, comparing policies, leaving a review on a company page, submitting a claim with documents, following the status of claims (with the claim status lifecycle), and notifications. Every page box links to its wireframe, so the page doubles as a map of the set; each arrow is labelled with what the user does. Built from HTML + CSS (no chart library) so it opens from `file://` and imports into Figma as plain layers; on a phone each chart scrolls sideways inside its card. The same flows, step by step, are in `docs/frontend/USER_FLOWS.md`. |
| `style-guide.html` | Brought up to date: the 800px breakpoint; the cancelled and payment status pills (completed / pending / failed / refunded); a **Feedback, Links & Account** card (`.company-link` / `.tag-link`, avatars with and without a picture, the toast, the inline confirmation bar, unread and read notification rows); and a **Reviews & Profile Picture** card (rating summary, a review with its 17px stars, the star picker, the profile picture with its edit badge, the modal). The last card loads `company-detail.css`, `profile.css` and `admin-users.css`, where those components are styled. |

