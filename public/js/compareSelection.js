// compareSelection.js — shared across every page, not just /compare.
//
// "Add to compare" (Task 7) collects up to 3 policy ids client-side, in
// localStorage -- there is no server-side session state for a comparison
// list. This one script wires every "Compare +" button (views/partials/
// policy-card.ejs, used by browse/home/company-detail) and the nav
// "Compare N/3" badge (views/partials/nav.ejs, present on every page), so the
// three pages that render a policy card cannot drift into three different
// implementations of the same toggle.
//
// Comparison is restricted to one policy_type_id at a time (decided during
// Task 7): a policy of a different type than what's already selected is
// rejected here, at the point the user actually tries to add it, rather than
// silently accepted and sorted out later on /compare.

const COMPARE_STORAGE_KEY = 'insurenow.compareSelection';
const MAX_COMPARE = 3;
const COMPARE_PATH = '/compare';

// The one place the compare URL is built. Three callers need it -- the nav badge's
// href, the "x" remove button, and the cross-tab resync below -- and they must agree
// exactly, since /compare renders whatever ?ids= says and nothing else.
function compareUrlFor(items) {
  return items.length
    ? `${COMPARE_PATH}?ids=${items.map((item) => item.id).join(',')}`
    : COMPARE_PATH;
}

// More than one URL reaches the compare page, so a literal pathname comparison would
// miss some of them. Express runs with both `strict routing` and `case sensitive
// routing` at their defaults (off), so /compare/, /Compare and /COMPARE/ all render
// exactly the same page -- verified against the running app, not assumed. A tab
// sitting on any of those spellings has the same stale table as one on /compare and
// must self-correct the same way. Trailing slashes are trimmed and the path is
// lowercased to match what the router itself accepts.
function isComparePage() {
  return window.location.pathname.replace(/\/+$/, '').toLowerCase() === COMPARE_PATH;
}

function readSelection() {
  try {
    const parsed = JSON.parse(localStorage.getItem(COMPARE_STORAGE_KEY));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    // Private browsing, cleared site data, or corrupted JSON -- treat exactly
    // like an empty selection rather than breaking every page that loads this.
    return [];
  }
}

function writeSelection(selection) {
  try {
    localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(selection));
  } catch {
    // Storage full or unavailable -- the page still reflects the change for
    // this view, it just won't survive a reload.
  }
}

// One toast, reused for every message, rather than stacking a new element per
// click -- console.log-free way to surface "list is full" without the
// browser-blocking alert()/confirm() this project avoids everywhere else.
function showToast(message) {
  let toast = document.querySelector('.compare-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'compare-toast';
    toast.setAttribute('role', 'status');
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 3000);
}

document.addEventListener('DOMContentLoaded', () => {
  const strings = document.getElementById('compareStrings');
  // nav.ejs always renders this partial, on every page -- bail rather than
  // throw if it's ever missing instead of assumed.
  if (!strings) return;

  let selection = readSelection();

  // Only present on /compare, and only when the URL actually asked to compare
  // something (controllers/compareController.js). Reconciles localStorage to
  // exactly what the server resolved, so an id whose policy was deleted or
  // deactivated after being added gets pruned here -- that policy's card, and
  // so its "Compare +" button, will never be rendered again for the user to
  // un-toggle it themselves.
  const resolved = document.getElementById('compareResolved');
  if (resolved) {
    const ids = resolved.dataset.ids
      ? resolved.dataset.ids.split(',').map(Number).filter(Number.isFinite)
      : [];
    const policyTypeId = Number(resolved.dataset.policyTypeId) || null;
    selection = ids.map((id) => ({ id, policyTypeId }));
    writeSelection(selection);
  }

  function updateBadges() {
    const href = compareUrlFor(selection);
    // t()'s own {{count}} interpolation already produced "Compare __N__/3" (or
    // whatever word order the active locale uses) server-side -- this only
    // fills in the one number that changes without knowing the locale itself.
    const label = strings.dataset.badgeTemplate.replace('__N__', String(selection.length));
    document.querySelectorAll('.js-compare-badge').forEach((badge) => {
      badge.textContent = label;
      badge.href = href;
      // Filled once anything is selected. At rest the badge is a dashed, muted pill,
      // which reads as "nothing here yet" — and at 1/3 vs 0/3 that is the only thing
      // distinguishing them, a single character most people never look at.
      badge.classList.toggle('has-items', selection.length > 0);
    });
  }

  function updateButtons() {
    document.querySelectorAll('.js-compare-toggle').forEach((btn) => {
      const added = selection.some((item) => item.id === Number(btn.dataset.policyId));
      btn.classList.toggle('is-added', added);
      // A button may carry its own wording: the policy card is tight and says
      // "Compare +", while the detail page's sidebar has room for "Add to Compare".
      // Without the override this would overwrite that longer label on page load.
      const addLabel = btn.dataset.addLabel || strings.dataset.addLabel;
      const addedLabel = btn.dataset.addedLabel || strings.dataset.addedLabel;
      btn.textContent = added ? addedLabel : addLabel;
    });
  }

  function toggle(btn) {
    const id = Number(btn.dataset.policyId);
    const policyTypeId = Number(btn.dataset.policyTypeId);
    const existingIndex = selection.findIndex((item) => item.id === id);

    if (existingIndex !== -1) {
      selection.splice(existingIndex, 1);
    } else {
      if (selection.length >= MAX_COMPARE) {
        showToast(strings.dataset.fullMessage);
        return;
      }
      if (selection.length > 0 && selection[0].policyTypeId !== policyTypeId) {
        showToast(strings.dataset.differentTypeMessage);
        return;
      }
      selection.push({ id, policyTypeId });
    }

    writeSelection(selection);
    updateButtons();
    updateBadges();
  }

  document.querySelectorAll('.js-compare-toggle').forEach((btn) => {
    btn.addEventListener('click', () => toggle(btn));
  });

  // The "×" on a compare-page card. That page is server-rendered from ?ids=, so
  // dropping one means rewriting the URL and reloading -- not just re-styling a
  // button the way the browse-page toggle does. Without this a full list could
  // not be emptied from the page that shows it: the only other un-pick control
  // is the "Compare +" button on the policy's own card, which may well be on
  // another page of browse results.
  document.querySelectorAll('.js-compare-remove').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.policyId);
      selection = selection.filter((item) => item.id !== id);
      writeSelection(selection);
      window.location.href = compareUrlFor(selection);
    });
  });

  // The badge and the buttons are painted from localStorage on load -- but a page
  // restored by the browser's Back button is NOT loaded. The back/forward cache
  // hands back the whole page from memory, DOM included, and deliberately does not
  // re-run DOMContentLoaded, so every page visited BEFORE a policy was added comes
  // back still showing the badge it was snapshotted with: "Compare 0/3" over a
  // selection that is really 1/3.
  //
  // That is not just a stale number. updateBadges() also owns the badge's href, so
  // the restored badge still points at a bare /compare with no ?ids= -- following it
  // renders the "no policies selected" empty state over a selection that is sitting
  // intact in localStorage the whole time. (The compare page only prunes storage when
  // the URL actually carried ids, so nothing is lost -- but the user is being told
  // their list is empty, which is worse than a wrong count.)
  //
  // Guarded on event.persisted, which is true only for a genuine back/forward-cache
  // restore. pageshow also fires on every ordinary load -- after the load event, so
  // after the reconciliation above -- and re-reading storage there would undo that
  // reconciliation in exactly the case the first paint below is careful to protect:
  // when writeSelection() could not persist it (private browsing, storage full), the
  // re-read returns the stale value it failed to overwrite. On a normal load
  // `selection` is already correct and there is nothing to re-sync.
  function syncFromStorage() {
    selection = readSelection();
    updateButtons();
    updateBadges();
  }

  window.addEventListener('pageshow', (e) => {
    if (e.persisted) syncFromStorage();
  });

  // Same staleness, different cause: localStorage is shared by every tab on this
  // origin, but the DOM is not. Add a policy in one tab and a second tab left open
  // on the browse page keeps its own now-wrong badge and its own un-filled
  // "Compare +" buttons until something makes it navigate -- and its badge href
  // still points at a bare /compare, so following it shows the empty state over a
  // selection that really has policies in it. Exactly the Back-button bug above,
  // reached sideways.
  //
  // The 'storage' event fires only in the OTHER tabs, never in the one that did the
  // writing, which is precisely the set of tabs that need repainting -- so there is
  // no echo to guard against.
  window.addEventListener('storage', (e) => {
    // Only our own key, and only real localStorage. e.key is null when a tab calls
    // localStorage.clear(), which wipes the selection too and so must also resync.
    if (e.storageArea !== localStorage) return;
    if (e.key !== null && e.key !== COMPARE_STORAGE_KEY) return;
    syncFromStorage();

    // On /compare the badge is not the only thing that goes stale. The table itself is
    // server-rendered from ?ids=, so a policy another tab just removed is still sitting
    // in it -- its column, its prices, its Buy button -- and this page is now showing a
    // comparison that no longer exists.
    //
    // Rebuilding the table here is not the answer: dropping a column changes which
    // cells are "best" and which policy holds the most advantages, so it would mean a
    // second copy of controllers/compareController.js in the browser, free to drift
    // from the first. This page fetches the real one instead.
    if (!isComparePage()) return;
    // What the server actually rendered, which is not always what the URL asked for
    // (ids can be dropped as unresolvable, or trimmed to one policy type).
    const shownIds = (resolved && resolved.dataset.ids) || '';
    const nextIds = selection.map((item) => item.id).join(',');
    if (nextIds === shownIds) return;

    // Navigating to the NEW ids, NOT reloading the current URL. A reload would
    // re-render the same stale comparison and then hand the reconciliation block above
    // the old ids, which it writes straight back into localStorage -- resurrecting the
    // policy the other tab just removed, in every tab at once. The URL is the stale
    // thing here, so reloading it cannot be the fix.
    //
    // replace() rather than assigning href: the history entry being left behind is a
    // comparison that no longer exists, and Back should not return to it.
    window.location.replace(compareUrlFor(selection));
  });

  // Note that this correction is deliberately NOT wired to pageshow as well. A page
  // restored by the Back button is stale in the same way, but there the stale URL is
  // what the user explicitly asked for -- redirecting it would bounce them straight
  // forward again and leave Back looking broken. Only a live change from another tab,
  // which by definition happened after this page was rendered, redirects.

  // The first paint deliberately does NOT go through syncFromStorage(): `selection` is
  // already correct here, and on /compare it holds the just-reconciled list. Re-reading
  // storage instead would quietly undo that reconciliation in the one case where
  // writeSelection() failed to persist it -- private browsing, storage full -- by
  // reading back the stale value it could not overwrite. That is also why the pageshow
  // listener above is gated on `persisted`.
  updateButtons();
  updateBadges();
});
