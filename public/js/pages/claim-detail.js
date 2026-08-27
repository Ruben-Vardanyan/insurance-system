// claim-detail.js
// TODO: read the claim id from the query string, GET /api/claims/:id
// TODO: server must verify the session user owns this claim (or is an admin) —
//       check ownership in the SQL WHERE clause, not after fetching
// TODO: document View/Download hit GET /claims/:claimId/documents/:docId, which
//       streams from storage/ after the same ownership check
// TODO: the status boxes currently mirror the policy — confirm which fields belong
//       to the claim vs the policy with the design
