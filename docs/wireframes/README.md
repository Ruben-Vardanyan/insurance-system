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

`policy-detail-preview.html` is left alone — it explores a detail-page note for the "not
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
