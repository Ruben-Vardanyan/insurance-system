const bcrypt = require('bcrypt');
const crypto = require('crypto');
const { body, validationResult } = require('express-validator');
const pool = require('../config/db');
const renderPage = require('../utils/renderPage');
const { avatarVersion } = require('../utils/avatar');
const { COLUMN_MAX } = require('../utils/columnLimits');
const { NAME_PATTERN } = require('../utils/nameRule');
const { BCRYPT_ROUNDS } = require('../utils/passwordHash');
const { resolveLocale, translate } = require('../middleware/i18n');
const { homeFor } = require('../middleware/auth');
const {
    SESSION_MAX_AGE_DEFAULT,
    SESSION_MAX_AGE_REMEMBER,
} = require('../config/sessionDuration');

// Login has to take the same time whether or not the email exists. Comparing only
// when a user was found meant an unknown address skipped bcrypt entirely and got its
// rejection measurably sooner — enough to enumerate which addresses are registered,
// despite every failure returning the identical "Invalid email or password."
//
// So the miss path compares against this throwaway hash instead of skipping. It is
// generated at the same cost factor as real passwords, so both paths do the same
// work. The plaintext is random, is never stored, and never leaves this process, so
// no submitted password can match it. Hashing once at startup costs ~300ms; doing it
// per request would reintroduce a timing difference of its own.
const DUMMY_PASSWORD_HASH = bcrypt.hashSync(
    crypto.randomBytes(32).toString('hex'),
    BCRYPT_ROUNDS
);

// express-validator evaluates withMessage() per-request, so it can resolve the
// viewer's locale itself — there's no res.locals.t here, only req.
function tReq(req, key, params) {
    return translate(resolveLocale(req), key, params);
}

const registerValidators = [
    body('firstName').trim().notEmpty().withMessage((v, { req }) => tReq(req, 'validation.firstNameRequired'))
        .bail().matches(NAME_PATTERN).withMessage((v, { req }) => tReq(req, 'validation.invalidName'))
        .isLength({ max: COLUMN_MAX.firstName }).withMessage((v, { req }) => tReq(req, 'validation.tooLong', { max: COLUMN_MAX.firstName })),
    body('lastName').trim().notEmpty().withMessage((v, { req }) => tReq(req, 'validation.lastNameRequired'))
        .bail().matches(NAME_PATTERN).withMessage((v, { req }) => tReq(req, 'validation.invalidName'))
        .isLength({ max: COLUMN_MAX.lastName }).withMessage((v, { req }) => tReq(req, 'validation.tooLong', { max: COLUMN_MAX.lastName })),
    // No normalizeEmail(): it strips dots and +tags from Gmail addresses, which
    // rewrites what the user typed, stores a different address than they entered,
    // and echoes the mangled value back into the form on a validation error.
    // MySQL's case-insensitive collation still makes the UNIQUE index on email
    // catch case-only duplicates.
    body('email').trim().isEmail().withMessage((v, { req }) => tReq(req, 'validation.invalidEmail'))
        .isLength({ max: COLUMN_MAX.email }).withMessage((v, { req }) => tReq(req, 'validation.tooLong', { max: COLUMN_MAX.email })),
    body('phone').trim().matches(/^[0-9+\-() ]{7,20}$/).withMessage((v, { req }) => tReq(req, 'validation.invalidPhone')),
    body('password').isLength({ min: 8 }).withMessage((v, { req }) => tReq(req, 'validation.passwordMinLength')),
    body('acceptTerms').equals('on').withMessage((v, { req }) => tReq(req, 'validation.acceptTermsRequired')),
    body('email').custom(async (email, { req }) => {
        const [rows] = await pool.query('SELECT id FROM `user` WHERE email = ?', [email]);
        if (rows.length > 0) {
            throw new Error(tReq(req, 'validation.emailExists'));
        }
    }),
];

const loginValidators = [
    // Must match registerValidators: normalizing here but not there (or vice versa)
    // would mean the lookup never finds the row that registration inserted.
    body('email').trim().isEmail().withMessage((v, { req }) => tReq(req, 'validation.invalidEmail')),
    body('password').notEmpty().withMessage((v, { req }) => tReq(req, 'validation.passwordRequired')),
];

function fieldErrors(validationErrorArray) {
    const errors = {};
    for (const err of validationErrorArray) {
        if (!errors[err.path]) {
            errors[err.path] = err.msg;
        }
    }
    return errors;
}

async function register(req, res, next) {
    const result = validationResult(req);

    if (!result.isEmpty()) {
        res.status(400);
        return renderPage(res, next, 'register', {
            title: res.locals.t('auth.registerTitle'),
            activeNav: null,
            errors: fieldErrors(result.array()),
            formData: req.body,
        });
    }

    try {
        const { firstName, lastName, email, phone, password } = req.body;
        const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

        // role is a literal in the SQL, never a bound value from req.body — a client
        // cannot register itself as 'admin' no matter what the form submits.
        const [insertResult] = await pool.query(
            "INSERT INTO `user` (email, phone, password, first_name, last_name, role, is_active) VALUES (?, ?, ?, ?, ?, 'customer', TRUE)",
            [email, phone, passwordHash, firstName, lastName]
        );

        req.session.regenerate((err) => {
            if (err) return next(err);
            req.session.user = {
                id: insertResult.insertId,
                email,
                firstName,
                lastName,
                role: 'customer',
                avatarVersion: null, // a new account has no profile picture yet
            };
            // registration has no "Remember me"; the default lifetime applies
            req.session.save((saveErr) => {
                if (saveErr) return next(saveErr);
                res.redirect('/dashboard');
            });
        });
    } catch (err) {
        // The uniqueness validator above is a SELECT, so two concurrent registrations
        // for the same address can both pass it and race to the INSERT. The UNIQUE
        // index on email is what actually guarantees correctness; this turns the
        // resulting driver error into the same friendly message the pre-check gives,
        // instead of a 500 that leaks the constraint name.
        if (err.code === 'ER_DUP_ENTRY') {
            res.status(400);
            return renderPage(res, next, 'register', {
                title: res.locals.t('auth.registerTitle'),
                activeNav: null,
                errors: { email: res.locals.t('validation.emailExists') },
                formData: req.body,
            });
        }
        next(err);
    }
}

async function login(req, res, next) {
    const result = validationResult(req);

    if (!result.isEmpty()) {
        res.status(400);
        return renderPage(res, next, 'login', {
            title: res.locals.t('auth.loginTitle'),
            activeNav: null,
            error: res.locals.t('validation.invalidLogin'),
            // email only — never hand the password back to the page, same as the
            // credential-failure path below
            formData: { email: req.body.email },
        });
    }

    try {
        const { email, password } = req.body;
        const [rows] = await pool.query(
            `SELECT id, email, password, first_name, last_name, role, is_active,
                    UNIX_TIMESTAMP(avatar_uploaded_at) AS avatar_version
             FROM \`user\` WHERE email = ?`,
            [email]
        );
        const user = rows[0];

        // always compare, even with no user — see DUMMY_PASSWORD_HASH above
        const passwordMatches = await bcrypt.compare(
            password,
            user ? user.password : DUMMY_PASSWORD_HASH
        );

        if (!user || !user.is_active || !passwordMatches) {
            res.status(400);
            return renderPage(res, next, 'login', {
                title: res.locals.t('auth.loginTitle'),
                activeNav: null,
                error: res.locals.t('validation.invalidLogin'),
                formData: { email },
            });
        }

        req.session.regenerate((err) => {
            if (err) return next(err);
            req.session.user = {
                id: user.id,
                email: user.email,
                firstName: user.first_name,
                lastName: user.last_name,
                role: user.role,
                // Profile picture version for the nav avatar (Task 16, utils/avatar.js);
                // null = no picture. Kept current by avatarController.js.
                avatarVersion: avatarVersion(user.avatar_version),
            };

            // "Remember me" only changes how long the session lives: six months
            // when ticked, one day otherwise. The checkbox is never trusted for
            // anything beyond this.
            req.session.cookie.maxAge = req.body.remember
                ? SESSION_MAX_AGE_REMEMBER
                : SESSION_MAX_AGE_DEFAULT;

            // write the session row before redirecting, so the very next request
            // (the redirect's GET /dashboard, or /admin for an admin) is guaranteed to
            // find it in MySQL
            req.session.save((saveErr) => {
                if (saveErr) return next(saveErr);
                res.redirect(homeFor(req.session.user));
            });
        });
    } catch (err) {
        next(err);
    }
}

function logout(req, res, next) {
    req.session.destroy((err) => {
        if (err) return next(err);
        res.clearCookie('connect.sid');
        res.redirect('/');
    });
}

module.exports = { registerValidators, loginValidators, register, login, logout };
