// GET/POST /profile — the account's own personal info, notification preferences, and
// password. Three independent forms on one page, so a failure in one re-renders the whole
// page (profileViewData reloads everything) without disturbing what the other two show.
const bcrypt = require('bcrypt');
const { body, validationResult } = require('express-validator');
const pool = require('../config/db');
const renderPage = require('../utils/renderPage');
const { formatDate } = require('../utils/format');
const { resolveLocale, translate } = require('../middleware/i18n');

const BCRYPT_ROUNDS = 12;

// Fixed five categories — same set the profile page has always shown (Task 3's wireframe),
// now backed by user.notification_preferences instead of being purely decorative. NOT
// enforced anywhere: every notification-writing transaction elsewhere in this app keeps
// writing unconditionally regardless of these toggles (see docs/db/insurance_db.sql's
// comment on the column). defaultOn matches the wireframe's own defaults for a user who has
// never touched this card, i.e. whose stored value is NULL.
const PREFERENCE_DEFS = [
    { key: 'policyRenewal', defaultOn: true },
    { key: 'claimStatus', defaultOn: true },
    { key: 'paymentConfirmation', defaultOn: true },
    { key: 'newPolicyRecommendations', defaultOn: false },
    { key: 'promotionalOffers', defaultOn: false },
];

function tReq(req, key) {
    return translate(resolveLocale(req), key);
}

function fieldErrors(validationErrorArray) {
    const errors = {};
    for (const err of validationErrorArray) {
        if (!errors[err.path]) {
            errors[err.path] = err.msg;
        }
    }
    return errors;
}

const profileValidators = [
    body('firstName').trim().notEmpty().withMessage((v, { req }) => tReq(req, 'validation.firstNameRequired')),
    body('lastName').trim().notEmpty().withMessage((v, { req }) => tReq(req, 'validation.lastNameRequired')),
    body('email').trim().isEmail().withMessage((v, { req }) => tReq(req, 'validation.invalidEmail')),
    body('phone').trim().matches(/^[0-9+\-() ]{7,20}$/).withMessage((v, { req }) => tReq(req, 'validation.invalidPhone')),
    // Billing fields are OPTIONAL here, unlike checkout's own identical-looking
    // utils/billingValidators.js — those stay required (decision D27), but a customer who
    // hasn't purchased anything yet has never been asked for these and must still be able
    // to save their name/phone without also supplying a billing address and an ID document
    // number up front. If they ARE filled in, idDocumentNumber still gets the same length
    // check checkout applies, so a garbage value can't slip through either path.
    body('country').trim(),
    body('city').trim(),
    body('address').trim(),
    body('idDocumentNumber').trim().optional({ checkFalsy: true })
        .isLength({ min: 4, max: 50 }).withMessage((v, { req }) => tReq(req, 'validation.idDocumentRequired')),
    // Excludes the user's own row, unlike registerValidators' identical check — editing
    // your profile without changing your email must not trip over your own existing row.
    body('email').custom(async (email, { req }) => {
        const [rows] = await pool.query('SELECT id FROM `user` WHERE email = ? AND id != ?', [email, req.session.user.id]);
        if (rows.length > 0) {
            throw new Error(tReq(req, 'validation.emailExists'));
        }
    }),
];

const passwordValidators = [
    body('currentPassword').notEmpty().withMessage((v, { req }) => tReq(req, 'validation.currentPasswordRequired')),
    body('newPassword').isLength({ min: 8 }).withMessage((v, { req }) => tReq(req, 'validation.passwordMinLength')),
    body('confirmPassword').custom((value, { req }) => value === req.body.newPassword)
        .withMessage((v, { req }) => tReq(req, 'validation.passwordMismatch')),
];

// Reloaded on every render (GET, and every POST's failure path) so the page always shows
// real, current data — never an echo of a half-submitted form for the two cards that
// weren't the one being submitted.
async function loadProfileViewData(userId, { locale }) {
    const [rows] = await pool.query(
        `SELECT first_name, last_name, email, phone, country, city, address,
                id_document_number, notification_preferences, created_at
         FROM \`user\` WHERE id = ?`,
        [userId]
    );
    const row = rows[0];

    // mysql2 doesn't always hand back a JSON column already parsed — same defensive
    // parse utils/notifications.js's resolveNotificationText uses for notification.params.
    const storedPrefs = typeof row.notification_preferences === 'string'
        ? JSON.parse(row.notification_preferences)
        : row.notification_preferences || {};

    return {
        user: {
            firstName: row.first_name,
            lastName: row.last_name,
            email: row.email,
            phone: row.phone || '',
            country: row.country || '',
            city: row.city || '',
            address: row.address || '',
            idDocumentNumber: row.id_document_number || '',
            memberSinceLabel: formatDate(row.created_at, locale),
        },
        preferences: PREFERENCE_DEFS.map((def) => ({
            key: def.key,
            on: storedPrefs[def.key] === undefined ? def.defaultOn : Boolean(storedPrefs[def.key]),
        })),
    };
}

// ---------------------------------------------------------------------------
// GET /profile
// ---------------------------------------------------------------------------

async function showProfile(req, res, next) {
    const { t, locale } = res.locals;

    try {
        const data = await loadProfileViewData(req.session.user.id, { locale });
        renderPage(res, next, 'profile', {
            title: t('profile.title'),
            activeNav: 'Profile',
            ...data,
            errors: {},
            passwordErrors: {},
        });
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// POST /profile — personal info
// ---------------------------------------------------------------------------

async function updateProfile(req, res, next) {
    const { t, locale } = res.locals;
    const userId = req.session.user.id;

    try {
        const result = validationResult(req);
        if (!result.isEmpty()) {
            const data = await loadProfileViewData(userId, { locale });
            res.status(400);
            return renderPage(res, next, 'profile', {
                title: t('profile.title'),
                activeNav: 'Profile',
                ...data,
                // Echo what was actually submitted, same reasoning register.ejs's formData
                // does — a correction shouldn't wipe the fields that were already right.
                user: { ...data.user, ...req.body },
                errors: fieldErrors(result.array()),
                passwordErrors: {},
            });
        }

        const { firstName, lastName, email, phone, country, city, address, idDocumentNumber } = req.body;
        await pool.query(
            `UPDATE \`user\`
             SET first_name = ?, last_name = ?, email = ?, phone = ?,
                 country = ?, city = ?, address = ?, id_document_number = ?
             WHERE id = ?`,
            [firstName.trim(), lastName.trim(), email.trim(), phone.trim(),
                country.trim(), city.trim(), address.trim(), idDocumentNumber.trim(), userId]
        );

        // The nav avatar/menu read req.session.user, not the database, on every other
        // page — a name or email change must show up immediately, not after the next login.
        req.session.user.firstName = firstName.trim();
        req.session.user.lastName = lastName.trim();
        req.session.user.email = email.trim();
        req.session.save((err) => {
            if (err) return next(err);
            res.redirect('/profile');
        });
    } catch (err) {
        // Same race as authController.js's register: the uniqueness check above is a
        // SELECT, so two concurrent edits to the same new email can both pass it.
        if (err.code === 'ER_DUP_ENTRY') {
            const data = await loadProfileViewData(userId, { locale });
            res.status(400);
            return renderPage(res, next, 'profile', {
                title: t('profile.title'),
                activeNav: 'Profile',
                ...data,
                user: { ...data.user, ...req.body },
                errors: { email: t('validation.emailExists') },
                passwordErrors: {},
            });
        }
        next(err);
    }
}

// ---------------------------------------------------------------------------
// POST /profile/password
// ---------------------------------------------------------------------------

async function updatePassword(req, res, next) {
    const { t, locale } = res.locals;
    const userId = req.session.user.id;

    try {
        const result = validationResult(req);
        if (!result.isEmpty()) {
            const data = await loadProfileViewData(userId, { locale });
            res.status(400);
            return renderPage(res, next, 'profile', {
                title: t('profile.title'),
                activeNav: 'Profile',
                ...data,
                errors: {},
                passwordErrors: fieldErrors(result.array()),
            });
        }

        const [rows] = await pool.query('SELECT password FROM `user` WHERE id = ?', [userId]);
        const matches = await bcrypt.compare(req.body.currentPassword, rows[0].password);
        if (!matches) {
            const data = await loadProfileViewData(userId, { locale });
            res.status(400);
            return renderPage(res, next, 'profile', {
                title: t('profile.title'),
                activeNav: 'Profile',
                ...data,
                errors: {},
                passwordErrors: { currentPassword: t('validation.currentPasswordIncorrect') },
            });
        }

        const passwordHash = await bcrypt.hash(req.body.newPassword, BCRYPT_ROUNDS);
        await pool.query('UPDATE `user` SET password = ? WHERE id = ?', [passwordHash, userId]);

        res.redirect('/profile');
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// POST /profile/notifications
// ---------------------------------------------------------------------------

async function updatePreferences(req, res, next) {
    const userId = req.session.user.id;

    try {
        // Unchecked checkboxes submit nothing at all, so absence means "off" — never
        // read a missing key as "leave whatever it already was".
        const prefs = {};
        for (const def of PREFERENCE_DEFS) {
            prefs[def.key] = req.body[def.key] === 'on';
        }

        await pool.query(
            'UPDATE `user` SET notification_preferences = ? WHERE id = ?',
            [JSON.stringify(prefs), userId]
        );

        res.redirect('/profile');
    } catch (err) {
        next(err);
    }
}

module.exports = {
    profileValidators,
    passwordValidators,
    showProfile,
    updateProfile,
    updatePassword,
    updatePreferences,
};
