const renderPage = require('../utils/renderPage');

// Pages that should recover from a stale CSRF token by re-rendering themselves
// with a fresh one, instead of showing a raw 403. titleKey is resolved through
// res.locals.t at render time, not here — there's no request yet at module load.
const CSRF_RECOVERABLE_PAGES = {
  '/login': {page: 'login', titleKey: 'auth.loginTitle'},
  '/register': {page: 'register', titleKey: 'auth.registerTitle'},
};

// next is taken because renderPage forwards template errors to it -- without it a broken
// 404 view would throw inside the 404 handler and surface as an unhandled rejection
// rather than reaching errorHandler below.
function notFoundHandler(req, res, next) {
  res.status(404);
  renderPage(res, next, 'not-found', {
    title: res.locals.t('notFound.title'),
    // No nav item is "current" on this page -- 404 is not a section of the site.
    activeNav: null,
    // Nothing to navigate to from a dead end: the page offers its own two links, and a
    // footer under them would push the block off-centre for the sake of duplicating them.
    hideFooter: true,
    compareCount: 2,
  });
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
        title: res.locals.t(target.titleKey),
        activeNav: null,
        compareCount: 2,
        // csurf attaches req.csrfToken before verifying, so this issues a token
        // derived from the session's current secret — valid for the next attempt.
        csrfToken: req.csrfToken(),
        error: res.locals.t('validation.sessionExpired'),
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
