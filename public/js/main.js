// main.js — shared across all pages

document.addEventListener('DOMContentLoaded', () => {
  // Highlight the active top-nav link based on the current filename
  const current = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-links a').forEach(link => {
    const href = link.getAttribute('href');
    if (href && href !== '#' && href === current) link.classList.add('active');
  });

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

  // Notification preference toggles (visual only for now)
  document.querySelectorAll('.toggle').forEach(t => {
    t.addEventListener('click', () => {
      t.classList.toggle('on');
      t.classList.toggle('off');
      // TODO: PATCH /api/users/me/preferences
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
