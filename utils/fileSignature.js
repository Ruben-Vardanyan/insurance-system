// The AUTHORITATIVE file-type check for claim document uploads (Task 9, extended 9.5 to
// cover more images plus Word/Excel). An extension and a client-sent mimetype are both
// just strings the browser chose — trivially spoofed by renaming a file. The actual bytes
// are not: every real file of a given type starts with (or, for a couple of formats,
// structurally contains) one of these fixed byte sequences, and a renamed file simply
// won't have it.
//
// This can't run inside multer's fileFilter — that callback fires on stream metadata
// before any file content has arrived. It has to run after multer hands back a full
// buffer (memoryStorage), which is why the extension it returns is what the code storing
// the file uses to name it — never the client's original extension.
const SIGNATURES = [
    { ext: 'jpg', bytes: [0xFF, 0xD8, 0xFF] },
    { ext: 'png', bytes: [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A] },
    { ext: 'gif', bytes: [0x47, 0x49, 0x46, 0x38] }, // "GIF8" — covers both GIF87a and GIF89a
    { ext: 'bmp', bytes: [0x42, 0x4D] }, // "BM"
    { ext: 'pdf', bytes: [0x25, 0x50, 0x44, 0x46] },
    { ext: 'ogg', bytes: [0x4F, 0x67, 0x67, 0x53] }, // "OggS" — audio or video, both use .ogg here
    { ext: 'webm', bytes: [0x1A, 0x45, 0xDF, 0xA3] }, // EBML header — also Matroska's, but every
    // browser recorder (MediaRecorder) that produces this signature produces .webm, not .mkv,
    // so treating the signature itself as "webm" is the same practical call officeOpenXmlType()
    // below makes for a shared container format.
    { ext: 'mp3', bytes: [0x49, 0x44, 0x33] }, // "ID3" — an ID3v2 tag, present on most real MP3s
];

// A handful of formats don't have a byte value fixed enough for a plain SIGNATURES entry.

// A raw MPEG audio frame with no ID3 tag still starts with an 11-bit frame sync: 0xFF
// followed by a byte whose top three bits are all set.
function isMp3FrameSync(buffer) {
    return buffer.length >= 2 && buffer[0] === 0xFF && (buffer[1] & 0xE0) === 0xE0;
}

// RIFF containers put their real type tag at byte 8, not byte 0 — WAV and WEBP are both
// shaped this way, just with a different 4-byte tag.
function isRiffType(buffer, tag) {
    return (
        buffer.length >= 12 &&
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === tag
    );
}

// mp4/mov/m4a/m4v are all ISO Base Media File Format containers, identified by a "ftyp"
// box at byte 4 rather than byte 0. Not distinguishing the specific brand (mp4 vs mov vs
// m4a) — they're all real video/audio containers a phone or camera actually produces, and
// the app only needs "this is a legitimate media file", not which exact one.
function isFtypContainer(buffer) {
    return buffer.length >= 8 && buffer.subarray(4, 8).toString('ascii') === 'ftyp';
}

// .docx and .xlsx are both ZIP containers (signature "PK\x03\x04") — a byte match alone
// can't tell them apart, or tell either from a plain renamed .zip. Office's own packaging
// puts the document's real content under a package-specific folder — "word/" for a
// wordprocessing document, "xl/" for a spreadsheet — and a ZIP's per-entry file names are
// stored as literal, uncompressed text in its local file headers, which for a real Office
// file land near the start of the archive. Scanning for that folder name is not a formal
// parse of the ZIP structure, so a hand-crafted archive could in principle fake it — but
// nothing outside Office produces a file shaped this way, which is the same trust level
// this app already gives a value once one real structural check has passed (e.g. D41's
// atomic UPDATE trusting a status column it just verified, rather than re-deriving it).
function officeOpenXmlType(buffer) {
    const isZip = buffer.length >= 4 && [0x50, 0x4B, 0x03, 0x04].every((b, i) => buffer[i] === b);
    if (!isZip) return null;
    const head = buffer.subarray(0, 4096).toString('latin1');
    if (head.includes('word/')) return 'docx';
    if (head.includes('xl/')) return 'xlsx';
    return null;
}

// .txt has no magic bytes at all — it's just text — so it can't be checked the way every
// format above is. This is the one deliberately heuristic check in this file, and it runs
// LAST, only once every real signature above has already failed to match: a NUL byte is
// something a genuine text file essentially never contains but a binary one almost always
// does somewhere in its first few KB, and a control character below 0x20 (excluding the
// three whitespace ones a text file legitimately has — tab, LF, CR) is another. Multi-byte
// UTF-8 (Armenian, Russian, anything non-ASCII) is unaffected: every one of its bytes is
// >= 0x80, well clear of both checks.
function isPlainText(buffer) {
    if (buffer.length === 0) return false;
    const sample = buffer.subarray(0, Math.min(buffer.length, 8000));
    for (const byte of sample) {
        if (byte === 0x00) return false;
        if (byte < 0x20 && byte !== 0x09 && byte !== 0x0A && byte !== 0x0D) return false;
    }
    return true;
}

function detectFileType(buffer) {
    for (const { ext, bytes } of SIGNATURES) {
        if (buffer.length >= bytes.length && bytes.every((byte, i) => buffer[i] === byte)) {
            return ext;
        }
    }
    if (isRiffType(buffer, 'WEBP')) return 'webp';
    if (isRiffType(buffer, 'WAVE')) return 'wav';
    if (isFtypContainer(buffer)) return 'mp4';
    if (isMp3FrameSync(buffer)) return 'mp3';
    const officeType = officeOpenXmlType(buffer);
    if (officeType) return officeType;
    return isPlainText(buffer) ? 'txt' : null;
}

module.exports = { detectFileType };
