// Calendar arithmetic for the purchase flow (Task 8). shared/pricing.js already fixed the
// TERM UNITS (whole calendar months for everything but Travel, days for Travel); this is
// what Task 6.9 called "owed to Task 8" -- turning that term into real start_date/end_date
// rows, plus the informational next-instalment date shown at checkout and confirmation.
//
// TIMEZONES. Everything here is a pure CALENDAR date -- "7 September 2026", not an instant.
// Two rules keep that true end to end, and both matter:
//   1. Dates are built and read using LOCAL components (getFullYear/getMonth/getDate), not
//      UTC ones. mysql2 hands a DATE column back as a Date at LOCAL midnight, so reading it
//      with getUTC* shifts the day backwards for any timezone east of UTC -- which silently
//      moved every re-read end_date a day earlier here (Armenia is UTC+4).
//   2. Dates go INTO MySQL as 'YYYY-MM-DD' strings (toIsoDate), never as Date objects.
//      mysql2 serializes a Date through the local timezone, so a Date built at UTC midnight
//      lands on the previous day anywhere west of UTC. A string has no timezone to get wrong.

const TRAVEL_POLICY_TYPE_ID = 5;

// Normalizes anything date-ish to LOCAL midnight, dropping any time component.
function toCalendarDate(date) {
    const d = new Date(date);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

// 'YYYY-MM-DD' -- the only form a date is handed to MySQL in. See rule 2 above.
function toIsoDate(date) {
    const d = toCalendarDate(date);
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${month}-${day}`;
}

// "Today" as a calendar date -- the start_date every purchase uses (Task 8: no date
// picker, the term is chosen in the calculator and the cover starts now).
function today() {
    return toCalendarDate(new Date());
}

function addMonths(date, months) {
    const d = toCalendarDate(date);
    d.setMonth(d.getMonth() + months);
    return d;
}

function addDays(date, days) {
    const d = toCalendarDate(date);
    d.setDate(d.getDate() + days);
    return d;
}

// end_date = start + N months (base_price is monthly for every type but Travel) or
// start + N days (Travel, priced per day) -- shared/pricing.js's TERM UNITS rule, applied
// for real for the first time here.
function computeEndDate(startDate, term, policyTypeId) {
    return policyTypeId === TRAVEL_POLICY_TYPE_ID
        ? addDays(startDate, term)
        : addMonths(startDate, term);
}

// The inverse of computeEndDate for the month-priced types: recovers the exact month count
// a purchased_policy's start/end_date span, so the confirmation page can re-run
// calculatePremium() from stored rating_inputs without a separate "months bought" column.
// Safe because end_date is always start_date + N whole months (never hand-edited), so the
// day-of-month always matches and a plain calendar difference is exact.
function monthsBetween(startDate, endDate) {
    const start = toCalendarDate(startDate);
    const end = toCalendarDate(endDate);
    return (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
}

// Travel's term is a day count, so it's recovered by difference rather than by months.
// Uses toIsoDate-normalized midnights, so a DST transition inside the trip can't leave a
// fractional day behind.
function daysBetween(startDate, endDate) {
    const start = toCalendarDate(startDate);
    const end = toCalendarDate(endDate);
    return Math.round((end - start) / 86400000);
}

// When the NEXT instalment would fall due at the moment of PURCHASE, when exactly one
// payment has been recorded (Task 8 charges the first period at checkout). null when there
// is no "next" payment: Travel and a plan whose whole term resolves to exactly one
// instalment (period.count === 1, e.g. 'once', or a 1-month/1-year term) have nothing left
// to pay -- same convention the calculator sidebar already uses (Task 6.8 point 4).
//
// Task 9.1 amendment: this is no longer the ONLY thing that ever writes next_payment_date.
// A customer can now pay an instalment themselves (POST /my-policies/:id/pay), which
// advances the column via nextPaymentDateAfter() below. There is STILL no billing
// scheduler -- nothing collects an instalment automatically; the customer has to ask.
// See docs/TRANSACTIONS.md.
function computeNextPaymentDate(startDate, paymentFrequency, period, policyTypeId) {
    if (policyTypeId === TRAVEL_POLICY_TYPE_ID || !period || period.count <= 1) {
        return null;
    }
    return paymentFrequency === 'annual' ? addMonths(startDate, 12) : addMonths(startDate, 1);
}

// Where next_payment_date lands after `instalmentsPaid` instalments have been collected.
// null once the last one is in -- there is nothing further to pay, which is exactly what a
// NULL in that column has always meant.
//
// ANCHORED ON start_date, NOT on the stored next_payment_date. That is the whole point of
// the signature. addMonths() is setMonth(), which clamps: advancing a 31st repeatedly goes
// Jan 31 -> Feb 28 -> Mar 28, drifting a few days earlier every period and never
// recovering. Recomputing from start_date each time makes the column a pure function of
// (start_date, frequency, instalments paid) -- it cannot drift, and it is idempotent, so a
// half-applied state can be re-derived rather than debugged.
//
// Cross-check with computeNextPaymentDate above: at purchase, instalmentsPaid = 1, so a
// monthly plan yields addMonths(start, 1) -- the same date that function writes, and the
// same one every seeded row carries. The two agree by construction.
function nextPaymentDateAfter(startDate, paymentFrequency, instalmentsPaid, instalmentCount) {
    if (paymentFrequency === 'once' || instalmentsPaid >= instalmentCount) {
        return null;
    }
    return addMonths(startDate, monthsPerPeriod(paymentFrequency) * instalmentsPaid);
}

// How many calendar months one instalment period spans. Shared by nextPaymentDateAfter
// above and by the purchased-policy detail page's "time remaining" figure (Task 9.2) —
// one definition of "annual = 12 months, monthly = 1" instead of two.
function monthsPerPeriod(paymentFrequency) {
    return paymentFrequency === 'annual' ? 12 : 1;
}

// How close a next instalment has to be before it reads as "available now" rather than a
// plain future date — the /my-policies card's fact box (Task 9.2) and the purchased-policy
// detail page's "pay now" callout both use this. Display only: it does not gate
// isPayable()/the POST — paying early via a direct link stays allowed, exactly as decision
// D42 (docs/BUILD_PLAN.md) already documents.
const DUE_SOON_DAYS = 14;

function isDueSoon(nextPaymentDate) {
    if (!nextPaymentDate) return false;
    const days = Math.round(
        (toCalendarDate(nextPaymentDate) - toCalendarDate(new Date())) / 86400000
    );
    return days >= 0 && days <= DUE_SOON_DAYS;
}

module.exports = {
    today,
    toCalendarDate,
    toIsoDate,
    computeEndDate,
    monthsBetween,
    daysBetween,
    computeNextPaymentDate,
    nextPaymentDateAfter,
    monthsPerPeriod,
    isDueSoon,
};
