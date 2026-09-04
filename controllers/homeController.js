const pool = require('../config/db');
const renderPage = require('../utils/renderPage');
const { policyTypeIcon } = require('../utils/icons');
const {
    toPolicyCard,
    toCompanyTile,
    coverageTagsByCompany,
} = require('./companyController');

// ---------------------------------------------------------------------------
// GET /
// ---------------------------------------------------------------------------

async function home(req, res, next) {
    const { localize, t, locale } = res.locals;

    try {
        // Same shape as listCompanies, capped at three. LEFT JOIN keeps a company with
        // no active policies eligible; name_am breaks a rating tie so the three cards
        // are stable across requests.
        const [companyRows] = await pool.query(
            `SELECT c.id, c.name_am, c.name_en, c.name_ru, c.rating, c.logo_url,
                    COUNT(p.id) AS active_policy_count
             FROM insurance_company c
             LEFT JOIN policy p ON p.company_id = c.id AND p.is_active = TRUE
             GROUP BY c.id, c.name_am, c.name_en, c.name_ru, c.rating, c.logo_url
             ORDER BY c.rating DESC, c.name_am
             LIMIT 3`
        );

        const typesByCompany = await coverageTagsByCompany(
            companyRows.map((row) => row.id),
            localize
        );

        // "Top Policies" is the cheapest active policy of each policy_type — one card per
        // category, matching the five type tiles directly above it (decision D8) — plus a
        // sixth: the cheapest runner-up across all types. There are only five types, so a
        // sixth card cannot come from the one-per-category rule itself; taking the next
        // cheapest policy overall keeps every category represented (a plain "six cheapest"
        // could drop one entirely) and fills the 3-across grid to two even rows.
        //
        // ROW_NUMBER() rather than a `base_price = (SELECT MIN(...))` subquery: two
        // policies of the same type priced identically would both match, so the card count
        // would depend on the data. The tie-break here (cheapest, then better-rated
        // company, then lowest id) makes the set deterministic instead.
        //
        // rn <= 2 is the smallest window that can supply the runner-up: the inner LIMIT
        // takes the five rn=1 rows first (rn ASC), then the cheapest rn=2 row. The outer
        // ORDER BY restores type order for display, so the extra card sits beside the
        // other policy of its own type rather than at the end.
        //
        // This is NOT the "Top Pick" badge D2 removed. That badge asserted one policy was
        // better than another, which nothing in the schema supports. This is a stated
        // ordering used to CHOOSE six cards; it makes no claim about any of them.
        const [policyRows] = await pool.query(
            `SELECT * FROM (
            SELECT * FROM (
                SELECT p.id, p.policy_type_id, p.title_am, p.title_en, p.title_ru,
                       p.max_coverage_amount, p.min_duration_days, p.max_duration_days,
                       p.base_price,
                       pt.name_am AS type_name_am, pt.name_en AS type_name_en,
                       pt.name_ru AS type_name_ru,
                       c.id AS company_id, c.name_am AS company_name_am,
                       c.name_en AS company_name_en, c.name_ru AS company_name_ru,
                       c.rating, c.logo_url,
                       ROW_NUMBER() OVER (PARTITION BY p.policy_type_id
                                          ORDER BY p.base_price ASC, c.rating DESC, p.id ASC) AS rn
                FROM policy p
                JOIN policy_type pt ON pt.id = p.policy_type_id
                JOIN insurance_company c ON c.id = p.company_id
                WHERE p.is_active = TRUE
            ) ranked
            WHERE rn <= 2
            ORDER BY rn ASC, base_price ASC, id ASC
            LIMIT 6
            ) top_six
            ORDER BY policy_type_id, base_price, id`
        );

        // Drives the "Browse by type" band. Icons are code-side (decision D1).
        const [policyTypes] = await pool.query(
            'SELECT id, name_am, name_en, name_ru FROM policy_type ORDER BY id'
        );

        renderPage(res, next, 'home', {
            title: t('nav.home'),
            activeNav: 'Home',
            compareCount: 2,
            policyTypes: policyTypes.map((row) => ({
                id: row.id,
                name: localize(row, 'name'),
                icon: policyTypeIcon(row.id),
            })),
            topCompanies: companyRows.map((row) => ({
                ...toCompanyTile(row, localize),
                activePolicyCount: row.active_policy_count,
                tags: typesByCompany.get(row.id) || [],
            })),
            // Unlike the company detail page, every card here belongs to a different
            // company, so the tile is rebuilt per row from that row's own company columns.
            topPolicies: policyRows.map((row) => {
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
        });
    } catch (err) {
        next(err);
    }
}

module.exports = { home };
