// load .env into process.env
require('dotenv').config();

const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const csrf = require('csurf');

const pagesRouter = require('./routes/pages');
const authRouter = require('./routes/auth');
const debugRouter = require('./routes/debug');
const {
    notFoundHandler,
    errorHandler
} = require('./middleware/errorHandlers');
const { attachCurrentUser } = require('./middleware/auth');
const { checkConnection } = require('./config/db');
const sessionStore = require('./config/sessionStore');
const { SESSION_MAX_AGE_DEFAULT } = require('./config/sessionDuration');

const app = express();
const isProduction = Boolean(Number(process.env.IS_PRODUCTION));

// use EJS to render views/*.ejs
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// security headers (CSP, X-Frame-Options, etc.)
app.use(helmet());
// serve public/ files directly (css, client js, images)
app.use(express.static(path.join(__dirname, 'public')));
// parse cookies into req.cookies
app.use(cookieParser());
// parse HTML form submissions into req.body
app.use(express.urlencoded({extended: true}));
// parse JSON request bodies into req.body
app.use(express.json());

app.use(
    session({
        // signs the session cookie
        secret: process.env.SESSION_SECRET,
        // persist sessions in MySQL so logins and CSRF secrets survive a restart
        store: sessionStore,
        // don't re-save session if nothing changed
        resave: false,
        // don't create a session until something is stored in it
        saveUninitialized: false,
        cookie: {
            // JS in the browser can't read the cookie
            httpOnly: true,
            // basic CSRF/cross-site protection for the cookie itself
            sameSite: 'lax',
            // cookie only sent over HTTPS in production
            secure: isProduction,
            // default lifetime; login upgrades this when "Remember me" is ticked
            maxAge: SESSION_MAX_AGE_DEFAULT,
        },
    })
);

// make req.session.user available to every view as res.locals.currentUser/loggedIn.
// Runs BEFORE csrf() so these locals still exist when a CSRF failure has to
// re-render a page from the error handler.
app.use(attachCurrentUser);

// require a valid CSRF token on state-changing requests
app.use(csrf());
app.use(
    (
        req,
        res,
        next
    ) => {
        // make the token available to every view (for hidden form inputs)
        res.locals.csrfToken = req.csrfToken();
        next();
    }
);

// auth routes (register/login/logout)
app.use('/', authRouter);
// page routes
app.use('/', pagesRouter);
// TEMPORARY (Task 2) — remove this mount and routes/debug.js during Task 12
app.use('/', debugRouter);

// 404 - no route matched
app.use(notFoundHandler);
// 500 - catches errors thrown/passed by any route above
app.use(errorHandler);

const PORT = process.env.PORT || 3000;

(async () => {
    // fail fast on a bad DB connection instead of serving an app that 500s on every route
    const connected = await checkConnection();
    if (!connected) {
        process.exit(1);
    }

    app.listen(PORT, () => {
        console.log(`InsureNow listening on http://localhost:${PORT}`);
    });
})();