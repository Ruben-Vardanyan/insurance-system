// dashboard.js
// TODO: GET /api/dashboard returning counts, policies, notifications and recent claims
//       in one round trip (avoids four separate queries on page load)
// TODO: policies -> purchased_policy joined to policy and insurance_company, active only
// TODO: notifications -> newest first, limit 4, unread styled differently
// TODO: claim rows link to claim-detail.html?id=
// TODO: every query must be scoped WHERE user_id = session user — never filter client-side
