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
