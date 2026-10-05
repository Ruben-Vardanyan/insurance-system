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

    // Same order as the real app (middleware/i18n.js resolveLocale): the saved choice, then
    // the browser's languages (its Accept-Language), then Armenian. Browsers send 'hy' for
    // Armenian, never the app's internal 'am' code.
    const BROWSER_MAP = {hy: 'am', en: 'en', ru: 'ru'};

    function browserLocale() {
        const tags = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''];
        for (const tag of tags) {
            const mapped = BROWSER_MAP[String(tag).toLowerCase().split('-')[0]];
            if (mapped) return mapped;
        }
        return null;
    }

    const stored = window.Store ? window.Store.read('locale', null) : null;
    const locale = LOCALES.includes(stored) ? stored : (browserLocale() || FALLBACK);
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

    // Chrome ships no Armenian number data either, so hy-AM silently falls back to "25,000".
    // The real app formats on the server (Node, full ICU), which gives CLDR's Armenian form:
    // digits grouped with a no-break space, comma for decimals ("25 000", "12,5"). Rebuild that
    // from en-US output so both look the same in every browser. Armenian also leaves 4-digit
    // numbers ungrouped (CLDR minimumGroupingDigits = 2): "8000", "3650", but "12 500".
    function numberFormatter(maximumFractionDigits) {
        const native = new Intl.NumberFormat(LOCALE_TAGS[locale], {maximumFractionDigits});
        if (locale !== 'am') return native;
        const grouped = new Intl.NumberFormat('en-US', {maximumFractionDigits});
        const plain = new Intl.NumberFormat('en-US', {maximumFractionDigits, useGrouping: false});
        return {
            format: (n) => (Math.abs(Number(n)) < 10000 ? plain : grouped).format(n)
                .replace(/[,.]/g, (c) => (c === ',' ? NBSP : ',')),
        };
    }

    const numberFormat = numberFormatter(0);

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
            el.textContent = el.tagName === 'TITLE' ? `${text} — InsureNow` : text;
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
        exactFormat: numberFormatter(2),
    };
    window.t = t;
    window.esc = escapeHtml;
})();
