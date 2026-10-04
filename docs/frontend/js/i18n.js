// i18n.js — translations and number/date formatting.
// Dictionaries come from locales/{am,en,ru}.js, which
// define window.I18N.<code>. Language is remembered in localStorage and the page reloads
// when it changes, so every script simply renders in the current language once.
//
// Markup hooks:
//   data-i18n="group.key"                       -> textContent
//   data-i18n-attr="placeholder:group.key;..."  -> attributes
//   data-i18n-params='{"count":3}'              -> {{token}} values for either
(function () {
    const LOCALES = ['am', 'en', 'ru'];
    const FALLBACK = 'am';
    const LOCALE_TAGS = {am: 'hy-AM', en: 'en-US', ru: 'ru-RU'};
    const LANG_ATTR = {am: 'hy', en: 'en', ru: 'ru'}; // <html lang> wants the real tag
    const NBSP = ' ';
    const DRAM = window.InsureData ? window.InsureData.DRAM : '֏';

    const stored = window.Store ? window.Store.read('locale', FALLBACK) : FALLBACK;
    const locale = LOCALES.includes(stored) ? stored : FALLBACK;
    document.documentElement.lang = LANG_ATTR[locale];

    function lookup(dict, key) {
        return key.split('.').reduce((node, part) => (node && typeof node === 'object' ? node[part] : undefined), dict);
    }

    function interpolate(str, params) {
        return str.replace(/\{\{(\w+)\}\}/g, (m, token) => (params && token in params ? String(params[token]) : m));
    }

    function t(key, params) {
        const dicts = window.I18N || {};
        let value = lookup(dicts[locale] || {}, key);
        if (typeof value !== 'string') value = lookup(dicts[FALLBACK] || {}, key);
        if (typeof value !== 'string') return key;
        return interpolate(value, params);
    }

    // Catalogue rows carry name_am / name_en / name_ru; fall back to Armenian when a
    // language is missing, same as the real app.
    function localize(row, field) {
        return row[`${field}_${locale}`] || row[`${field}_${FALLBACK}`] || '';
    }

    const numberFormat = new Intl.NumberFormat(LOCALE_TAGS[locale], {maximumFractionDigits: 0});

    // "45 000 ֏" — a no-break space keeps the symbol next to its number.
    function formatAmd(amount) {
        return `${numberFormat.format(Number(amount))}${NBSP}${DRAM}`;
    }

    // Cards have no room for "5,000,000 ֏", so millions are abbreviated: 5M / 15M / 80M.
    function formatCoverage(amount) {
        const value = Number(amount);
        if (value < 1000000) return formatAmd(value);
        return `${numberFormat.format(value / 1000000)}${t('policy.millionSuffix')}${NBSP}${DRAM}`;
    }

    function formatDurationRange(minDays, maxDays) {
        return `${numberFormat.format(minDays)}–${numberFormat.format(maxDays)} ${t('policy.daysShort')}`;
    }

    // Some browser builds ship no Armenian ICU data and would print English month names.
    const HY_MONTHS = ['հունվարի', 'փետրվարի', 'մարտի', 'ապրիլի', 'մայիսի', 'հունիսի',
        'հուլիսի', 'օգոստոսի', 'սեպտեմբերի', 'հոկտեմբերի', 'նոյեմբերի', 'դեկտեմբերի'];

    function formatDate(date) {
        if (locale === 'am') {
            const d = new Date(date);
            return `${d.getDate()} ${HY_MONTHS[d.getMonth()]}, ${d.getFullYear()} թ.`;
        }
        return new Intl.DateTimeFormat(LOCALE_TAGS[locale], {year: 'numeric', month: 'long', day: 'numeric'})
            .format(new Date(date));
    }

    function escapeHtml(value) {
        return String(value).replace(/[&<>"']/g, (c) => (
            {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]
        ));
    }

    function parseParams(el) {
        if (!el.dataset.i18nParams) return undefined;
        try {
            return JSON.parse(el.dataset.i18nParams);
        } catch (e) {
            return undefined;
        }
    }

    function apply(root) {
        const scope = root || document;
        scope.querySelectorAll('[data-i18n]').forEach((el) => {
            const text = t(el.dataset.i18n, parseParams(el));
            el.textContent = el.tagName === 'TITLE' ? `InsureNow — ${text}` : text;
        });
        scope.querySelectorAll('[data-i18n-attr]').forEach((el) => {
            const params = parseParams(el);
            el.dataset.i18nAttr.split(';').forEach((pair) => {
                const idx = pair.indexOf(':');
                if (idx > 0) el.setAttribute(pair.slice(0, idx).trim(), t(pair.slice(idx + 1).trim(), params));
            });
        });
    }

    function setLocale(code) {
        if (!LOCALES.includes(code) || code === locale) return;
        window.Store.write('locale', code);
        window.location.reload();
    }

    window.I18n = {
        locale,
        LOCALES,
        LOCALE_TAGS,
        t,
        localize,
        apply,
        setLocale,
        escapeHtml,
        formatAmd,
        formatCoverage,
        formatDurationRange,
        formatDate,
        numberFormat,
        exactFormat: new Intl.NumberFormat(LOCALE_TAGS[locale], {maximumFractionDigits: 2}),
    };
    window.t = t;
    window.esc = escapeHtml;
})();
