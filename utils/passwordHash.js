// bcrypt's cost factor for every stored password: 2^12 rounds, roughly 300ms per hash.
// One constant, because three hashes must agree on it — registration and the login
// timing dummy (DUMMY_PASSWORD_HASH) in authController.js, and change password in
// profileController.js. A dummy hashed at a different cost than real passwords would
// make an unknown email measurably faster to reject again.
const BCRYPT_ROUNDS = 12;

module.exports = { BCRYPT_ROUNDS };
