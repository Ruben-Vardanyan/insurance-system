// Iconography is a presentation concern, deliberately kept out of the database
// (decision D1, docs/BUILD_PLAN.md Task 5). policy_type is a fixed five-row
// vocabulary that never grows at runtime — it is not in the admin CRUD — so an
// icon column would be a schema change that only ever stores constants.
//
// insurance_company IS editable by admins (Task 11), so companies get no map:
// they render logo_url when it is set, and fall back to an initial tile. That
// way a company added after this file was written still renders correctly.

// keyed by policy_type.id — see docs/db/seed_data.sql
const POLICY_TYPE_ICONS = {
    1: '🚗',  // Ավտո / Auto
    2: '🏥',  // Առողջություն / Health
    3: '💼',  // Կյանք / Life
    4: '🏠',  // Գույք / Property
    5: '✈️',  // Ճամփորդություն / Travel
};

// A reseeded database could shift the ids. A neutral document icon keeps the
// card looking intentional instead of rendering "undefined" next to the label.
const FALLBACK_ICON = '📄';

function policyTypeIcon(policyTypeId) {
    return POLICY_TYPE_ICONS[policyTypeId] || FALLBACK_ICON;
}

// Takes the ALREADY-localized name (localize(company, 'name')), so the tile
// shows "Ա" in Armenian and "A" in English for the same company.
function companyTileInitial(localizedName) {
    if (!localizedName) {
        return '?';
    }
    return [...localizedName.trim()][0].toUpperCase();
}

// Claim document uploads (Task 9.5): keyed by MIME-type CATEGORY rather than exact value,
// since detectFileType()/DOCUMENT_MIME_TYPES in claimController.js can grow new specific
// types without a matching new entry here every time. One classifier feeds both the icon
// and the friendly label below, so they can't drift out of sync with each other.
function fileTypeCategory(mimeType) {
    if (!mimeType) return 'other';
    if (mimeType.startsWith('image/')) return 'image';
    if (mimeType.startsWith('audio/')) return 'audio';
    if (mimeType.startsWith('video/')) return 'video';
    if (mimeType === 'application/pdf') return 'pdf';
    if (mimeType.includes('spreadsheetml') || mimeType === 'application/vnd.ms-excel') return 'excel';
    if (mimeType.includes('wordprocessingml') || mimeType === 'application/msword') return 'word';
    if (mimeType === 'text/plain') return 'text';
    return 'other';
}

const FILE_TYPE_ICONS = {
    image: '🖼️',
    audio: '🎵',
    video: '🎬',
    excel: '📊',
    word: '📝',
    pdf: FALLBACK_ICON,
    text: FALLBACK_ICON,
    other: FALLBACK_ICON,
};

function fileTypeIcon(mimeType) {
    return FILE_TYPE_ICONS[fileTypeCategory(mimeType)];
}

// The raw MIME type ("application/vnd.openxmlformats-officedocument.wordprocessingml.
// document") is what claim-detail/submit-claim used to show next to an uploaded file —
// accurate, but meaningless to a customer. t is passed in rather than imported so this
// module stays independent of any request, same as utils/format.js's formatCoverage.
function fileTypeLabel(mimeType, t) {
    return t(`claims.fileType.${fileTypeCategory(mimeType)}`);
}

module.exports = { POLICY_TYPE_ICONS, policyTypeIcon, companyTileInitial, fileTypeIcon, fileTypeLabel };
