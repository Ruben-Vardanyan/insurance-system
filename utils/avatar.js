// Profile pictures (Task 16).
//
// A user's picture lives at storage/uploads/avatars/<user id>-<version>.webp — outside
// public/ (CLAUDE.md), served only by GET /users/:id/avatar (controllers/avatarController.js).
// `user`.avatar_updated_at is the version: NULL means "no picture", and otherwise its Unix
// time — always read as UNIX_TIMESTAMP(avatar_updated_at), computed by the database, never
// by converting the DATETIME in JavaScript, so it can't shift with a time zone or a DST
// change between the write and a later read — is both part of the file name and the ?v=
// on every URL that shows it. So:
//
//   - a new upload is a NEW file, never an overwrite: the old picture stays intact until the
//     database has committed to the new one (and is then deleted), so a failed upload can't
//     leave the row pointing at a half-written or missing file;
//   - a new upload is a new URL, so every page shows it at once — the old URL's cached copy
//     is simply never asked for again.
//
// SQL that needs a user's picture selects `UNIX_TIMESTAMP(avatar_updated_at) AS
// avatar_version` and hands that to avatarUrl().
//
// Every upload is re-encoded here, never stored as sent: decoded by sharp, auto-rotated
// from its EXIF orientation, cropped to a 256×256 square and written as WebP. Re-encoding
// drops ALL metadata — sharp only keeps it when asked to — which matters because pictures
// are public (they appear next to reviews) and a phone photo's EXIF can carry the exact GPS
// location it was taken at.
const fs = require('fs/promises');
const path = require('path');
const sharp = require('sharp');
const { detectFileType } = require('./fileSignature');

const AVATAR_ROOT = path.join(__dirname, '..', 'storage', 'uploads', 'avatars');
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

function avatarFileName(userId, version) {
    return `${userId}-${version}.webp`;
}

function avatarPath(userId, version) {
    return path.join(AVATAR_ROOT, avatarFileName(userId, version));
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

// The processed picture, written under a temporary name before its version is known (the
// version comes from the database, inside the upload's transaction). Returns that path.
async function writeTempAvatar(userId, webp) {
    await fs.mkdir(AVATAR_ROOT, { recursive: true });
    const tempPath = path.join(AVATAR_ROOT, `${userId}.upload-${process.pid}-${Date.now()}.tmp`);
    await fs.writeFile(tempPath, webp);
    return tempPath;
}

// Deletes this user's picture files except the one named by keepVersion (pass null to
// delete them all). Best-effort, run only AFTER the database change has committed: the
// database is the source of truth, so an interruption here can only leave an orphaned file,
// never a row pointing at a file that's gone.
async function removeAvatarFiles(userId, keepVersion = null) {
    const keep = keepVersion ? avatarFileName(userId, keepVersion) : null;
    const entries = await fs.readdir(AVATAR_ROOT).catch(() => []);
    await Promise.all(
        entries
            .filter((name) => name.startsWith(`${userId}-`) && name.endsWith('.webp') && name !== keep)
            .map((name) => fs.rm(path.join(AVATAR_ROOT, name), { force: true }))
    );
}

module.exports = {
    AVATAR_ROOT,
    AVATAR_SIZE,
    AVATAR_MAX_BYTES,
    ALLOWED_AVATAR_TYPES,
    InvalidAvatarError,
    avatarPath,
    avatarVersion,
    avatarUrl,
    processAvatar,
    writeTempAvatar,
    removeAvatarFiles,
};
