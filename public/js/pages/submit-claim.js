// submit-claim.js
// TODO: populate "Related Policy" from GET /api/purchases?status=active — a claim can
//       only be filed against a policy the user actually holds
// TODO: the policy checkboxes should behave as a single choice (radio), since a claim
//       belongs to exactly one purchased_policy — confirm with the design
// TODO: drag & drop + file input -> validate type (jpg/png/pdf) and size (5MB) client-side
// TODO: submit -> POST /claims in a transaction: claim + claim_document rows + notification
// TODO: server re-validates file signatures; client-side checks are bypassable
// TODO: uploads are stored outside the webroot and served via an authorised route
