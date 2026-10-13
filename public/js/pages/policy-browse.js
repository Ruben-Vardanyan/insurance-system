// policy-browse.js
// Search, the type chips, and the filter sidebar are all server-rendered GET filters
// (GET /policies?q=&type=&minPrice=&maxPrice=&coverage=&minRating=&duration=&page=), so
// filtering itself needs no client JS — nothing here ever fetches or submits on its own.
// Two purely-cosmetic exceptions:
//   - the price range: two number inputs and a dual-handle slider are kept in sync for
//     a nicer drag/type experience. "Apply Filters" (or Enter in a text field) still
//     does the actual submitting, same as every other filter.
//   - on narrow screens, the filter panel starts collapsed behind a toggle button
//     (policy-browse.css animates it via .filters.open) instead of dumping its full
//     height above the results.
// Rating buttons submit immediately on click; type chips and pager links are plain
// navigation that carry the current filter state forward in the query string.
// TODO (Task 7): "Compare +" adds a policy id to the compare selection, capped at 3.

document.addEventListener('DOMContentLoaded', () => {
  // Mobile filter toggle: collapsed by default at <=1020px (base.css), expanded via
  // this class — same technique as nav.ejs's drawer (a class, not the `hidden`
  // attribute, so the CSS max-height transition can actually run).
  const filtersToggle = document.getElementById('filtersToggle');
  const filtersPanel = document.getElementById('filtersPanel');
  if (filtersToggle && filtersPanel) {
    filtersToggle.addEventListener('click', () => {
      const open = !filtersPanel.classList.contains('open');
      filtersPanel.classList.toggle('open', open);
      filtersToggle.setAttribute('aria-expanded', String(open));
    });
  }

  const rangeGroup = document.querySelector('[data-price-range]');
  if (!rangeGroup) return;

  const numMin = document.querySelector('[data-role="price-num-min"]');
  const numMax = document.querySelector('[data-role="price-num-max"]');
  const rangeMin = document.querySelector('[data-role="price-range-min"]');
  const rangeMax = document.querySelector('[data-role="price-range-max"]');
  const fill = document.querySelector('[data-role="price-fill"]');

  const bounds = { min: Number(rangeMin.min), max: Number(rangeMin.max) };
  const clamp = (value) => Math.min(Math.max(value, bounds.min), bounds.max);

  // The track/thumbs are inset 8px on each side (policy-browse.css — keeps the thumb's
  // circle from ever needing to overhang past .dual-range's own edge), so 0%/100% of
  // raw container width is NOT where the handles actually sit. `calc()` with a unitless
  // fraction keeps the fill's edges pinned to the same 8px-inset track the thumbs move
  // along, at any container width, without hardcoding a pixel span.
  const updateFill = () => {
    const lo = Number(rangeMin.value);
    const hi = Number(rangeMax.value);
    const span = bounds.max - bounds.min;
    const fracLo = (lo - bounds.min) / span;
    const fracHi = (hi - bounds.min) / span;
    fill.style.left = `calc(8px + ${fracLo} * (100% - 16px))`;
    fill.style.width = `calc(${fracHi - fracLo} * (100% - 16px))`;
  };

  // Dragging either handle: the two can never cross, so the filter's own >= / <=
  // logic never sees an inverted range.
  rangeMin.addEventListener('input', () => {
    if (Number(rangeMin.value) > Number(rangeMax.value)) rangeMin.value = rangeMax.value;
    numMin.value = rangeMin.value;
    updateFill();
  });
  rangeMax.addEventListener('input', () => {
    if (Number(rangeMax.value) < Number(rangeMin.value)) rangeMax.value = rangeMin.value;
    numMax.value = rangeMax.value;
    updateFill();
  });

  // When both handles sit at (or near) the same value, whichever one was just grabbed
  // needs to render on top, or the other one blocks it from being dragged further.
  rangeMin.addEventListener('pointerdown', () => {
    rangeMin.style.zIndex = '2';
    rangeMax.style.zIndex = '1';
  });
  rangeMax.addEventListener('pointerdown', () => {
    rangeMax.style.zIndex = '2';
    rangeMin.style.zIndex = '1';
  });

  // Typing a number: corrected (clamped to the bounds, and to not cross the other
  // handle) only once the field is left, so a user isn't fighting the input mid-edit.
  const syncFromNumber = (input, isMin) => {
    if (input.value === '') return;
    let value = clamp(Number(input.value));
    if (isMin) {
      value = Math.min(value, Number(rangeMax.value));
      rangeMin.value = value;
    } else {
      value = Math.max(value, Number(rangeMin.value));
      rangeMax.value = value;
    }
    input.value = value;
    updateFill();
  };
  numMin.addEventListener('change', () => syncFromNumber(numMin, true));
  numMax.addEventListener('change', () => syncFromNumber(numMax, false));

  updateFill();
});
