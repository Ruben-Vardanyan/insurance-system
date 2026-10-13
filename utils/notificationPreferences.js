// The five notification categories a customer can toggle (Task 10) — one shared source
// for the profile page (rendering/saving the toggles) and every notification-writing call
// site (deciding whether to actually create a row), so a category can never mean one thing
// on the settings page and another at write time.
//
// policyRenewal and the two marketing categories currently gate nothing: no live code path
// writes a renewal reminder or a promotional notification (see utils/notifications.js's own
// comment on isNotificationEnabled). They still save/load correctly — a customer can turn
// them off today in anticipation of a feature this app doesn't ship yet — there's just
// nothing for them to suppress right now.
const PREFERENCE_DEFS = [
    { key: 'policyRenewal', defaultOn: true },
    { key: 'claimStatus', defaultOn: true },
    { key: 'paymentConfirmation', defaultOn: true },
    { key: 'newPolicyRecommendations', defaultOn: false },
    { key: 'promotionalOffers', defaultOn: false },
];

// storedPrefs: whatever came back from user.notification_preferences — an already-parsed
// object, a JSON string (mysql2 doesn't always hand back JSON columns parsed), or
// NULL/undefined for a row that predates the column or has never opened the toggle.
// A missing individual key (a category added after the user last saved) falls back to
// that category's own default rather than reading as "off".
function resolvePreferences(storedPrefs) {
    const raw = typeof storedPrefs === 'string' ? JSON.parse(storedPrefs) : storedPrefs || {};
    const resolved = {};
    for (const def of PREFERENCE_DEFS) {
        resolved[def.key] = raw[def.key] === undefined ? def.defaultOn : Boolean(raw[def.key]);
    }
    return resolved;
}

module.exports = { PREFERENCE_DEFS, resolvePreferences };
