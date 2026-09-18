// Makes the unread notification count available to every view via res.locals, the same
// way middleware/auth.js's attachCurrentUser makes the session user available everywhere —
// nav.ejs's bell badge renders on every logged-in page, not just /dashboard or
// /notifications, so this has to run globally rather than be fetched per-page.
const pool = require('../config/db');
const { countUnread } = require('../utils/notifications');

async function attachUnreadNotificationCount(req, res, next) {
    if (!req.session.user) {
        res.locals.unreadNotificationCount = 0;
        return next();
    }

    try {
        res.locals.unreadNotificationCount = await countUnread(pool, req.session.user.id);
        next();
    } catch (err) {
        next(err);
    }
}

module.exports = { attachUnreadNotificationCount };
