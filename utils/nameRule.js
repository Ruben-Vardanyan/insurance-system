// What a first or last name may contain: letters from any alphabet — Armenian, Latin and
// Cyrillic are all in daily use here (Արամ, Aram, Арам) — with a single space, hyphen or
// apostrophe allowed BETWEEN letters, for names like "Ter-Petrosyan", "O'Brien" or
// "Anna Maria". No digits or symbols, and nothing that is only separators.
//
//   \p{L}  any letter, in any script
//   \p{M}  combining marks, so a letter typed as letter + accent still counts as one
//
// Used by both forms that write user.first_name / last_name: registration
// (authController.js) and the profile edit (profileController.js). public/js/pages/
// register.js repeats the same pattern for its instant client-side check.
const NAME_PATTERN = /^[\p{L}\p{M}]+(?:[ '’-][\p{L}\p{M}]+)*$/u;

module.exports = { NAME_PATTERN };
