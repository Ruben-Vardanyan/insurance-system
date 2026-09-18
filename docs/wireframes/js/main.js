// main.js — shared across all pages

document.addEventListener('DOMContentLoaded', () => {
  // Highlight the active top-nav link based on the current filename. The live
  // app sets this server-side instead; here the pages are static, so the drawer
  // rows are matched the same way.
  const current = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-links a, .drawer-link').forEach(link => {
    const href = link.getAttribute('href');
    if (href && href !== '#' && href === current) link.classList.add('active');
  });

  // Language switcher — a custom trigger + menu, not <select>: see base.css for
  // why. There is no backend here, so picking a language only updates the label.
  document.querySelectorAll('.lang-switcher').forEach(switcher => {
    const trigger = switcher.querySelector('.lang-trigger');
    const menu = switcher.querySelector('.lang-menu');
    const label = trigger.querySelector('span');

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
        menu.querySelectorAll('li').forEach(o => o.classList.remove('active'));
        option.classList.add('active');
        label.textContent = option.dataset.label;
        close();
      });
    });

    document.addEventListener('click', (e) => {
      if (!switcher.contains(e.target)) close();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
    });
  });

  // Drawer language row — visual only, same as above.
  document.querySelectorAll('.drawer-lang').forEach(row => {
    row.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', () => {
        row.querySelectorAll('button').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
      });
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
    const setOpen = (open) => {
      drawer.classList.toggle('open', open);
      backdrop.classList.toggle('open', open);
      document.body.classList.toggle('nav-open', open);
      burger.setAttribute('aria-expanded', String(open));
    };

    burger.addEventListener('click', () => {
      setOpen(!drawer.classList.contains('open'));
    });

    backdrop.addEventListener('click', () => setOpen(false));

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

  // Notification preference toggles (profile.html, Task 10). Each button sits next to a
  // real (hidden) checkbox that actually gets submitted — see profile.html's markup.
  document.querySelectorAll('.toggle').forEach(t => {
    t.addEventListener('click', () => {
      t.classList.toggle('on');
      t.classList.toggle('off');
      const inputId = t.getAttribute('data-pref-input');
      const input = inputId && document.getElementById(inputId);
      if (input) input.checked = t.classList.contains('on');
    });
  });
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
