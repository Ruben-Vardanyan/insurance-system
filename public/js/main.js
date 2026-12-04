// main.js — shared across all pages

document.addEventListener('DOMContentLoaded', () => {
  // Language switcher — a custom trigger + menu, not <select>: see base.css for
  // why. Not inline onclick attributes either — the app's CSP sets
  // script-src-attr 'none', which silently blocks those.
  document.querySelectorAll('.lang-switcher').forEach(switcher => {
    const trigger = switcher.querySelector('.lang-trigger');
    const menu = switcher.querySelector('.lang-menu');
    const form = switcher.querySelector('.lang-form');
    const codeInput = switcher.querySelector('.lang-code-input');

    const close = () => {
      menu.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
    };

    trigger.addEventListener('click', () => {
      const opening = menu.hidden;
      menu.hidden = !opening;
      trigger.setAttribute('aria-expanded', String(opening));
    });

    menu.querySelectorAll('li').forEach(option => {
      option.addEventListener('click', () => {
        codeInput.value = option.dataset.code;
        form.submit();
      });
    });

    document.addEventListener('click', (e) => {
      if (!switcher.contains(e.target)) close();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
    });
  });

  // Avatar menu (Profile / Log out) — same mechanics as the language switcher.
  document.querySelectorAll('.user-menu').forEach(menu => {
    const trigger = menu.querySelector('.avatar');
    const panel = menu.querySelector('.user-menu-panel');

    const close = () => {
      panel.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
    };

    trigger.addEventListener('click', () => {
      const opening = panel.hidden;
      panel.hidden = !opening;
      trigger.setAttribute('aria-expanded', String(opening));
    });

    document.addEventListener('click', (e) => {
      if (!menu.contains(e.target)) close();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
    });
  });

  // Mobile drawer. Open/close is a class toggle rather than the `hidden`
  // attribute so the CSS slide transition can actually run — see base.css.
  const burger = document.querySelector('.nav-burger');
  const drawer = document.querySelector('.nav-drawer');
  const backdrop = document.querySelector('.nav-backdrop');

  if (burger && drawer && backdrop) {
    // `body.nav-open { overflow: hidden }` stops wheel, scrollbar and keyboard scrolling,
    // but a finger drag still scrolls the page behind the drawer on a phone. Blocking
    // touchmove is what covers that gap.
    //
    // This rather than `overflow: hidden` on <html>, which also works but changes the
    // scrollport the sticky topbar resolves against — the header came unstuck and scrolled
    // away, leaving bare page content above a drawer that positions itself below it.
    //
    // Scrolling INSIDE the drawer is still allowed: it has its own overflow-y and can be
    // taller than the screen. passive:false because a passive listener may not preventDefault.
    const blockTouchScroll = (e) => {
      if (!drawer.contains(e.target)) e.preventDefault();
    };

    const setOpen = (open) => {
      drawer.classList.toggle('open', open);
      backdrop.classList.toggle('open', open);
      document.body.classList.toggle('nav-open', open);
      if (open) {
        document.addEventListener('touchmove', blockTouchScroll, { passive: false });
      } else {
        document.removeEventListener('touchmove', blockTouchScroll, { passive: false });
      }
      burger.setAttribute('aria-expanded', String(open));
    };

    burger.addEventListener('click', () => {
      setOpen(!drawer.classList.contains('open'));
    });

    backdrop.addEventListener('click', () => setOpen(false));

    // Navigating away from within the drawer should not leave it mid-open if the
    // browser restores the page from cache.
    drawer.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => setOpen(false));
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && drawer.classList.contains('open')) {
        setOpen(false);
        burger.focus();
      }
    });

    // Resizing up to the desktop layout hides the burger, so close the drawer
    // too — otherwise `body` would stay scroll-locked with no way to unlock it.
    window.matchMedia('(min-width: 1025px)').addEventListener('change', (e) => {
      if (e.matches) setOpen(false);
    });
  }

  // Type/filter chips — single select within a row
  document.querySelectorAll('.chip-row').forEach(row => {
    // Not a row of radio-backed chips (the calculator's payment plan): those are styled by
    // :checked, which is always right. A click-only .active there went stale whenever the
    // page changed the radio in code, so two chips showed as selected at once.
    if (row.querySelector('input[type="radio"]')) return;
    row.querySelectorAll('.chip').forEach(chip => {
      chip.addEventListener('click', () => {
        row.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        // TODO: re-fetch results for the selected type
      });
    });
  });

  // Payment method tabs
  document.querySelectorAll('.method-grid').forEach(grid => {
    grid.querySelectorAll('.method').forEach(m => {
      m.addEventListener('click', () => {
        grid.querySelectorAll('.method').forEach(x => x.classList.remove('active'));
        m.classList.add('active');
        // TODO: swap the fields below to match the chosen method
      });
    });
  });

  // Show/hide password toggles (login + register)
  // The icon is injected here rather than in the markup so the button simply
  // isn't rendered as an eye if JS is unavailable — it would do nothing anyway.
  const EYE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
  const EYE_OFF = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';

  document.querySelectorAll('.password-toggle').forEach(btn => {
    const input = btn.parentNode.querySelector('input');
    if (!input) return;

    btn.innerHTML = EYE;
    btn.addEventListener('click', () => {
      const reveal = input.type === 'password';
      input.type = reveal ? 'text' : 'password';
      btn.innerHTML = reveal ? EYE_OFF : EYE;
      btn.setAttribute('aria-label', reveal ? 'Hide password' : 'Show password');
      input.focus();
    });
  });

  // Notification preference toggles (profile.ejs, Task 10). Each button sits next to a
  // real (hidden) checkbox that actually gets submitted — the button is purely the visual
  // pill; data-pref-input names which checkbox to keep in sync so the form POSTs the state
  // the user sees, not whatever the checkbox's own default was.
  document.querySelectorAll('.toggle').forEach(t => {
    t.addEventListener('click', () => {
      t.classList.toggle('on');
      t.classList.toggle('off');
      const inputId = t.getAttribute('data-pref-input');
      const input = inputId && document.getElementById(inputId);
      if (input) input.checked = t.classList.contains('on');
    });
  });

  // ── Custom listbox selects, same mechanics as the two dropdowns above ──
  //
  // A native <select>'s option list is drawn by the OS outside the page, so it paints over
  // a sticky header no matter what z-index the header carries — the same reason the
  // language switcher isn't a <select> either (see base.css). Scoped to .calc-inputs (the
  // premium calculator) and .cd-admin-review (the admin claim-status select, Task 10 — the
  // native popup opened pinned to the top of the viewport instead of flipping above its
  // trigger on a scrolled claim page, covering the nav): the browse filters and the auth
  // forms keep their native selects, where the OS picker on a phone is worth more than
  // matching chrome.
  //
  // Progressive enhancement, deliberately: the real <select> stays in the DOM and remains
  // the source of truth. This only writes to it and fires `change`, so a caller reading
  // .value/.selectedOptions off it (public/js/pages/policy-detail.js's calculator; the
  // admin review form's own native submission) needs no knowledge of this widget. With JS
  // off, the native control is still there.
  function enhanceSelect(select) {
    const field = select.closest('.field');
    const label = field && field.querySelector('label');

    const wrap = document.createElement('div');
    wrap.className = 'select-menu';
    select.parentNode.insertBefore(wrap, select);
    wrap.appendChild(select);

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'select-trigger';
    trigger.id = select.id + '-trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');

    const list = document.createElement('ul');
    list.className = 'select-list';
    list.setAttribute('role', 'listbox');
    list.tabIndex = -1;
    list.hidden = true;

    Array.from(select.options).forEach((option, i) => {
      const li = document.createElement('li');
      li.id = select.id + '-opt-' + i;
      li.setAttribute('role', 'option');
      li.textContent = option.textContent;
      li.dataset.value = option.value;
      list.appendChild(li);
    });

    wrap.append(trigger, list);

    // The native control is now decorative: kept for its value and its change event, but
    // out of the tab order and hidden from screen readers so it isn't announced twice.
    select.classList.add('select-native');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');
    // A <label for> pointing at a hidden control would focus nothing; point it at the
    // trigger, which is labelable in its own right.
    if (label) label.setAttribute('for', trigger.id);

    const options = Array.from(list.children);
    let activeIndex = Math.max(0, select.selectedIndex);

    const syncFromSelect = () => {
      trigger.textContent = select.selectedOptions[0] ? select.selectedOptions[0].textContent : '';
      options.forEach((li, i) => {
        const on = i === select.selectedIndex;
        li.classList.toggle('active', on);
        li.setAttribute('aria-selected', String(on));
      });
    };

    const setActive = (i) => {
      activeIndex = Math.max(0, Math.min(options.length - 1, i));
      options.forEach((li, n) => li.classList.toggle('focused', n === activeIndex));
      list.setAttribute('aria-activedescendant', options[activeIndex].id);
      options[activeIndex].scrollIntoView({ block: 'nearest' });
    };

    const open = () => {
      list.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      setActive(select.selectedIndex);
      list.focus();
    };

    const close = ({ focusTrigger = false } = {}) => {
      if (list.hidden) return;
      list.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      options.forEach(li => li.classList.remove('focused'));
      if (focusTrigger) trigger.focus();
    };

    const choose = (i) => {
      if (select.selectedIndex !== i) {
        select.selectedIndex = i;
        syncFromSelect();
        // The calculator listens for this exactly as it did on the native control.
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
      close({ focusTrigger: true });
    };

    trigger.addEventListener('click', () => (list.hidden ? open() : close({ focusTrigger: true })));

    trigger.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        open();
      }
    });

    options.forEach((li, i) => {
      li.addEventListener('click', () => choose(i));
      li.addEventListener('mousemove', () => setActive(i));
    });

    list.addEventListener('keydown', (e) => {
      switch (e.key) {
        case 'ArrowDown': e.preventDefault(); setActive(activeIndex + 1); break;
        case 'ArrowUp': e.preventDefault(); setActive(activeIndex - 1); break;
        case 'Home': e.preventDefault(); setActive(0); break;
        case 'End': e.preventDefault(); setActive(options.length - 1); break;
        case 'Enter':
        case ' ': e.preventDefault(); choose(activeIndex); break;
        case 'Escape': e.preventDefault(); close({ focusTrigger: true }); break;
        case 'Tab': close(); break;
        default: break;
      }
    });

    document.addEventListener('click', (e) => {
      if (!wrap.contains(e.target)) close();
    });

    syncFromSelect();
  }

  document.querySelectorAll('.calc-inputs select').forEach(enhanceSelect);
  document.querySelectorAll('.cd-admin-review select').forEach(enhanceSelect);
});

// TODO: shared fetch helper once the backend exists
// async function api(path, options = {}) {
//   const res = await fetch(`/api${path}`, {
//     headers: { 'Content-Type': 'application/json' },
//     ...options,
//   });
//   if (!res.ok) throw new Error(`API error ${res.status}`);
//   return res.json();
// }
