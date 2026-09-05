# InsureNow — Wireframes v2

Rebuilt from the updated Figma screens. Open `index.html` in a browser and click through —
all top-nav, footer and cross-page links are wired.

## Structure

```
index.html            ← Home
*.html                ← 14 other pages, flat (no subfolder — simpler paths)
css/base.css          ← Design tokens + every shared component
css/pages/*.css       ← Page-specific layout only
js/main.js            ← Chip / tab / toggle interactions shared across pages
js/pages/*.js         ← One stub per page with TODOs for the real logic
db/                   ← Schema + seed data (unchanged)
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

It no longer carries a formula at all. It loads the app's own `shared/pricing.js` and
mirrors `js/pages/policy-detail.js`, the same way `js/pages/policy-browse.js` already
mirrored the app's file — so its numbers are produced by the code the site actually runs
and cannot disagree with it. Verified row-for-row against `/policies/1`; the only
difference is the currency label, which stays `AMD` here by this set's own convention.

The remaining divergences from the live page are deliberate: this page shows Auto Standard
only (the live one renders whichever policy was requested), and it keeps `AMD` rather than
`֏`. Deleted along the way: `css/pages/calculator.css`, whose rules live in
`css/pages/policy-detail.css` now, matching the live stylesheet.

`policy-detail-preview.html` is left alone — it pairs with `compare-preview.html` over
`css/pages/coverage-preview.css` and is a different artefact, not a sixth copy of this page.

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
