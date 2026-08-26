// payment.js
// TODO: load the order summary from the selected policy + duration (server-provided,
//       not from a query string the user can edit)
// TODO: method tabs swap the form below (card fields / bank details / wallet / cash)
// TODO: format and validate card number, expiry and CVV client-side for UX only
// TODO: submit -> POST /purchase, which runs the transaction:
//       purchased_policy + payment + notification, all-or-nothing
// TODO: disable the Pay button while the request is in flight to prevent double-submit
// NOTE: this is a course project — no real card data should ever be handled here.
