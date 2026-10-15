// Makes the logged-in user (if any) available to every view via res.locals,
// replacing the hardcoded loggedIn:true/false literals routes/pages.js used in Task 3.
function attachCurrentUser(req, res, next) {
    res.locals.currentUser = req.session.user || null;
    res.locals.loggedIn = Boolean(req.session.user);
    next();
}

// Where a logged-in user lands — after logging in, or when sent away from the guest-only
// pages: an admin's home is the admin dashboard, everyone else's is /dashboard. Reads the
// role from the server-side session, never from client input.
function homeFor(user) {
    return user && user.role === 'admin' ? '/admin' : '/dashboard';
}

function requireAuth(req, res, next) {
    if (!req.session.user) {
        return res.redirect('/login');
    }
    next();
}

// The mirror image of requireAuth — guards the guest-only routes (login/register, both
// GET and POST). Without this, an already-logged-in session could still load the login
// form via a bookmark or the back button, or resubmit valid credentials for a DIFFERENT
// account and silently switch identity mid-session (register()/login() both call
// req.session.regenerate() unconditionally, with no "you're already logged in" check of
// their own). Found during the Task 12 audit.
function redirectIfAuthenticated(req, res, next) {
    if (req.session.user) {
        return res.redirect(homeFor(req.session.user));
    }
    next();
}

function requireAdmin(req, res, next) {
    if (!req.session.user || req.session.user.role !== 'admin') {
        return res.status(403).send('403 - Forbidden');
    }
    next();
}

module.exports = { attachCurrentUser, requireAuth, requireAdmin, redirectIfAuthenticated, homeFor };
