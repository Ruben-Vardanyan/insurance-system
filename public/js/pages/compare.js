// compare.js — the two things the comparison TABLE itself does: drag-to-pan, and the
// click-to-highlight row/column lane.
//
// DRAG-TO-PAN.
// The table is wider than a phone screen on purpose (see .cmp-table's min-width in
// css/pages/compare.css): squeezing four columns into 390px crushes every one of them.
// Touch pans it natively. A mouse does not — on a desktop the only way to scroll a
// horizontal overflow is shift+wheel, which nobody discovers — so a click-and-drag is
// wired up here for pointers that need it.
//
// MOUSE ONLY, deliberately. Taking over pointermove on touch would replace the
// browser's own momentum scrolling with a worse copy of it, so touch is left alone.
//
// The selection itself (which policies are compared, the "×" remove buttons, the nav
// badge) is NOT here: it lives in js/compareSelection.js, which runs on every page
// because "Compare +" buttons appear on browse, home and company detail too.

document.addEventListener('DOMContentLoaded', () => {
  // All of them, not just the first: the wireframe reference page carries a second
  // table for the "1 of 3 slots used" state, and the live page could gain one.
  document.querySelectorAll('.table-scroll').forEach((scroller) => {
    // The grab cursor is a promise that dragging will do something, so it is only made
    // when the content actually overflows — which depends on the viewport, hence the
    // resize listener.
    const syncPannable = () => {
      scroller.classList.toggle('is-pannable', scroller.scrollWidth > scroller.clientWidth);
    };
    syncPannable();
    window.addEventListener('resize', syncPannable);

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
  document.querySelectorAll('.cmp-table').forEach((table) => {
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
        selected = { row, index };
      }
    });

    // Any click that is not inside THIS table puts it back to rest -- including a
    // click in another comparison table on the same page, which the wireframe
    // reference page really does have. Testing for ".cmp-table" instead would leave
    // both tables lit at once, each waiting for the other to be dismissed.
    document.addEventListener('click', (e) => {
      if (!table.contains(e.target)) clear();
    });
  });
});
