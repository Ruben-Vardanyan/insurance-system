// policy-detail.js
// TODO: GET /api/policies/:id and populate the header, coverage lists and sidebar
//
// PREMIUM CALCULATOR
// TODO: recompute on every input change — base_price scaled by duration against a
//       365-day baseline, coverage multiplier, discount for >= 6 months
// TODO: clamp duration to the policy's min_duration_days / max_duration_days
// TODO: this preview is for UX only. The server recalculates at purchase time and
//       that value is authoritative — never post a price from this page and trust it.
// TODO: keep the sidebar total and the calculator result in sync (same function)
