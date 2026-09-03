const pool = require('../config/db');
const renderPage = require('../utils/renderPage');
const { policyTypeIcon } = require('../utils/icons');
const { formatAmd } = require('../utils/format');
const { toPolicyCard, toCompanyTile } = require('./companyController');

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

module.exports = { listPolicies };
