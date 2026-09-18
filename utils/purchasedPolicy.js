// Reading the policies a customer OWNS — the one place that knows how to find them and
// what they look like on screen.
//
// It replaces claimController's `toEligiblePolicy` and `toRelatedPolicy`, which were the
// same view model twice with two bugs between them: `toEligiblePolicy` nested everything
// under `.facts` purely to feed a radio-swap script that no longer exists, and hardcoded
// `t('status.active')` — a lie waiting for a race, since a policy can be cancelled between
// render and submit. One flat builder, reading the row's real status, serves the claim
// policy picker, the claim form, claim-detail's Related Policy card, /my-policies and
// /my-policies/:id.
const pool = require('../config/db');
const { policyTypeIcon } = require('./icons');
const { formatAmd, formatCoverage, formatDate } = require('./format');
const { toCompanyTile } = require('../controllers/companyController');
const { getStatusId } = require('./statusIds');
const { isDueSoon } = require('./purchaseDates');

// A policy lapses the moment its cover period ends OR an instalment goes unpaid —
// whichever comes first. There is no billing scheduler (see insurance_db.sql's own comment
// on purchased_policy.next_payment_date), so nothing else in the app ever flips status_id
// on its own; this runs inline on every read instead. One bulk UPDATE, scoped to a single
// user, flips anything still 'active' but no longer entitled to be. Idempotent and cheap —
// the WHERE already excludes rows with nothing to do, so a healthy user's page load costs
// one extra no-op UPDATE.
//
// A single UPDATE on one table is already atomic under InnoDB's autocommit — this is not
// "THE TRANSACTION" treatment (BEGIN/COMMIT + FOR UPDATE), because it isn't a multi-step
// write that could be left half-applied; that machinery is reserved for the real multi-table
// writes elsewhere (buying a policy, paying an instalment).
async function syncLapsedPurchasedPolicies(userId) {
    const [activeId, expiredId, cancelledId] = await Promise.all([
        getStatusId('purchase', 'active'),
        getStatusId('purchase', 'expired'),
        getStatusId('purchase', 'cancelled'),
    ]);
    // Two separate UPDATEs, not one: a row a customer cancelled (Task 10, cancelled_at set)
    // retires as 'cancelled' once its (already pulled-in) end_date passes, everything else
    // retires as 'expired' exactly as before. A cancelled row's own next_payment_date is
    // already NULL (cleared at cancel time), so it can never independently trip the second
    // UPDATE's own lapse condition — the two are mutually exclusive by construction, not
    // just by the WHERE clause here.
    await pool.query(
        `UPDATE purchased_policy
         SET status_id = ?
         WHERE user_id = ? AND status_id = ? AND cancelled_at IS NOT NULL AND end_date < CURDATE()`,
        [cancelledId, userId, activeId]
    );
    await pool.query(
        `UPDATE purchased_policy
         SET status_id = ?
         WHERE user_id = ? AND status_id = ? AND cancelled_at IS NULL
           AND (end_date < CURDATE()
                OR (next_payment_date IS NOT NULL AND next_payment_date < CURDATE()))`,
        [expiredId, userId, activeId]
    );
}

// Every column the list and the detail page read. Kept as one string so the two queries
// below cannot drift apart on their joins.
const BASE_FROM = `
    FROM purchased_policy pp
    JOIN status s ON s.id = pp.status_id
    JOIN policy p ON p.id = pp.policy_id
    JOIN policy_type pt ON pt.id = p.policy_type_id
    JOIN insurance_company c ON c.id = p.company_id`;

const BASE_SELECT = `
    SELECT pp.id, pp.reference, pp.start_date, pp.end_date, pp.next_payment_date,
           pp.cancelled_at,
           pp.calculated_price, pp.payment_frequency, pp.discount_percent, pp.discount_amount,
           pp.rating_inputs, pp.billing_details, pp.purchased_at,
           s.name AS status_name,
           p.id AS policy_id, p.policy_type_id, p.title_am, p.title_en, p.title_ru,
           p.details_am, p.details_en, p.details_ru, p.max_coverage_amount,
           pt.name_am AS type_name_am, pt.name_en AS type_name_en, pt.name_ru AS type_name_ru,
           c.id AS company_id, c.name_am AS company_name_am, c.name_en AS company_name_en,
           c.name_ru AS company_name_ru, c.rating, c.logo_url`;

// All of the user's purchased policies, searchable. Ownership (`pp.user_id = ?`) is
// UNCONDITIONAL and always the first condition — every other filter is additive on top of
// it, so no combination of query parameters can widen the result past what this user owns.
//
// The search matches what the list actually SHOWS: the policy number, the policy title and
// the company name. Titles and names are matched across all three locale columns, not just
// the active one, because localize() falls back to _am — a customer reading in English can
// be looking at Armenian text and would otherwise search for what they see and find nothing.
async function fetchPurchasedPolicies(userId, { search = '', activeOnly = false, statusFilter = null } = {}) {
    await syncLapsedPurchasedPolicies(userId);

    const conditions = ['pp.user_id = ?'];
    const params = [userId];

    // The claim picker (GET /claims/new) lists only what can actually be claimed against.
    // Runs AFTER the lapse sync above, so a policy that expired this morning is already
    // out of the list rather than offered and then refused on the next step.
    if (activeOnly) {
        conditions.push("s.name = 'active'");
    } else if (statusFilter) {
        // /my-policies' own status chip row (Task 10) — a specific status the customer
        // picked, as opposed to activeOnly's fixed "active" used by the claim picker.
        conditions.push('s.name = ?');
        params.push(statusFilter);
    }

    if (search) {
        conditions.push(`(
            pp.reference LIKE ?
            OR p.title_am LIKE ? OR p.title_en LIKE ? OR p.title_ru LIKE ?
            OR c.name_am LIKE ? OR c.name_en LIKE ? OR c.name_ru LIKE ?
        )`);
        const like = `%${search}%`;
        params.push(like, like, like, like, like, like, like);
    }

    const where = `WHERE ${conditions.join(' AND ')}`;

    // Active policies first — what still matters before what doesn't — then newest
    // purchase first within each group. pp.id DESC is a final tie-break for purchases
    // made in the same instant.
    const [rows] = await pool.query(
        `${BASE_SELECT} ${BASE_FROM} ${where}
         ORDER BY (s.name = 'active') DESC, pp.purchased_at DESC, pp.id DESC`,
        params
    );

    return { rows, totalCount: rows.length };
}

// One purchased policy, or null. Ownership is in the WHERE — someone else's id returns no
// rows, which the caller turns into the ordinary 404. Never a 403: that would confirm the
// policy exists.
async function fetchPurchasedPolicy(id, userId) {
    await syncLapsedPurchasedPolicies(userId);

    const [rows] = await pool.query(
        `${BASE_SELECT} ${BASE_FROM} WHERE pp.id = ? AND pp.user_id = ?`,
        [id, userId]
    );
    return rows[0] || null;
}

// Flat, and every string already formatted — the views do no arithmetic and no locale
// handling, same contract as companyController's builders.
function toPurchasedPolicyView(row, { localize, t, locale }) {
    return {
        id: row.id,
        reference: row.reference,
        name: localize(row, 'title'),
        details: localize(row, 'details'),
        policyId: row.policy_id,
        policyTypeId: row.policy_type_id,
        typePill: { icon: policyTypeIcon(row.policy_type_id), label: localize(row, 'type_name') },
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
        // The row's REAL status, never assumed. A list that offers "Add claim" has to know
        // which rows are actually claimable, and a claim opened months later has to show
        // what the policy's status is now, not what it was at filing.
        statusName: row.status_name,
        statusLabel: t(`status.${row.status_name}`),
        isActive: row.status_name === 'active',
        maxCoverage: formatCoverage(row.max_coverage_amount, locale, t),
        totalLabel: formatAmd(row.calculated_price, locale),
        startDateLabel: formatDate(row.start_date, locale),
        endDateLabel: formatDate(row.end_date, locale),
        // Kept under both names on purpose: "Valid until" is what the claim pages have
        // always called it, "End date" is what the purchase pages call it. Same column.
        validUntil: formatDate(row.end_date, locale),
        nextPaymentDateLabel: row.next_payment_date ? formatDate(row.next_payment_date, locale) : null,
        hasNextPayment: row.next_payment_date !== null,
        // Within the "due soon" window, the /my-policies card swaps the raw date for a
        // plain "Available" — the date itself isn't the useful fact once it's close enough
        // to act on. Same window the detail page's .pp-due callout uses (utils/purchaseDates.js).
        paymentAvailable: isDueSoon(row.next_payment_date),
        paymentFrequency: row.payment_frequency,
        // Set the moment the customer cancels (Task 10) — status_name stays 'active' for
        // the rest of the courtesy period (see syncLapsedPurchasedPolicies), so this is the
        // only signal a view has that cancellation was requested at all. isCancelling is
        // false once the row has actually lapsed to 'cancelled' — by then the status pill
        // already says so on its own, and the note would just repeat it.
        isCancelling: !!row.cancelled_at && row.status_name === 'active',
        cancellingNote: row.cancelled_at && row.status_name === 'active'
            ? t('myPolicies.cancelledNote', { date: formatDate(row.end_date, locale) })
            : null,
        // The list card's own fact-grid box shows THIS, not endDateLabel again — the two
        // boxes sit side by side there (End Date / Cancelled) and showing the same date
        // twice under different labels reads as unclear, not merely redundant. This is a
        // genuinely different fact: when cancellation was requested, not when coverage
        // stops (which End Date, right next to it, already says).
        cancelledAtLabel: row.cancelled_at ? formatDate(row.cancelled_at, locale) : null,
        // Only offered when there's actually a future payment to escape — cancelling a
        // policy that's already paid in full (or 'once', which never has one) changes
        // nothing (end_date and next_payment_date both stay exactly as they are), so the
        // button would do nothing meaningful and is left off rather than shown for show.
        canCancel: row.status_name === 'active' && !row.cancelled_at && row.next_payment_date !== null,
    };
}

module.exports = {
    fetchPurchasedPolicies,
    fetchPurchasedPolicy,
    toPurchasedPolicyView,
    syncLapsedPurchasedPolicies,
};
