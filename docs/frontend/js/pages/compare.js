// compare.js — renders the comparison from Compare.list() (localStorage) and data.js, then
// wires the table's drag-to-pan and click-to-highlight lane.
//
// RENDER. Same rules as the real app's controllers/compareController.js: one policy type
// at a time, max 3, rows = starting price, annual total (12 months at the cheapest
// inputs, through the pricing engine; blank for Travel), annual discount, max coverage,
// duration range, and one row per feature at least one compared policy covers. Best cells:
// lowest price / annual total, highest discount / coverage / duration span; ties are all
// marked, nothing is marked when every value is equal.
//
// DRAG-TO-PAN.
// The table is wider than a phone screen on purpose (see .cmp-table's min-width in
// css/pages/compare.css): squeezing four columns into 390px crushes every one of them.
// Touch pans it natively. A mouse does not, so a click-and-drag is wired up for pointers
// that need it. MOUSE ONLY, deliberately: taking over pointermove on touch would replace
// the browser's own momentum scrolling with a worse copy of it.
(function () {
    const D = window.InsureData;
    const C = window.Cards;
    const I = window.I18n;
    const {t, localize, formatAmd, formatCoverage, formatDurationRange, escapeHtml: esc} = I;
    const root = document.getElementById('compareRoot');
    const MAX = window.Compare.MAX;

    document.title = `InsureNow — ${t('compare.title')}`;

    // The cheapest option of every risk input — what the detail page's calculator opens on.
    const CHEAPEST = {
        1: {vehicleAgeBand: '0-3'},
        2: {ageBand: '18-30', chronic: 'false'},
        3: {ageBand: '18-30', smoker: 'false'},
        4: {buildingAge: '<10', securitySystem: 'true'},
        5: {travellerAge: 'under65'},
    };

    function annualTotalOf(policy) {
        if (window.basePriceTerm(policy.policy_type_id).unit === 'days') return null;
        const range = window.monthRangeOf(policy);
        if (12 < range.min || 12 > range.max) return null;
        const inputs = Object.assign({months: 12, paymentFrequency: 'monthly'}, CHEAPEST[policy.policy_type_id]);
        return window.calculatePremium(policy, inputs).total;
    }

    // A SET of indices: ties are all "best". Empty when fewer than two values are comparable
    // or every value is equal (a lit row would claim a distinction the data does not make).
    function bestIndices(values, direction) {
        const comparable = values.filter((v) => v !== null);
        if (comparable.length < 2) return new Set();
        const best = direction === 'max' ? Math.max(...comparable) : Math.min(...comparable);
        const worst = direction === 'max' ? Math.min(...comparable) : Math.max(...comparable);
        if (best === worst) return new Set();
        const winners = new Set();
        values.forEach((v, i) => {
            if (v !== null && v === best) winners.add(i);
        });
        return winners;
    }

    function resolveSelection() {
        const list = window.Compare.list();
        const wasTruncated = list.length > MAX;
        const resolved = [];
        let dropped = 0;
        list.slice(0, MAX).forEach((entry) => {
            const policy = D.policyById[entry.id];
            if (policy) resolved.push(policy); else dropped += 1;
        });
        let mixedType = null;
        let policies = resolved;
        if (resolved.length) {
            const typeId = resolved[0].policy_type_id;
            policies = resolved.filter((p) => p.policy_type_id === typeId);
            if (policies.length < resolved.length) mixedType = D.typeById[typeId];
        }
        return {policies, wasTruncated, dropped, mixedType};
    }

    function pickCell(policy) {
        const company = D.companyById[policy.company_id];
        const type = D.typeById[policy.policy_type_id];
        const title = C.policyTitle(policy);
        return `<td>
			<div class="cmp-pick">
				<div class="cp-head">
					<div class="logo-tile sm">${esc(C.companyName(company).trim().charAt(0).toUpperCase())}</div>
					<div class="cp-company">${esc(C.companyName(company))}<br/>★ ${Number(company.rating).toFixed(1)}</div>
					<button type="button" class="cmp-remove js-compare-remove" data-policy-id="${policy.id}" aria-label="${esc(t('compare.removeFromComparison', {title}))}">×</button>
				</div>
				<div class="type-pill">${C.TYPE_ICONS[type.key]} ${esc(C.typeName(type))}</div>
				<div class="cp-name">${esc(title)}</div>
				<div class="cp-price serif">${esc(C.priceFrom(policy))}</div>
			</div>
		</td>`;
    }

    const valueRow = (label, cells) =>
        `<tr><th>${esc(label)}</th>${cells.map((c) => `<td class="${c.best ? 'best' : ''}">${esc(c.value)}</td>`).join('')}</tr>`;

    function featureCell(c) {
        if (c.state === 'yes') {
            return `<td><span class="icon-dot yes">✓</span>${c.sub ? `<div class="cov-s">${esc(c.sub)}</div>` : ''}</td>`;
        }
        const title = c.state === 'no' ? t('compare.legendExcluded') : t('compare.legendNotStated');
        return `<td><span class="icon-dot no" title="${esc(title)}">✕</span></td>`;
    }

    function render() {
        const {policies, wasTruncated, dropped, mixedType} = resolveSelection();

        if (!policies.length) {
            root.innerHTML = `<div class="card cmp-card">
				<div class="cmp-empty co-empty">
					${wasTruncated ? `<p class="cmp-notice">${esc(t('compare.truncatedNotice'))}</p>` : ''}
					${dropped ? `<p class="cmp-notice">${esc(t('compare.droppedNotice'))}</p>` : ''}
					<p>${esc(t('compare.emptyTitle'))}</p>
					<p>${esc(t('compare.emptySubtitle'))}</p>
					<a class="btn btn-primary" href="policy-browse.html">${esc(t('compare.emptyCta'))}</a>
				</div>
			</div>`;
            return;
        }

        const type = D.typeById[policies[0].policy_type_id];
        const isTravel = type.key === 'travel';
        const annual = policies.map(annualTotalOf);
        const bestPrice = bestIndices(policies.map((p) => Number(p.base_price)), 'min');
        const bestAnnual = bestIndices(annual, 'min');
        const bestDiscount = bestIndices(policies.map((p) => Number(p.annual_discount_percent)), 'max');
        const bestCoverage = bestIndices(policies.map((p) => Number(p.max_coverage_amount)), 'max');
        const bestDuration = bestIndices(policies.map((p) => p.max_duration_days - p.min_duration_days), 'max');

        const pricing = [
            {
                label: isTravel ? t('compare.startingPriceTravel', {days: window.basePriceTerm(5).perDays}) : t('compare.startingPrice'),
                cells: policies.map((p, i) => ({value: formatAmd(p.base_price), best: bestPrice.has(i)})),
            },
            {
                hasData: annual.some((a) => a !== null),
                label: t('compare.annualTotal'),
                cells: annual.map((a, i) => ({value: a === null ? '—' : formatAmd(a), best: bestAnnual.has(i)})),
            },
            {
                hasData: policies.some((p) => Number(p.annual_discount_percent) > 0),
                label: t('compare.annualDiscount'),
                cells: policies.map((p, i) => ({
                    value: Number(p.annual_discount_percent) > 0 ? `${Number(p.annual_discount_percent)}%` : '—',
                    best: bestDiscount.has(i),
                })),
            },
        ].filter((r) => r.hasData !== false);

        const coverage = [
            {
                label: t('compare.maxCoverageAmount'),
                cells: policies.map((p, i) => ({
                    value: formatCoverage(p.max_coverage_amount),
                    best: bestCoverage.has(i)
                })),
            },
            {
                label: t('detail.durationRange'),
                cells: policies.map((p, i) => ({
                    value: formatDurationRange(p.min_duration_days, p.max_duration_days),
                    best: bestDuration.has(i)
                })),
            },
        ];

        // Feature rows: every feature of this type that at least one compared policy covers.
        const perPolicy = policies.map((p) => new Map(D.getCoverage(p.id).map((row) => [row.feature.id, row])));
        const featureRows = D.features
            .filter((f) => f.policy_type_id === type.id && perPolicy.some((m) => m.has(f.id) && m.get(f.id).covered))
            .map((f) => ({
                label: localize(f, 'label'),
                cells: perPolicy.map((m) => {
                    const row = m.get(f.id);
                    if (!row) return {state: 'na'};
                    return row.covered
                        ? {state: 'yes', sub: D.formatCoverageState(row.state, I.locale, formatAmd)}
                        : {state: 'no'};
                }),
            }));

        // The accent "Buy Policy" button marks the policy with the most advantages in THIS
        // comparison: best cells plus covered features. Ties fall to the earlier pick.
        const scores = policies.map((p, i) => (
            [...pricing, ...coverage].filter((r) => r.cells[i].best).length
            + featureRows.filter((r) => r.cells[i].state === 'yes').length
        ));
        const bestOverall = scores.indexOf(Math.max(...scores));

        const notices = [
            wasTruncated && t('compare.truncatedNotice'),
            dropped && t('compare.droppedNotice'),
            mixedType && t('compare.mixedTypeNotice', {type: C.typeName(mixedType)}),
        ].filter(Boolean);

        const addTiles = [];
        for (let slot = policies.length; slot < MAX; slot++) {
            addTiles.push(`<td><a class="cmp-add" href="policy-browse.html"><div class="add-icon">＋</div><div>${esc(t('compare.addAPolicy'))}</div></a></td>`);
        }

        root.innerHTML = `<div class="card cmp-card">
			${notices.length ? `<div class="cmp-notices">${notices.map((n) => `<p class="cmp-notice">${esc(n)}</p>`).join('')}</div>` : ''}
			<div class="table-scroll">
				<table class="cmp-table">
					<tbody>
					<tr class="cmp-picks">
						<td class="cmp-slots">${esc(t('compare.slotsUsed', {count: policies.length}))}</td>
						${policies.map(pickCell).join('')}${addTiles.join('')}
					</tr>
					${pricing.length ? `<tr class="sec"><td colspan="100%">${esc(t('compare.sectionPricing'))}</td></tr>${pricing.map((r) => valueRow(r.label, r.cells)).join('')}` : ''}
					<tr class="sec"><td colspan="100%">${esc(t('compare.sectionCoverage'))}</td></tr>
					${coverage.map((r) => valueRow(r.label, r.cells)).join('')}
					${featureRows.length ? `<tr class="sec"><td colspan="100%">${esc(t('compare.sectionFeatures'))}</td></tr>${featureRows.map((r) => `<tr><th>${esc(r.label)}</th>${r.cells.map(featureCell).join('')}</tr>`).join('')}` : ''}
					<tr class="cmp-actions">
						<td></td>
						${policies.map((p, i) => `<td>
							<div class="cmp-btns">
								<a class="btn ${i === bestOverall ? 'btn-primary' : 'btn-dark'} btn-block" href="${C.policyHref(p)}#calcCard">${esc(t('compare.buyPolicy'))}</a>
								<a class="btn btn-outline btn-block" href="${C.policyHref(p)}">${esc(t('compare.viewDetails'))}</a>
							</div>
						</td>`).join('')}
					</tr>
					</tbody>
				</table>
			</div>
			${featureRows.length ? `<div class="cov-legend">
				<span><span class="icon-dot yes">✓</span> ${esc(t('compare.legendCovered'))}</span>
				<span><span class="icon-dot no">✕</span> ${esc(t('compare.legendExcluded'))}</span>
			</div>` : ''}
		</div>`;
    }

    // ---- table behaviour (pan + highlight), re-bound after every render ----
    function enhance() {
        // All of them, not just the first: the wireframe reference page carries a second
        // table for the "1 of 3 slots used" state, and the live page could gain one.
        root.querySelectorAll('.table-scroll').forEach((scroller) => {
            // The grab cursor is a promise that dragging will do something, so it is only made
            // when the content actually overflows — which depends on the viewport, hence the
            // resize listener.
            const syncPannable = () => {
                scroller.classList.toggle('is-pannable', scroller.scrollWidth > scroller.clientWidth);
            };
            syncPannable();
            scroller._sync = syncPannable;

            let dragging = false;
            let startX = 0;
            let startScrollLeft = 0;

            scroller.addEventListener('pointerdown', (e) => {
                if (e.pointerType !== 'mouse' || e.button !== 0) return;
                // Buttons and links keep their normal behaviour — "×", "Buy Policy", "View
                // Details" and "Add a policy" all live inside this scroller.
                if (e.target.closest('a, button')) return;

                // Cleared per gesture, and before the check below: the click handler reads it to
                // tell a pan apart from a pick, and a pan that ended three gestures ago -- or
                // before the window was widened -- must not still be blocking one.
                scroller.dataset.panned = 'false';

                // Nothing to pan once the table fits. Without this a press on a table that cannot
                // scroll still took the grabbing cursor and blocked text selection, for a drag
                // that could never move anything.
                if (!scroller.classList.contains('is-pannable')) return;

                dragging = true;
                startX = e.clientX;
                startScrollLeft = scroller.scrollLeft;
                scroller.classList.add('is-grabbing');
            });

            scroller.addEventListener('pointermove', (e) => {
                if (!dragging) return;
                // Without this the drag selects the table's text instead of moving it.
                e.preventDefault();
                // A few pixels of jitter while clicking is not a pan -- only past that does this
                // gesture stop being a click as far as the highlight is concerned.
                if (Math.abs(e.clientX - startX) > 3) scroller.dataset.panned = 'true';
                scroller.scrollLeft = startScrollLeft - (e.clientX - startX);
            });

            // pointerup alone is not enough: releasing outside the element, or the browser
            // taking the pointer away, would otherwise leave it stuck in the dragging state.
            const stop = () => {
                if (!dragging) return;
                dragging = false;
                scroller.classList.remove('is-grabbing');
            };
            scroller.addEventListener('pointerup', stop);
            scroller.addEventListener('pointercancel', stop);
            scroller.addEventListener('pointerleave', stop);
        });

        // ── Row + column highlight, on CLICK ──────────────────────────────────────
        // This was hover first, and hover was wrong: a highlight that follows the pointer
        // repaints on the way to wherever the reader was actually going, so the table
        // flickers through columns nobody asked about, and the one thing being compared is
        // whichever cell the mouse happens to be resting on. A click picks one cell and
        // HOLDS it, which is what comparing needs -- read along the row, then look up the
        // column, without the highlight moving as your eye does.
        //
        // Clicking the same cell again clears it, so it can be dismissed without hunting
        // for neutral ground; clicking anywhere outside the table clears it too.
        //
        // See the .is-col-active / .is-row-active / .is-card-active rules in
        // css/pages/compare.css for what this paints, and why the column half cannot be
        // expressed in CSS alone.
        root.querySelectorAll('.cmp-table').forEach((table) => {
            let selected = null;

            const clear = () => {
                table.querySelectorAll('.is-col-active, .is-row-active, .is-card-active, .is-actions-active')
                    .forEach((el) => el.classList.remove(
                        'is-col-active', 'is-row-active', 'is-card-active', 'is-actions-active'));
                selected = null;
            };

            // Returns whether it actually lit anything, so the caller does not record a
            // selection that shows nothing on screen.
            const apply = (row, index) => {
                // Data rows are the ones led by a label <th>. A section heading is a single
                // colspan cell, and the card and button rows are not values to trace across.
                const isDataRow = row.cells[0] && row.cells[0].tagName === 'TH';

                // The lane covers the VALUES only. It stops short of the pick card and the
                // Buy/View buttons: those cells' padding runs to the table's outer edge, so a
                // background there boxed the card in a grey margin and ran the band off both
                // ends of the table. Ending at the values also leaves the lane a gap top and
                // bottom instead of bleeding into the edges.
                // Index 0 is the row-label column, which is not a policy.
                const lane = [];
                if (index >= 1) {
                    for (const r of table.rows) {
                        // Skips the section headings, whose single colspan cell is a td...
                        if (!r.cells[0] || r.cells[0].tagName !== 'TH') continue;
                        // ...and, with fewer than three policies selected, every data row for the
                        // columns the "Add a policy" tiles occupy: those rows are shorter than the
                        // picks row and have no cell there at all.
                        if (r.cells.length <= index) continue;
                        lane.push(r.cells[index]);
                    }
                }

                // Nothing to show: an empty comparison slot's column, or a section heading.
                // Leave the table at rest rather than recording an invisible selection that
                // would then need a second click to undo.
                if (!isDataRow && lane.length === 0) return false;

                if (isDataRow) row.classList.add('is-row-active');
                lane.forEach((c) => c.classList.add('is-col-active'));

                if (lane.length > 0) {
                    // The card heading the column is lifted rather than tinted, for the same
                    // reason the lane stops short of it. Its own class, so no rule has to paint a
                    // background and then undo it.
                    const picks = table.querySelector('tr.cmp-picks');
                    if (picks && picks.cells.length > index) {
                        picks.cells[index].classList.add('is-card-active');
                    }
                    // ...and the buttons at its foot, so the card and the buttons bracket the
                    // lane rather than it trailing off at the bottom.
                    const actions = table.querySelector('tr.cmp-actions');
                    if (actions && actions.cells.length > index) {
                        actions.cells[index].classList.add('is-actions-active');
                    }
                }

                return true;
            };

            table.addEventListener('click', (e) => {
                // A drag that actually moved ends in a click event too. That gesture was a pan,
                // not a pick -- see the pointermove handler above, which sets this flag.
                const scroller = table.closest('.table-scroll');
                if (scroller && scroller.dataset.panned === 'true') return;

                // The table's own controls keep their behaviour: the "×", "Buy Policy",
                // "View Details" and "Add a policy" all live inside it.
                if (e.target.closest('a, button')) return;

                const cell = e.target.closest('th, td');
                // Inside the table but on no cell at all. That really happens: beside an "Add a
                // policy" slot the data rows are shorter than the picks row, so the whole band
                // under that tile belongs to no cell. It is a click on nothing, so it puts the
                // table back to rest -- it used to return early instead, leaving the previous
                // selection stuck with no obvious way to dismiss it. (A nested table's cell is
                // likewise not this table's business.)
                if (!cell || cell.closest('.cmp-table') !== table) {
                    clear();
                    return;
                }

                const row = cell.parentElement;
                const index = cell.cellIndex;
                const isSameCell = selected && selected.row === row && selected.index === index;

                clear();
                if (isSameCell) return;

                if (apply(row, index)) {
                    selected = {row, index};
                }
            });

            // Exposed so the single document-level click listener below can reset it.
            table._clear = clear;
        });
    }

    root.addEventListener('click', (e) => {
        const btn = e.target.closest('.js-compare-remove');
        if (btn) window.Compare.remove(btn.dataset.policyId);
    });

    // One document-level listener for every table across re-renders: a click outside a
    // table puts it back to rest.
    document.addEventListener('click', (e) => {
        root.querySelectorAll('.cmp-table').forEach((table) => {
            if (table._clear && !table.contains(e.target)) table._clear();
        });
    });
    window.addEventListener('resize', () => {
        root.querySelectorAll('.table-scroll').forEach((s) => {
            if (s._sync) s._sync();
        });
    });

    // Rendered synchronously, before main.js's DOMContentLoaded pass, so i18n and the nav
    // badge apply on top; remove buttons and other tabs re-render through the compare event.
    const redraw = () => {
        render();
        enhance();
    };
    redraw();
    window.addEventListener('insurenow:compare', redraw);
})();
