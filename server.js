// load .env into process.env
require('dotenv').config({ quiet: true });

const path = require('path');
const os = require('os');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const csrf = require('csurf');

const pagesRouter = require('./routes/pages');
const authRouter = require('./routes/auth');
const langRouter = require('./routes/lang');
const homeRouter = require('./routes/home');
const companiesRouter = require('./routes/companies');
const policiesRouter = require('./routes/policies');
const compareRouter = require('./routes/compare');
const purchaseRouter = require('./routes/purchase');
const claimsRouter = require('./routes/claims');
const myPoliciesRouter = require('./routes/myPolicies');
const dashboardRouter = require('./routes/dashboard');
const notificationsRouter = require('./routes/notifications');
const paymentsRouter = require('./routes/payments');
const profileRouter = require('./routes/profile');
const adminRouter = require('./routes/admin');
const {
    notFoundHandler,
    errorHandler
} = require('./middleware/errorHandlers');
const { attachCurrentUser } = require('./middleware/auth');
const { attachI18n } = require('./middleware/i18n');
const { attachUnreadNotificationCount } = require('./middleware/notifications');
const { checkConnection } = require('./config/db');
const { assertPinnedStatusIds } = require('./utils/statusIds');
const sessionStore = require('./config/sessionStore');
const { SESSION_MAX_AGE_DEFAULT } = require('./config/sessionDuration');

const app = express();
const isProduction = Boolean(Number(process.env.IS_PRODUCTION));

// use EJS to render views/*.ejs
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// security headers (CSP, X-Frame-Options, etc.)
app.use(
    helmet({
        contentSecurityPolicy: {
            useDefaults: true,
            directives: {
                // Helmet's default CSP includes upgrade-insecure-requests, which tells the
                // browser to rewrite every http:// subresource to https://. Browsers exempt
                // localhost, so it is invisible in local dev — but over a LAN IP (testing on
                // a phone) it makes every stylesheet and script fail, leaving unstyled HTML.
                // Keep it in production, where TLS terminates in front of the app; drop it
                // otherwise. Every other default directive is left intact.
                'upgrade-insecure-requests': isProduction ? [] : null,
                // Helmet's default img-src is 'self' data: — no blob:. The not-yet-uploaded
                // file preview (public/js/pages/submit-claim.js) shows a picture via
                // URL.createObjectURL(file), which is a blob: URL; without this, the CSP
                // silently blocks it and the <img> just shows as broken, with no console
                // error pointing at CSP specifically on every browser. 'self'/data: are
                // repeated explicitly because specifying this directive at all replaces
                // helmet's default for it rather than adding to it.
                'img-src': ["'self'", 'data:', 'blob:'],
            },
        },
    })
);
// serve public/ files directly (css, client js, images)
app.use(express.static(path.join(__dirname, 'public')));
// shared/pricing.js is required by Node AND loaded as a plain <script> in the browser
// (Task 6.3), so the calculator preview and the server's authoritative price are always
// computed by the exact same code. It lives outside public/ so it isn't mistaken for a
// regular static asset; this mount is the only thing that makes it reachable at all.
app.use('/shared', express.static(path.join(__dirname, 'shared')));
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

// nav.ejs's bell badge needs this on every page, same reasoning as attachCurrentUser —
// must run before csrf() too, so a CSRF-failure re-render still has a badge count to show.
app.use(attachUnreadNotificationCount);

// same reasoning as attachCurrentUser above: locale/t/originalUrl must exist before
// csrf() so nav.ejs can still render on a CSRF-failure re-render.
app.use(attachI18n);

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
// language switcher
app.use('/', langRouter);
// home page (Task 5.2, DB-backed)
app.use('/', homeRouter);
// companies list + detail (Task 5.1, DB-backed)
app.use('/', companiesRouter);
// policy browse (Task 5.3, DB-backed)
app.use('/', policiesRouter);
// compare tool (Task 7, DB-backed)
app.use('/', compareRouter);
// checkout, the purchase transaction, and confirmation (Task 8, DB-backed)
app.use('/', purchaseRouter);
// claims: submission, upload, own claim history, and admin review (Task 9, DB-backed)
app.use('/', claimsRouter);
// policies the customer already owns, and paying the next instalment (Task 9.1)
app.use('/', myPoliciesRouter);
// account dashboard, notifications, and profile (Task 10, DB-backed)
app.use('/', dashboardRouter);
app.use('/', notificationsRouter);
app.use('/', paymentsRouter);
app.use('/', profileRouter);
// admin panel: dashboard stats, user role/status edit, company edit (Task 11) — claims
// review (routes/claims.js) predates this file and is untouched
app.use('/', adminRouter);
// page routes
app.use('/', pagesRouter);

// 404 - no route matched
app.use(notFoundHandler);
// 500 - catches errors thrown/passed by any route above
app.use(errorHandler);

const PORT = process.env.PORT || 3000;

// Every non-internal IPv4 address of this machine, so the startup banner can print a URL
// that works from another device on the same network (e.g. a phone). Auto-detected rather
// than hardcoded, because the address is DHCP-assigned and can change.
function lanAddresses() {
    return Object.values(os.networkInterfaces())
        .flat()
        // Node has shipped `family` as both the string 'IPv4' and the number 4
        .filter((ni) => ni && !ni.internal && (ni.family === 'IPv4' || ni.family === 4))
        .map((ni) => ni.address);
}

(async () => {
    // fail fast on a bad DB connection instead of serving an app that 500s on every route
    const connected = await checkConnection();
    if (!connected) {
        process.exit(1);
    }
    // ...and on a status table whose ids don't match what the schema's CHECKs assume
    try {
        await assertPinnedStatusIds();
    } catch (err) {
        console.error(`Database check failed: ${err.message}`);
        process.exit(1);
    }

    // no host argument: binds all interfaces (dual-stack), so the app is reachable
    // both on localhost and from other devices on the network
    app.listen(PORT, () => {
        console.log('InsureNow running:');
        console.log(`  Local:    http://localhost:${PORT}`);
        for (const address of lanAddresses()) {
            console.log(`  Network:  http://${address}:${PORT}`);
        }
    });
})();