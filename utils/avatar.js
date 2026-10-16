// Profile pictures (Task 16).
//
// A user's picture lives in their own folder, storage/uploads/avatars/<user id>/<uuid>.webp —
// outside public/ (CLAUDE.md), served only by GET /users/:id/avatar
// (controllers/avatarController.js). Two columns on `user` describe it, both NULL for "no
// picture" (a CHECK keeps them in step):
//
//   - avatar_path: where the file is, relative to storage/uploads/ — e.g.
//     avatars/12/<uuid>.webp, resolved by avatarDiskPath. A random name, so a
//     new upload is a NEW file, never an overwrite: the old picture stays intact until the
//     database has committed to the new one (and is then deleted), so a failed upload can't
//     leave the row pointing at a half-written or missing file.
//   - avatar_uploaded_at: the version. Its Unix time — always read as
//     UNIX_TIMESTAMP(avatar_uploaded_at), computed by the database, never by converting the
//     DATETIME in JavaScript, so it can't shift with a time zone or a DST change — is the ?v=
//     on every URL that shows the picture. A new upload is a new URL, so every page shows it
//     at once — the old URL's cached copy is simply never asked for again.
//
// SQL that needs a user's picture selects `UNIX_TIMESTAMP(avatar_uploaded_at) AS
// avatar_version` and hands that to avatarUrl(). Only serving the file needs avatar_path.
//
// Pictures uploaded before the per-user folders (Task 16b) keep their old flat name,
// avatars/<user id>-<version>.webp, in avatar_path until their next upload — the migration
// pointed avatar_path at them rather than moving files.
//
// Every upload is re-encoded here, never stored as sent: decoded by sharp, auto-rotated
// from its EXIF orientation, cropped to a 256×256 square and written as WebP. Re-encoding
// drops ALL metadata — sharp only keeps it when asked to — which matters because pictures
// are public (they appear next to reviews) and a phone photo's EXIF can carry the exact GPS
// location it was taken at.
const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const sharp = require('sharp');
const { detectFileType } = require('./fileSignature');

const UPLOADS_ROOT = path.join(__dirname, '..', 'storage', 'uploads');
const AVATAR_ROOT = path.join(UPLOADS_ROOT, 'avatars');
const AVATAR_SIZE = 256;
const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

// What sharp can decode, out of what utils/fileSignature.js can recognise — BMP is a
// recognised image but sharp can't read it, so it isn't accepted here (unlike company logos,
// which are stored as uploaded). Checked against the real bytes, never the file name or the
// browser's claimed type.
const ALLOWED_AVATAR_TYPES = ['jpg', 'png', 'gif', 'webp'];

// A decompression-bomb guard: a 2 MB PNG can still declare a 30000×30000 image. 50M pixels
// still covers a 50-megapixel phone photo.
const MAX_INPUT_PIXELS = 50 * 1000 * 1000;

class InvalidAvatarError extends Error {}

function avatarUserDir(userId) {
    return path.join(AVATAR_ROOT, String(userId));
}

// A fresh avatar_path for a new upload — what gets stored in the row.
function newAvatarPath(userId) {
    return `avatars/${userId}/${crypto.randomUUID()}.webp`;
}

// A stored avatar_path -> the file on disk. avatar_path is only ever written by this
// module (newAvatarPath) or the migration, never from client input.
function avatarDiskPath(storedPath) {
    return path.join(UPLOADS_ROOT, storedPath);
}

// The selected avatar_version (UNIX_TIMESTAMP — mysql2 returns it as a number, or as a
// string when it carries a fractional part) -> the integer used in file names and URLs,
// or null for "no picture".
function avatarVersion(rawVersion) {
    if (rawVersion === null || rawVersion === undefined) return null;
    const version = Math.trunc(Number(rawVersion));
    return Number.isFinite(version) && version > 0 ? version : null;
}

// The URL every page uses for a user's picture, or null when they have none (the page then
// shows the first-name initial instead).
function avatarUrl(userId, rawVersion) {
    const version = avatarVersion(rawVersion);
    return version ? `/users/${userId}/avatar?v=${version}` : null;
}

// Uploaded bytes -> the WebP that gets stored. Throws InvalidAvatarError for anything that
// isn't an image sharp can decode (including bytes that claim to be one).
async function processAvatar(buffer) {
    if (!ALLOWED_AVATAR_TYPES.includes(detectFileType(buffer))) {
        throw new InvalidAvatarError('Not a JPG, PNG, GIF or WebP image.');
    }
    try {
        return await sharp(buffer, { limitInputPixels: MAX_INPUT_PIXELS })
            .rotate() // apply the EXIF orientation before the metadata is dropped
            .resize(AVATAR_SIZE, AVATAR_SIZE, { fit: 'cover' })
            .webp({ quality: 82 })
            .toBuffer();
    } catch (err) {
        // A truncated or corrupt file passes the signature check but fails to decode.
        throw new InvalidAvatarError(err.message);
    }
}

// The processed picture, written to its final place (creating the user's folder on first
// upload). Called inside the upload's transaction, before the commit.
async function writeAvatarFile(storedPath, webp) {
    const diskPath = avatarDiskPath(storedPath);
    await fs.mkdir(path.dirname(diskPath), { recursive: true });
    await fs.writeFile(diskPath, webp);
}

// Deletes this user's picture files except the one at keepStoredPath (pass null to delete
// them all, along with the user's folder). Clears the whole folder rather than just the
// previous file, so anything left behind by an earlier interrupted cleanup goes too — and
// any pre-Task-16b flat file, avatars/<user id>-<version>.webp. Best-effort, run only AFTER
// the database change has committed: the database is the source of truth, so an
// interruption here can only leave an orphaned file, never a row pointing at a file that's
// gone. So it never throws — the request has already succeeded. A file that can't be
// deleted right now (on Windows, EBUSY while another program has it open) is logged and
// left for the next upload or removal, which clears the folder again.
async function removeAvatarFiles(userId, keepStoredPath = null) {
    const keep = keepStoredPath ? avatarDiskPath(keepStoredPath) : null;
    const userDir = avatarUserDir(userId);

    const inFolder = (await fs.readdir(userDir).catch(() => [])).map((name) => path.join(userDir, name));
    const legacy = (await fs.readdir(AVATAR_ROOT).catch(() => []))
        .filter((name) => name.startsWith(`${userId}-`) && name.endsWith('.webp'))
        .map((name) => path.join(AVATAR_ROOT, name));

    const results = await Promise.allSettled(
        [...inFolder, ...legacy]
            .filter((file) => file !== keep)
            .map((file) => fs.rm(file, { force: true }))
    );
    for (const result of results) {
        if (result.status === 'rejected') {
            console.warn(`Could not delete an old profile picture of user ${userId}: ${result.reason.message}`);
        }
    }

    // Removing the picture altogether: drop the now-empty folder too (fails harmlessly if a
    // file above couldn't be deleted).
    if (!keep) {
        await fs.rmdir(userDir).catch(() => {});
    }
}

module.exports = {
    AVATAR_ROOT,
    AVATAR_SIZE,
    AVATAR_MAX_BYTES,
    ALLOWED_AVATAR_TYPES,
    InvalidAvatarError,
    newAvatarPath,
    avatarDiskPath,
    avatarVersion,
    avatarUrl,
    processAvatar,
    writeAvatarFile,
    removeAvatarFiles,
};
