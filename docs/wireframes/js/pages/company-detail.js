// company-detail.js
// TODO: read the company id from the query string, GET the company row.
// TODO: company name goes through localize(company, 'name') — name_am/_en/_ru,
//       never a bare `name` column (it does not exist).
// TODO: policy list for this company — policy titles through localize(policy, 'title'),
//       policy_type names through localize(policyType, 'name').
// TODO: "Compare +" adds the policy id to the compare selection (max 3), same
//       behaviour as the browse page.
// NOTE: the logo tile currently renders a hardcoded emoji. insurance_company.logo_url
//       is NULL for every seeded row — see the icon/logo decision point in
//       docs/BUILD_PLAN.md Task 5.1 before wiring this up.
