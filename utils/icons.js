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

module.exports = { POLICY_TYPE_ICONS, policyTypeIcon, companyTileInitial };
