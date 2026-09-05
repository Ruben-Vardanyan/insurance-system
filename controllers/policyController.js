const pool = require('../config/db');
const renderPage = require('../utils/renderPage');
const { policyTypeIcon } = require('../utils/icons');
const { formatAmd, formatCoverage, formatDurationRange } = require('../utils/format');
const { toPolicyCard, toCompanyTile } = require('./companyController');
const { getCalculatorConfig, durationLabel } = require('../utils/calculatorConfig');
const { basePriceTerm, monthRangeOf } = require('../shared/pricing');

// Price slider bounds: the real base_price range across all 12 seeded policies
// (docs/db/seed_data.sql) — min 8,000 (Traveler Europe), max 120,000 (Auto Premium).
// Hardcoded rather than a live MIN/MAX(base_price) query — one avoided query against a
// static seed. Revisit once Task 11's admin CRUD can add policies outside this range.
const PRICE_MIN = 8000;
const PRICE_MAX = 120000;

// Max policies shown per page. 12 seeded rows / 6 = an even 2-page result (6 + 6), so
// COUNT/CEIL/OFFSET are demonstrably exercised rather than everything fitting on "page
// 1". Also divides evenly into full rows at every width this page's grid renders: it's
// 2-per-row down to 700px (base.css's own tier below 1020px, and this page's own
// override above it — see public/css/pages/policy-browse.css), so 6/2 = 3 full rows —
// no ragged last row.
const PAGE_SIZE = 6;

// Coverage/duration filters are checkbox groups (multi-select, OR'd together within the
// group). The request only ever supplies one of these fixed keys, used purely as a lookup
// into hardcoded SQL fragments below — never concatenated itself. Boundary values sit in
// the LOWER bucket, mirroring the convention the task spec itself uses for duration
// (short-term <= 90, multi-year > 365). See docs/BUILD_PLAN.md D13.
const COVERAGE_BUCKETS = {
    upto1m: 'p.max_coverage_amount <= 1000000',
    '1m10m': '(p.max_coverage_amount > 1000000 AND p.max_coverage_amount <= 10000000)',
    '10mplus': 'p.max_coverage_amount > 10000000',
};

const DURATION_BUCKETS = {
    short: 'p.max_duration_days <= 90',
    annual: '(p.max_duration_days > 90 AND p.max_duration_days <= 365)',
    multi: 'p.max_duration_days > 365',
};

// A checkbox group arrives as a bare string when exactly one box is checked, and as an
// array when more than one is — normalize both shapes to an array.
function toArray(value) {
    if (value === undefined) return [];
    return Array.isArray(value) ? value : [value];
}

function toFiniteNumber(value) {
    const n = Number.parseFloat(value);
    return Number.isFinite(n) ? n : null;
}

// ---------------------------------------------------------------------------
// GET /policies
// ---------------------------------------------------------------------------

async function listPolicies(req, res, next) {
    const { localize, t, locale } = res.locals;

    try {
        const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';

        const typeIdRaw = Number.parseInt(req.query.type, 10);
        const activeTypeId = Number.isInteger(typeIdRaw) && typeIdRaw > 0 ? typeIdRaw : null;

        // <= PRICE_MIN / >= PRICE_MAX mean "no bound", matching the slider's own resting
        // ends — a user who never touches it gets no price filter rather than an accidental
        // (and, for min, backwards — >= would exclude the cheapest real policy) one.
        const minPriceRaw = toFiniteNumber(req.query.minPrice);
        const minPrice = minPriceRaw !== null && minPriceRaw > PRICE_MIN
            ? minPriceRaw
            : null;

        const maxPriceRaw = toFiniteNumber(req.query.maxPrice);
        const maxPrice = maxPriceRaw !== null && maxPriceRaw >= 0 && maxPriceRaw < PRICE_MAX
            ? maxPriceRaw
            : null;

        const selectedCoverage = toArray(req.query.coverage)
            .filter((key) => Object.prototype.hasOwnProperty.call(COVERAGE_BUCKETS, key));

        const minRating = toFiniteNumber(req.query.minRating);

        const selectedDuration = toArray(req.query.duration)
            .filter((key) => Object.prototype.hasOwnProperty.call(DURATION_BUCKETS, key));

        // WHERE built once and reused for both the COUNT and the paginated SELECT below, so
        // the two can never silently disagree about which rows match.
        const conditions = ['p.is_active = TRUE'];
        const params = [];

        if (search) {
            conditions.push(`(
                p.title_am LIKE ? OR p.title_en LIKE ? OR p.title_ru LIKE ?
                OR c.name_am LIKE ? OR c.name_en LIKE ? OR c.name_ru LIKE ?
                OR pt.name_am LIKE ? OR pt.name_en LIKE ? OR pt.name_ru LIKE ?
            )`);
            const like = `%${search}%`;
            params.push(like, like, like, like, like, like, like, like, like);
        }

        if (activeTypeId) {
            conditions.push('p.policy_type_id = ?');
            params.push(activeTypeId);
        }

        if (minPrice !== null) {
            conditions.push('p.base_price >= ?');
            params.push(minPrice);
        }

        if (maxPrice !== null) {
            conditions.push('p.base_price <= ?');
            params.push(maxPrice);
        }

        if (selectedCoverage.length) {
            conditions.push(`(${selectedCoverage.map((key) => COVERAGE_BUCKETS[key]).join(' OR ')})`);
        }

        if (minRating !== null) {
            conditions.push('c.rating >= ?');
            params.push(minRating);
        }

        if (selectedDuration.length) {
            conditions.push(`(${selectedDuration.map((key) => DURATION_BUCKETS[key]).join(' OR ')})`);
        }

        const where = `WHERE ${conditions.join(' AND ')}`;

        const [countRows] = await pool.query(
            `SELECT COUNT(*) AS total
             FROM policy p
             JOIN insurance_company c ON c.id = p.company_id
             JOIN policy_type pt ON pt.id = p.policy_type_id
             ${where}`,
            params
        );

        const totalCount = countRows[0].total;
        const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

        const requestedPage = Number.parseInt(req.query.page, 10);
        const page = Number.isInteger(requestedPage) && requestedPage > 0
            ? Math.min(requestedPage, totalPages)
            : 1;
        const offset = (page - 1) * PAGE_SIZE;

        // p.id ASC is a required tie-break, not decoration: several rows can share a
        // base_price (or a company rating), and without a per-row-unique final key, MySQL's
        // order among equal sort values is unspecified and can differ between this query and
        // the COUNT that ran a moment earlier — which can duplicate or drop a row across a
        // page boundary. Same reasoning homeController.js documents for its ROW_NUMBER() tie-break.
        const [policyRows] = await pool.query(
            `SELECT p.id, p.policy_type_id, p.title_am, p.title_en, p.title_ru,
                    p.max_coverage_amount, p.min_duration_days, p.max_duration_days,
                    p.base_price,
                    pt.name_am AS type_name_am, pt.name_en AS type_name_en,
                    pt.name_ru AS type_name_ru,
                    c.id AS company_id, c.name_am AS company_name_am,
                    c.name_en AS company_name_en, c.name_ru AS company_name_ru,
                    c.rating, c.logo_url
             FROM policy p
             JOIN insurance_company c ON c.id = p.company_id
             JOIN policy_type pt ON pt.id = p.policy_type_id
             ${where}
             ORDER BY p.base_price ASC, c.rating DESC, p.id ASC
             LIMIT ? OFFSET ?`,
            [...params, PAGE_SIZE, offset]
        );

        // Sidebar data: a fixed-size lookup, not a per-row query — no N+1 risk.
        const [policyTypes] = await pool.query(
            'SELECT id, name_am, name_en, name_ru FROM policy_type ORDER BY id'
        );

        renderPage(res, next, 'policy-browse', {
            title: t('browse.title'),
            activeNav: 'Policies',
            compareCount: 2,
            search,
            activeTypeId,
            policyTypes: policyTypes.map((row) => ({
                id: row.id,
                name: localize(row, 'name'),
                icon: policyTypeIcon(row.id),
            })),
            priceMin: PRICE_MIN,
            priceMax: PRICE_MAX,
            priceMinLabel: formatAmd(PRICE_MIN, locale),
            priceMaxLabel: formatAmd(PRICE_MAX, locale),
            minPrice,
            maxPrice,
            coverage: selectedCoverage,
            minRating,
            duration: selectedDuration,
            // Unlike company-detail's list, every card here can belong to a different
            // company, so the tile is rebuilt per row from that row's own company columns —
            // same approach homeController.js uses for topPolicies.
            policies: policyRows.map((row) => {
                const company = toCompanyTile(
                    {
                        id: row.company_id,
                        name_am: row.company_name_am,
                        name_en: row.company_name_en,
                        name_ru: row.company_name_ru,
                        rating: row.rating,
                        logo_url: row.logo_url,
                    },
                    localize
                );
                return toPolicyCard(row, { localize, t, locale, company });
            }),
            totalCount,
            page,
            totalPages,
        });
    } catch (err) {
        next(err);
    }
}

// ---------------------------------------------------------------------------
// GET /policies/:id
// ---------------------------------------------------------------------------

async function policyDetail(req, res, next) {
    const { localize, t, locale } = res.locals;

    try {
        const id = Number.parseInt(req.params.id, 10);
        if (!Number.isInteger(id) || id <= 0) {
            return next();
        }

        // Scoped to is_active = TRUE, same as every Task 5 catalog query — a policy the
        // catalog no longer lists shouldn't still be directly reachable by URL.
        const [policyRows] = await pool.query(
            `SELECT p.id, p.policy_type_id, p.title_am, p.title_en, p.title_ru,
                    p.details_am, p.details_en, p.details_ru,
                    p.max_coverage_amount, p.min_duration_days, p.max_duration_days, p.base_price,
                    p.annual_discount_percent,
                    pt.name_am AS type_name_am, pt.name_en AS type_name_en, pt.name_ru AS type_name_ru,
                    c.id AS company_id, c.name_am AS company_name_am, c.name_en AS company_name_en,
                    c.name_ru AS company_name_ru, c.rating, c.logo_url
             FROM policy p
             JOIN policy_type pt ON pt.id = p.policy_type_id
             JOIN insurance_company c ON c.id = p.company_id
             WHERE p.id = ? AND p.is_active = TRUE`,
            [id]
        );

        if (policyRows.length === 0) {
            return next();
        }

        const row = policyRows[0];
        const calcConfig = getCalculatorConfig(row.policy_type_id);
        // Every seeded policy_type_id has an entry; a policy of an unconfigured type
        // can't be priced, so it isn't viewable either rather than 500ing on a null deref.
        if (!calcConfig) {
            return next();
        }

        const [coverageRows] = await pool.query(
            `SELECT pc.is_covered, pc.value_am, pc.value_en, pc.value_ru,
                    cf.label_am, cf.label_en, cf.label_ru
             FROM policy_coverage pc
             JOIN coverage_feature cf ON cf.id = pc.feature_id
             WHERE pc.policy_id = ?
             ORDER BY cf.sort_order`,
            [id]
        );

        const covered = [];
        const notCovered = [];
        for (const cov of coverageRows) {
            if (cov.is_covered) {
                covered.push({ name: localize(cov, 'label'), sub: localize(cov, 'value') });
            } else {
                notCovered.push({ name: localize(cov, 'label') });
            }
        }

        const company = toCompanyTile(
            {
                id: row.company_id,
                name_am: row.company_name_am,
                name_en: row.company_name_en,
                name_ru: row.company_name_ru,
                rating: row.rating,
                logo_url: row.logo_url,
            },
            localize
        );

        // The term base_price is the price OF, and so which unit this policy's term is
        // quoted in: months for everything except Travel, which is sold by the day. Owned
        // by shared/pricing.js, which derives it from the same constants durationFactor()
        // uses.
        const baseTerm = basePriceTerm(row.policy_type_id);

        // The per-type ladder (utils/calculatorConfig.js) is a superset — narrowed here to
        // what THIS policy's own range allows. Policy 8 (Ժամկետային Կյանք) caps at 120
        // months even though the Life ladder goes to 240; offering that rung would let the
        // calculator show a price the server then rejects at purchase (shared/pricing.js
        // validates against the same bounds). The DB stores that range in days for both
        // kinds of product, so the month-priced types convert it via monthRangeOf().
        const termRange = baseTerm.unit === 'days'
            ? { min: row.min_duration_days, max: row.max_duration_days }
            : monthRangeOf(row);

        // Two labels per rung: the plain one the dropdown shows ("1 տարի") and the
        // phrase-ready one the calculator reads into "Total for ..." ("1 տարվա", which the
        // Armenian template completes as "1 տարվա համար"). Rendered server-side onto the
        // <option> so the client never has to know which languages inflect.
        const durationOptions = calcConfig.durationLadder
            .filter((value) => value >= termRange.min && value <= termRange.max)
            .map((value) => ({
                value,
                label: durationLabel(value, t, baseTerm.unit),
                termLabel: durationLabel(value, t, baseTerm.unit, 'of'),
            }));

        // calcConfig.defaultDuration is the type's typical term (Task 6.3: "not the
        // shortest"); clamped into this specific policy's range in case that default falls
        // outside it — today only policy 8 above is affected.
        const defaultDuration = Math.min(
            Math.max(calcConfig.defaultDuration, termRange.min),
            termRange.max
        );

        // Travel is always paid in full, once -- no monthly/annual choice, and its
        // annual_discount_percent is always 0 (see docs/db/seed_data.sql).
        const allowsPaymentFrequency = baseTerm.unit !== 'days';

        renderPage(res, next, 'policy-detail', {
            title: localize(row, 'title'),
            activeNav: 'Policies',
            compareCount: 2,
            hideFooter: true,
            extraScripts: ['/shared/pricing.js'],
            policy: {
                id: row.id,
                policyTypeId: row.policy_type_id,
                title: localize(row, 'title'),
                details: localize(row, 'details'),
                typeIcon: policyTypeIcon(row.policy_type_id),
                typeName: localize(row, 'type_name'),
                maxCoverage: formatCoverage(row.max_coverage_amount, locale, t),
                // Stays in DAYS for every type, and deliberately: this stat reports the
                // policy's stored range (min/max_duration_days) and the policy cards quote
                // that same range in days, so the card and the page it links to agree. The
                // months live in the calculator's own duration selector, which is where the
                // customer picks a term.
                durationRange: formatDurationRange(row.min_duration_days, row.max_duration_days, locale, t),
                // base_price is one month for the month-priced types; for Travel it buys a
                // fixed number of days (shared/pricing.js TRAVEL_BASE_DAYS) and the trip is
                // priced off that day rate. The label names the term it actually covers.
                basePriceDisplay: formatAmd(row.base_price, locale),
                basePriceLabel: baseTerm.unit === 'days'
                    ? t('detail.basePricePerDays', { days: baseTerm.perDays })
                    : t('detail.basePriceMonthly'),
                // Raw numbers for the client-side calculator (data-* attributes on the
                // page — see views/policy-detail.ejs). No free text here, deliberately:
                // keeps <%- %> usage at zero on this page.
                basePrice: Number(row.base_price),
                minDurationDays: row.min_duration_days,
                maxDurationDays: row.max_duration_days,
                annualDiscountPercent: Number(row.annual_discount_percent),
            },
            company,
            covered,
            notCovered,
            riskInputs: calcConfig.riskInputs,
            durationOptions,
            defaultDuration,
            // 'months' or 'days' -- tells the client which input name calculatePremium
            // expects for this policy, rather than the browser re-deriving it from the type.
            termUnit: baseTerm.unit,
            hintKey: calcConfig.hintKey,
            allowsPaymentFrequency,
        });
    } catch (err) {
        next(err);
    }
}

module.exports = { listPolicies, policyDetail };
