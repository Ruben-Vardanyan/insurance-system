// Profile pictures (Task 16): upload / change, remove, and serve. How pictures are stored
// and versioned is in utils/avatar.js.
const fs = require('fs/promises');
const pool = require('../config/db');
const renderPage = require('../utils/renderPage');
const { loadProfileViewData } = require('./profileController');
const {
    InvalidAvatarError,
    newAvatarPath,
    avatarDiskPath,
    avatarVersion,
    processAvatar,
    writeAvatarFile,
    removeAvatarFiles,
} = require('../utils/avatar');

// A rejected picture comes back as a message on the profile page, the same way the other
// two profile forms re-render with their own field errors.
async function renderAvatarError(req, res, next, code) {
    const { t, locale } = res.locals;
    const data = await loadProfileViewData(req.session.user.id, { locale });
    res.status(400);
    return renderPage(res, next, 'profile', {
        title: t('profile.title'),
        activeNav: 'Profile',
        ...data,
        errors: {},
        passwordErrors: {},
        avatarError: t(`profile.avatar.errors.${code}`),
    });
}

// ---------------------------------------------------------------------------
// POST /profile/avatar — upload or replace. THE TRANSACTION.
// ---------------------------------------------------------------------------

// The picture is processed first (the slow part, and the part most likely to fail — outside
// any transaction). Then, in one transaction: point avatar_path at a new random file name
// and stamp avatar_uploaded_at, read back the version the database computed, write the file,
// commit. The write sits INSIDE the transaction on purpose (same order as claim documents in
// claimController.js): if it fails, the row rolls back and keeps pointing at the old
// picture, which is still on disk untouched. Only after the commit is the old file deleted.
// The row lock the UPDATE takes also queues two uploads from the same account one behind
// the other.
async function uploadAvatar(req, res, next) {
    try {
        const userId = req.session.user.id;

        if (req.avatarUploadError) {
            return await renderAvatarError(req, res, next, req.avatarUploadError);
        }
        if (!req.file) {
            return await renderAvatarError(req, res, next, 'noFile');
        }

        let webp;
        try {
            webp = await processAvatar(req.file.buffer);
        } catch (err) {
            if (err instanceof InvalidAvatarError) {
                return await renderAvatarError(req, res, next, 'invalidType');
            }
            throw err;
        }

        const storedPath = newAvatarPath(userId);
        let version;
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            await connection.query(
                'UPDATE `user` SET avatar_path = ?, avatar_uploaded_at = CURRENT_TIMESTAMP WHERE id = ?',
                [storedPath, userId]
            );
            const [[row]] = await connection.query(
                'SELECT UNIX_TIMESTAMP(avatar_uploaded_at) AS avatar_version FROM `user` WHERE id = ?',
                [userId]
            );
            version = avatarVersion(row.avatar_version);
            await writeAvatarFile(storedPath, webp);
            await connection.commit();
        } catch (err) {
            await connection.rollback();
            await fs.rm(avatarDiskPath(storedPath), { force: true });
            throw err;
        } finally {
            connection.release();
        }

        await removeAvatarFiles(userId, storedPath);

        // The nav reads the picture's version from the session on every page, same as it
        // reads the name — so it has to change here, not at the next login.
        req.session.user.avatarVersion = version;
        req.session.save((err) => {
            if (err) return next(err);
            res.redirect('/profile');
        });
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// POST /profile/avatar/delete — remove the picture.
// ---------------------------------------------------------------------------

// A single-statement UPDATE, no transaction needed (same precedent as updateUserAccount and
// updateCompany in adminController.js). The row first, the files after: if deleting them
// fails, nothing points at them any more.
async function removeAvatar(req, res, next) {
    try {
        const userId = req.session.user.id;
        await pool.query(
            'UPDATE `user` SET avatar_path = NULL, avatar_uploaded_at = NULL WHERE id = ?',
            [userId]
        );
        await removeAvatarFiles(userId);

        req.session.user.avatarVersion = null;
        req.session.save((err) => {
            if (err) return next(err);
            res.redirect('/profile');
        });
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// GET /users/:id/avatar — public: pictures appear next to reviews, which guests read.
// ---------------------------------------------------------------------------

async function serveAvatar(req, res, next) {
    try {
        const id = Number.parseInt(req.params.id, 10);
        if (!Number.isInteger(id) || id <= 0) {
            return next();
        }

        const [rows] = await pool.query(
            'SELECT avatar_path, UNIX_TIMESTAMP(avatar_uploaded_at) AS avatar_version FROM `user` WHERE id = ?',
            [id]
        );
        const version = rows.length > 0 ? avatarVersion(rows[0].avatar_version) : null;
        if (!version || !rows[0].avatar_path) {
            return next();
        }

        // Every page links the versioned URL (utils/avatar.js's avatarUrl), and a new upload
        // is a new version — so that URL's content never changes and can be cached for good.
        // Anything else (no ?v=, or an old one) must be revalidated.
        res.set('Cache-Control', String(req.query.v) === String(version)
            ? 'public, max-age=31536000, immutable'
            : 'no-cache');
        res.sendFile(avatarDiskPath(rows[0].avatar_path), (err) => {
            // The row says there's a picture but the file is gone: a 404, not a 500.
            if (err && !res.headersSent) next();
        });
    } catch (err) {
        next(err);
    }
}

module.exports = { uploadAvatar, removeAvatar, serveAvatar };
