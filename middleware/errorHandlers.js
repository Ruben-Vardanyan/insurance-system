const renderPage = require('../utils/renderPage');

// Pages that should recover from a stale CSRF token by re-rendering themselves
// with a fresh one, instead of showing a raw 403.
const CSRF_RECOVERABLE_PAGES = {
  '/login': {page: 'login', title: 'Login'},
  '/register': {page: 'register', title: 'Register'},
};

function notFoundHandler(req, res) {
  res.status(404).send('404 - Not Found');
}

function errorHandler(err, req, res, next) {
  // The CSRF secret lives in the session. Sessions are persisted in MySQL, so a
  // restart no longer invalidates them — but a token can still go stale when the
  // session genuinely expires or is destroyed (e.g. a form left open overnight, or
  // a logout in another tab). That is not an attack, and a raw 403 is a dead end.
  if (err.code === 'EBADCSRFTOKEN') {
    // Logging out is not destructive — a forged logout merely ends a session — so
    // just complete it rather than blocking the user behind an error page.
    if (req.path === '/logout') {
      return req.session.destroy(() => {
        res.clearCookie('connect.sid');
        res.redirect('/');
      });
    }

    // Login/register still REJECT the submission (the credentials are never processed),
    // but re-render the form with a newly issued token so resubmitting works.
    const target = CSRF_RECOVERABLE_PAGES[req.path];
    if (target) {
      res.status(403);
      return renderPage(res, next, target.page, {
        title: target.title,
        activeNav: null,
        compareCount: 2,
        // csurf attaches req.csrfToken before verifying, so this issues a token
        // derived from the session's current secret — valid for the next attempt.
        csrfToken: req.csrfToken(),
        error: 'Your session expired. Please try again.',
        formData: req.body,
      });
    }
  }

  console.error(err.stack);

  const isProduction = Boolean(Number(process.env.IS_PRODUCTION));
  const statusCode = err.status || 500;
  const message = !isProduction && err.message ? err.message : 'Internal Server Error';

  res.status(statusCode).send(`${statusCode} - ${message}`);
}

module.exports = { notFoundHandler, errorHandler };
