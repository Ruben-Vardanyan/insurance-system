const pool = require('../config/db');
const renderPage = require('../utils/renderPage');
const { policyTypeIcon } = require('../utils/icons');
const { formatAmd, formatCoverage, formatDurationRange } = require('../utils/format');
const { toCompanyTile } = require('./companyController');
const { basePriceTerm, monthRangeOf, calculatePremium } = require('../shared/pricing');
const { getCalculatorConfig } = require('../utils/calculatorConfig');
const { toFiniteNumber } = require('../utils/query');

// "Add to compare" caps a selection at 3 policies (client-side, localStorage) --
// enforced again here since a hand-edited URL can still ask for more.
const MAX_COMPARE = 3;

const ANNUAL_MONTHS = 12;

// A year of cover at this policy's CHEAPEST configuration -- the same defaults the
// detail page's calculator opens on, so the two pages cannot quote different numbers
// for the same policy. Run through the real engine rather than multiplying base_price
// by 12 here: that would be a second copy of the pricing rules, which is exactly what
// shared/pricing.js exists to prevent.
//
// Returns null where a year is not a thing this product is sold in: Travel is priced
// per trip off a 7-day rate, and a policy whose own term range excludes 12 months
// cannot be quoted for one.
function annualTotalOf(row) {
    if (basePriceTerm(row.policy_type_id).unit === 'days') {
        return null;
    }

    const range = monthRangeOf(row);
    if (ANNUAL_MONTHS < range.min || ANNUAL_MONTHS > range.max) {
        return null;
    }

    const config = getCalculatorConfig(row.policy_type_id);
    if (!config) {
        return null;
    }

    // paymentFrequency 'monthly': the undiscounted cost of the year. The annual-plan
    // saving is its own row directly below, rather than being folded in silently here.
    const inputs = { months: ANNUAL_MONTHS, paymentFrequency: 'monthly' };
    for (const input of config.riskInputs) {
        inputs[input.key] = input.defaultValue;
    }

    return calculatePremium(row, inputs).total;
}

// Which cells of a row are "best": lowest starting price, highest max coverage, and so
// on. A SET of indices, not a single one -- two policies at the same lowest price are
// equally the cheapest, and marking only the left-hand one would turn a tie into a win
// decided by column position, which is the exact thing decision D2 threw out the "Top
// Pick" badge for. (This used to be indexOf(Math.min(...)), which did precisely that.)
//
// Nothing is returned when every policy holds the same value: a row lit end to end
// claims a distinction the data does not make. Same when fewer than two policies can
// be compared at all -- a lone value is trivially its own best.
//
// `values` may contain nulls for policies the row cannot be computed for (a year of
// Travel cover, say); they never win and never block a comparison between the rest.
function bestIndices(values, direction) {
    const comparable = values.filter((value) => value !== null);
    if (comparable.length < 2) {
        return new Set();
    }

    const best = direction === 'max' ? Math.max(...comparable) : Math.min(...comparable);
    const worst = direction === 'max' ? Math.min(...comparable) : Math.max(...comparable);
    if (best === worst) {
        return new Set();
    }

    const winners = new Set();
    values.forEach((value, i) => {
        if (value !== null && value === best) winners.add(i);
    });
    return winners;
}

// ?ids=1,2,3 -> deduped positive integers, in the order given, capped at MAX_COMPARE.
// Anything that isn't a positive integer (junk, negative, duplicate) is dropped
// rather than turned into a 400 -- a stale or hand-edited URL should degrade to
// "compare whatever's left", not error out.
function parseIds(raw) {
    if (typeof raw !== 'string' || !raw.trim()) {
        return { ids: [], wasTruncated: false };
    }

    const seen = new Set();
    const ids = [];
    for (const part of raw.split(',')) {
        const n = toFiniteNumber(part);
        if (n !== null && Number.isInteger(n) && n > 0 && !seen.has(n)) {
            seen.add(n);
            ids.push(n);
        }
    }

    return { ids: ids.slice(0, MAX_COMPARE), wasTruncated: ids.length > MAX_COMPARE };
}

function emptyView(t, extra) {
    return {
        title: t('compare.title'),
        activeNav: null,
        isEmpty: true,
        comparedPolicies: [],
        pricingRows: [],
        coverageRows: [],
        featureRows: [],
        resolvedIds: [],
        resolvedPolicyTypeId: null,
        ...extra,
    };
}

// ---------------------------------------------------------------------------
// GET /compare?ids=1,2,3
// ---------------------------------------------------------------------------

async function compareView(req, res, next) {
    const { localize, t, locale } = res.locals;

    try {
        const { ids, wasTruncated } = parseIds(req.query.ids);
        // Whether to hand compareSelection.js the resolved list so it can prune ids
        // whose policy no longer exists (deleted/deactivated since being added -- its
        // card, and so its "Compare +" button, would otherwise never be seen again to
        // un-toggle it).
        //
        // Requires at least one PARSEABLE id, not merely a non-empty ?ids=. Those are
        // different questions: "?ids=999999" asked for a policy that is genuinely gone,
        // so pruning it is the whole point; "?ids=abc" asked for nothing at all, and
        // reconciling against nothing would wipe a selection the user still has, from
        // a URL that never named a single policy. Pruning is destructive and only
        // earns the right to run when the server really did evaluate a requested set.
        const reconcileSelection = ids.length > 0;

        if (ids.length === 0) {
            return renderPage(res, next, 'compare', emptyView(t, {
                wasTruncated,
                droppedCount: 0,
                mixedTypeNotice: null,
                reconcileSelection,
            }));
        }

        const [policyRows] = await pool.query(
            `SELECT p.id, p.policy_type_id, p.title_am, p.title_en, p.title_ru,
                    p.max_coverage_amount, p.min_duration_days, p.max_duration_days,
                    p.base_price, p.annual_discount_percent,
                    pt.name_am AS type_name_am, pt.name_en AS type_name_en, pt.name_ru AS type_name_ru,
                    c.id AS company_id, c.name_am AS company_name_am, c.name_en AS company_name_en,
                    c.name_ru AS company_name_ru, c.rating, c.logo_url
             FROM policy p
             JOIN insurance_company c ON c.id = p.company_id
             JOIN policy_type pt ON pt.id = p.policy_type_id
             WHERE p.id IN (?) AND p.is_active = TRUE`,
            [ids]
        );

        // Re-ordered to match the id order the user actually picked -- IN (?) makes no
        // ordering promise -- and count what fell out: the selection lives in the
        // browser, not the DB, so an id can point at a policy that was since removed
        // or deactivated.
        const byId = new Map(policyRows.map((row) => [row.id, row]));
        let orderedRows = ids.map((id) => byId.get(id)).filter(Boolean);
        const droppedCount = ids.length - orderedRows.length;

        // Cross-type comparison is restricted to one policy_type_id at a time (decided
        // during Task 7 -- coverage_feature rows are scoped per type, so a mixed set
        // would render almost entirely "not stated"). The client-side picker already
        // blocks this at the source; this is the defensive fallback for a hand-edited
        // URL, so it keeps whichever type the first-listed policy belongs to.
        let mixedTypeNotice = null;
        if (orderedRows.length > 1) {
            const primaryTypeId = orderedRows[0].policy_type_id;
            const sameType = orderedRows.filter((row) => row.policy_type_id === primaryTypeId);
            if (sameType.length < orderedRows.length) {
                mixedTypeNotice = t('compare.mixedTypeNotice', {
                    type: localize(orderedRows[0], 'type_name'),
                });
                orderedRows = sameType;
            }
        }

        if (orderedRows.length === 0) {
            return renderPage(res, next, 'compare', emptyView(t, { wasTruncated, droppedCount, mixedTypeNotice, reconcileSelection }));
        }

        const policyTypeId = orderedRows[0].policy_type_id;
        const baseTerm = basePriceTerm(policyTypeId);

        const comparedPolicies = orderedRows.map((row) => ({
            id: row.id,
            policyTypeId: row.policy_type_id,
            title: localize(row, 'title'),
            typeIcon: policyTypeIcon(row.policy_type_id),
            typeName: localize(row, 'type_name'),
            company: toCompanyTile(
                {
                    id: row.company_id,
                    name_am: row.company_name_am,
                    name_en: row.company_name_en,
                    name_ru: row.company_name_ru,
                    rating: row.rating,
                    logo_url: row.logo_url,
                },
                localize
            ),
            // Same helper toPolicyCard() uses (companyController.js) -- the mini-card
            // price here can never disagree with what the same policy's card shows on
            // browse/home/company-detail.
            priceFrom: baseTerm.unit === 'days'
                ? t('policy.priceFrom', { amount: formatAmd(row.base_price, locale) })
                : t('policy.priceFromMonthly', { amount: formatAmd(row.base_price, locale) }),
        }));

        // "Best" highlighting, computed off the raw numbers rather than the formatted
        // strings. bestIndices() handles ties, all-equal rows and single-policy
        // comparisons; see its own note.
        const annualTotals = orderedRows.map(annualTotalOf);

        const bestPrice = bestIndices(orderedRows.map((row) => Number(row.base_price)), 'min');
        const bestAnnual = bestIndices(annualTotals, 'min');
        // A bigger annual discount is unambiguously better for the buyer -- it is a
        // straight reduction on the price above. This row used to be hardcoded to
        // never highlight, so a policy discounting 15% against another's 9% looked
        // like no difference at all.
        const bestDiscount = bestIndices(
            orderedRows.map((row) => Number(row.annual_discount_percent)), 'max');
        const bestCoverage = bestIndices(
            orderedRows.map((row) => Number(row.max_coverage_amount)), 'max');
        // Duration is a RANGE, so the thing being compared is its span: how much
        // choice the policy leaves you. A lower minimum lets you buy a short term, a
        // higher maximum lets you lock one in for longer, and the span is the one
        // number that carries both -- ranking on the maximum alone would call two
        // policies identical when one of them can be bought for 30 days and the other
        // insists on 90.
        //
        // Weaker than the rows above, and worth knowing why: cheapest and highest
        // coverage are better for every buyer, whereas the widest range is only better
        // for a buyer who has not yet decided on a term. Someone who wants exactly six
        // months is served the same by either. It is marked because more choice is the
        // only reading of this row that favours anyone, never the reverse.
        const bestDuration = bestIndices(
            orderedRows.map((row) => Number(row.max_duration_days) - Number(row.min_duration_days)),
            'max');

        // A row every compared policy answers with "—" states nothing about any of
        // them. That is the same line the Task 7 spec throws out for features --
        // "technically correct and completely uninformative" -- and the rule belongs
        // here too: the SQL's HAVING clause only ever enforced it for feature rows,
        // so a Travel comparison carried a dead Annual Total and a dead Annual Plan
        // Discount while an Auto one did not.
        //
        // Rows say so themselves via hasData rather than the view matching on the
        // dash: whether a policy HAS an annual total is a fact about the product, and
        // recovering it by string-comparing a rendered placeholder would break the
        // moment that placeholder or its locale changed.
        const withData = (rows) => rows.filter((row) => row.hasData !== false);

        const pricingRows = withData([
            {
                label: baseTerm.unit === 'days'
                    ? t('compare.startingPriceTravel', { days: baseTerm.perDays })
                    : t('compare.startingPrice'),
                cells: orderedRows.map((row, i) => ({
                    value: formatAmd(row.base_price, locale),
                    isBest: bestPrice.has(i),
                })),
            },
            {
                label: t('compare.annualTotal'),
                // Every Travel comparison: priced per trip off a 7-day rate, so a year
                // is not a term any of them is sold in.
                hasData: annualTotals.some((total) => total !== null),
                cells: annualTotals.map((total, i) => ({
                    value: total === null ? '—' : formatAmd(total, locale),
                    isBest: bestAnnual.has(i),
                })),
            },
            {
                label: t('compare.annualDiscount'),
                // 0% is stored for every Travel policy, and 0% off is not a discount.
                hasData: orderedRows.some((row) => Number(row.annual_discount_percent) > 0),
                cells: orderedRows.map((row, i) => ({
                    value: Number(row.annual_discount_percent) > 0
                        ? `${Number(row.annual_discount_percent)}%`
                        : '—',
                    isBest: bestDiscount.has(i),
                })),
            },
        ]);

        const coverageRows = withData([
            {
                label: t('compare.maxCoverageAmount'),
                cells: orderedRows.map((row, i) => ({
                    value: formatCoverage(row.max_coverage_amount, locale, t),
                    isBest: bestCoverage.has(i),
                })),
            },
            {
                label: t('detail.durationRange'),
                cells: orderedRows.map((row, i) => ({
                    value: formatDurationRange(row.min_duration_days, row.max_duration_days, locale, t),
                    isBest: bestDuration.has(i),
                })),
            },
        ]);

        // FEATURE ROWS -- two queries, mirroring but flipping the join direction from
        // policyController.js#policyDetail's single-policy pattern: that one is a plain
        // JOIN scoped to one policy_id, so a policy with no row for a feature simply
        // produces no row. Compare needs the feature LIST to lead, so a policy with no
        // statement for a feature still produces a "not stated" cell instead of the
        // feature -- or that one column -- silently vanishing.
        //
        // 1) Which features to show at all: at least one compared policy actually
        //    covers it. Drops universal exclusions (driving under influence, racing,
        //    ...), which would otherwise render as an uninformative row of ✕'s.
        const compareIds = orderedRows.map((row) => row.id);
        const [qualifyingFeatures] = await pool.query(
            `SELECT cf.id, cf.sort_order, cf.label_am, cf.label_en, cf.label_ru
             FROM coverage_feature cf
             LEFT JOIN policy_coverage pc ON pc.feature_id = cf.id AND pc.policy_id IN (?)
             WHERE cf.policy_type_id = ?
             GROUP BY cf.id, cf.sort_order, cf.label_am, cf.label_en, cf.label_ru
             HAVING SUM(pc.is_covered = TRUE) > 0
             ORDER BY cf.sort_order`,
            [compareIds, policyTypeId]
        );

        let featureRows = [];
        if (qualifyingFeatures.length > 0) {
            const featureIds = qualifyingFeatures.map((f) => f.id);
            const [cellRows] = await pool.query(
                `SELECT policy_id, feature_id, is_covered, value_am, value_en, value_ru
                 FROM policy_coverage
                 WHERE feature_id IN (?) AND policy_id IN (?)`,
                [featureIds, compareIds]
            );

            // Keyed "featureId:policyId" -> row, so each cell is a single map lookup
            // rather than a nested scan.
            const cellByKey = new Map(cellRows.map((row) => [`${row.feature_id}:${row.policy_id}`, row]));

            featureRows = qualifyingFeatures.map((feature) => ({
                label: localize(feature, 'label'),
                cells: compareIds.map((policyId) => {
                    const cell = cellByKey.get(`${feature.id}:${policyId}`);
                    if (!cell) {
                        return { state: 'na' };
                    }
                    return cell.is_covered
                        ? { state: 'yes', sub: localize(cell, 'value') }
                        : { state: 'no' };
                }),
            }));
        }

        // WHICH POLICY GETS THE ACCENT "Buy Policy" BUTTON.
        //
        // Decision D2 (docs/BUILD_PLAN.md Task 5) dropped the "Top Pick" badge because
        // nothing in the schema ranks one policy above another, so any such badge was
        // editorial. This is not that badge returning. It ranks nothing on its own
        // authority: the score is a straight count of the advantages THIS comparison
        // has already stated on screen -- every cell the table highlighted as best, plus
        // every feature the policy covers. Change the compared set and it recomputes;
        // it asserts nothing about a policy in isolation.
        //
        // Best-cells and covered-features are summed rather than ranked in tiers, so a
        // policy that covers far more wins over one that is merely cheapest -- "more
        // advantages", not "cheapest". Ties fall to the earlier-picked policy, which is
        // the user's own order rather than a preference of ours.
        const advantageScores = comparedPolicies.map((policy, i) => {
            const bestCells = [...pricingRows, ...coverageRows]
                .filter((row) => row.cells[i] && row.cells[i].isBest).length;
            const coveredFeatures = featureRows
                .filter((row) => row.cells[i] && row.cells[i].state === 'yes').length;
            return bestCells + coveredFeatures;
        });
        const bestOverallIndex = advantageScores.indexOf(Math.max(...advantageScores));

        renderPage(res, next, 'compare', {
            title: t('compare.title'),
            activeNav: null,
            isEmpty: false,
            bestOverallIndex,
            wasTruncated,
            droppedCount,
            mixedTypeNotice,
            reconcileSelection,
            comparedPolicies,
            pricingRows,
            coverageRows,
            featureRows,
            resolvedIds: compareIds,
            resolvedPolicyTypeId: policyTypeId,
        });
    } catch (err) {
        next(err);
    }
}

module.exports = { compareView };
