// purchase-dates.js — calendar arithmetic for checkout and the confirmation receipt.
// A copy of the live app's utils/purchaseDates.js. Every date here is a CALENDAR date
// ("5 October 2026", not an instant): built and read from LOCAL components, and stored as a
// 'YYYY-MM-DD' string — new Date('2026-10-05') would parse as UTC midnight and land on the
// previous day anywhere west of UTC.
(function () {
	const TRAVEL_POLICY_TYPE_ID = 5;

	const toCalendarDate = (date) => {
		const d = new Date(date);
		return new Date(d.getFullYear(), d.getMonth(), d.getDate());
	};

	function toIsoDate(date) {
		const d = toCalendarDate(date);
		return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
	}

	// 'YYYY-MM-DD' -> local midnight of that day.
	function fromIsoDate(iso) {
		const [y, m, d] = String(iso).split('-').map(Number);
		return new Date(y, m - 1, d);
	}

	const today = () => toCalendarDate(new Date());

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

	// start + N months (base_price is monthly for every type but Travel), or start + N days.
	const computeEndDate = (startDate, term, policyTypeId) => (policyTypeId === TRAVEL_POLICY_TYPE_ID
		? addDays(startDate, term)
		: addMonths(startDate, term));

	// When the next instalment falls due, with one payment made at purchase. null when there is
	// no "next": Travel, or a plan that resolves to a single payment.
	function computeNextPaymentDate(startDate, paymentFrequency, period, policyTypeId) {
		if (policyTypeId === TRAVEL_POLICY_TYPE_ID || !period || period.count <= 1) return null;
		return paymentFrequency === 'annual' ? addMonths(startDate, 12) : addMonths(startDate, 1);
	}

	// The term back out of a stored start/end pair, for the receipt (which never re-prices).
	const monthsBetween = (start, end) => {
		const s = toCalendarDate(start);
		const e = toCalendarDate(end);
		return (e.getFullYear() - s.getFullYear()) * 12 + (e.getMonth() - s.getMonth());
	};
	const daysBetween = (start, end) => Math.round((toCalendarDate(end) - toCalendarDate(start)) / 86400000);

	window.PurchaseDates = {
		TRAVEL_POLICY_TYPE_ID,
		today,
		toIsoDate,
		fromIsoDate,
		computeEndDate,
		computeNextPaymentDate,
		monthsBetween,
		daysBetween,
	};
})();
