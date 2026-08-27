// Makes the logged-in user (if any) available to every view via res.locals,
// replacing the hardcoded loggedIn:true/false literals routes/pages.js used in Task 3.
function attachCurrentUser(req, res, next) {
    res.locals.currentUser = req.session.user || null;
    res.locals.loggedIn = Boolean(req.session.user);
    next();
}

function requireAuth(req, res, next) {
    if (!req.session.user) {
        return res.redirect('/login');
    }
    next();
}

function requireAdmin(req, res, next) {
    if (!req.session.user || req.session.user.role !== 'admin') {
        return res.status(403).send('403 - Forbidden');
    }
    next();
}

module.exports = { attachCurrentUser, requireAuth, requireAdmin };
