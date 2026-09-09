// The AUTHORITATIVE file-type check for claim document uploads (Task 9). An extension
// and a client-sent mimetype are both just strings the browser chose — trivially spoofed
// by renaming a file. The actual bytes are not: every real jpg/png/pdf starts with one of
// these fixed byte sequences, and a renamed file simply won't have it.
//
// This can't run inside multer's fileFilter — that callback fires on stream metadata
// before any file content has arrived. It has to run after multer hands back a full
// buffer (memoryStorage), which is why the extension it returns is what the code storing
// the file uses to name it — never the client's original extension.
const SIGNATURES = [
    { ext: 'jpg', bytes: [0xFF, 0xD8, 0xFF] },
    { ext: 'png', bytes: [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A] },
    { ext: 'pdf', bytes: [0x25, 0x50, 0x44, 0x46] },
];

function detectFileType(buffer) {
    for (const { ext, bytes } of SIGNATURES) {
        if (buffer.length >= bytes.length && bytes.every((byte, i) => buffer[i] === byte)) {
            return ext;
        }
    }
    return null;
}

module.exports = { detectFileType };
