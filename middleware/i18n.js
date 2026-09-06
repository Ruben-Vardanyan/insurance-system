const am = require('../locales/am.json');
const en = require('../locales/en.json');
const ru = require('../locales/ru.json');
const { localize } = require('../utils/localize');

// require() caches JSON on first load, so this satisfies "load once at startup,
// not per-request" without any extra file-watching machinery.
const LOCALES = { am, en, ru };
const SUPPORTED = Object.keys(LOCALES);
const DEFAULT_LOCALE = 'am';

// Real browsers/OSes send the actual ISO 639-1 code for Armenian ('hy', e.g. 'hy-AM'),
// never the app's internal 'am' code ('am' is really Amharic's ISO code — see
// docs/BUILD_PLAN.md Task 4.5). Without this mapping, Accept-Language detection would
// silently never match a real Armenian user.
const ACCEPT_LANGUAGE_MAP = { hy: 'am', en: 'en', ru: 'ru' };

function localeFromAcceptLanguage(header) {
    if (!header) {
        return null;
    }
    // "hy-AM,hy;q=0.9,en;q=0.8" -> ["hy-AM", "hy", "en"], already in preference order
    const tags = header.split(',').map((part) => part.split(';')[0].trim().toLowerCase());
    for (const tag of tags) {
        const primary = tag.split('-')[0];
        const mapped = ACCEPT_LANGUAGE_MAP[primary];
        if (mapped) {
            return mapped;
        }
    }
    return null;
}

function resolveLocale(req) {
    const cookieLocale = req.cookies && req.cookies.locale;
    if (SUPPORTED.includes(cookieLocale)) {
        return cookieLocale;
    }
    const headerLocale = localeFromAcceptLanguage(req.headers['accept-language']);
    if (headerLocale) {
        return headerLocale;
    }
    return DEFAULT_LOCALE;
}

function lookup(bundle, key) {
    return key.split('.').reduce((value, part) => (value && typeof value === 'object' ? value[part] : undefined), bundle);
}

function interpolate(str, params) {
    if (!params) {
        return str;
    }
    return str.replace(/\{\{(\w+)\}\}/g, (match, token) => (token in params ? params[token] : match));
}

function translate(locale, key, params) {
    const bundle = LOCALES[locale] || LOCALES[DEFAULT_LOCALE];
    let value = lookup(bundle, key);
    if (value === undefined) {
        value = lookup(LOCALES[DEFAULT_LOCALE], key);
    }
    if (value === undefined) {
        // never throw on a missing key — a raw key string is a visible-but-safe fallback
        return key;
    }
    return interpolate(value, params);
}

// Attaches locale/t/originalUrl to res.locals for every view, including CSRF-failure
// re-renders — mirrors why attachCurrentUser (middleware/auth.js) runs before csrf().
function attachI18n(req, res, next) {
    const locale = resolveLocale(req);
    res.locals.locale = locale;
    res.locals.t = (key, params) => translate(locale, key, params);
    // policy/policy_type/insurance_company have no bare title/name column (see
    // docs/db/insurance_db.sql) — every read of one goes through this instead
    res.locals.localize = (row, field) => localize(row, field, locale);
    // nav.ejs's language-switcher form needs the current path to redirect back to
    res.locals.originalUrl = req.originalUrl;
    // nav.ejs's "Compare N/3" badge — the real count lives client-side in
    // localStorage (Task 7, public/js/compareSelection.js), which overwrites this
    // the moment it runs. 0 is the honest value for the one frame before that, or
    // for a visitor with JS disabled — every route used to hardcode a stale literal
    // 2 here, which was never true and would have been actively misleading now that
    // /compare is a real feature rather than a static mockup.
    res.locals.compareCount = 0;
    next();
}

module.exports = { attachI18n, resolveLocale, translate, SUPPORTED_LOCALES: SUPPORTED };
