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

  res.status(statusCode);

  // Best-effort: the same styled page shell (nav/footer) notFoundHandler gives a 404,
  // instead of the bare, unstyled text response this used to be for every other error —
  // a rejected form value included, which a customer can actually hit in normal use. If
  // res.locals.t isn't even set (attachI18n hasn't run yet, or is itself what failed),
  // there's nothing to render a real page WITH, so this falls back to plain text exactly
  // like before.
  if (typeof res.locals.t !== 'function') {
    return res.send(`${statusCode} - ${message}`);
  }

  // views/partials/nav.ejs's language-switch form needs csrfToken in scope on every
  // render, this one included. server.js normally sets res.locals.csrfToken right after
  // csrf() runs — but when THIS error IS a rejected CSRF token on a page that isn't one
  // of CSRF_RECOVERABLE_PAGES above, csrf() threw before that middleware got to run, so
  // res.locals.csrfToken was never set. req.csrfToken() stays callable regardless (the
  // recoverable-page branch above already relies on exactly that), so it's fetched fresh
  // here instead of assumed present.
  let csrfToken = res.locals.csrfToken;
  if (!csrfToken && typeof req.csrfToken === 'function') {
    try {
      csrfToken = req.csrfToken();
    } catch {
      csrfToken = '';
    }
  }

  renderPage(res, next, 'error-page', {
    title: res.locals.t('errorPage.title'),
    activeNav: null,
    hideFooter: true,
    statusCode,
    message,
    csrfToken,
  });
}

module.exports = { notFoundHandler, errorHandler };
