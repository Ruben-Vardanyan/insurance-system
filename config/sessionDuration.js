// How long a login stays valid, driven by the "Remember me" checkbox on /login.
// Shared between server.js (the default applied to every new session) and
// controllers/authController.js (which upgrades it when the box is ticked).
const DAY = 24 * 60 * 60 * 1000;

// not ticked: stays logged in for a day
const SESSION_MAX_AGE_DEFAULT = DAY;

// ticked: stays logged in for six months
const SESSION_MAX_AGE_REMEMBER = 182 * DAY;

module.exports = { SESSION_MAX_AGE_DEFAULT, SESSION_MAX_AGE_REMEMBER };
