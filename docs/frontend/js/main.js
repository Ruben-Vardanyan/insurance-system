// main.js — shared across all pages. Runs after layout.js has injected the header/footer.

document.addEventListener('DOMContentLoaded', () => {
    // Translate everything the page marked with data-i18n / data-i18n-attr (header and footer included).
    window.I18n.apply();

    // Highlight the active top-nav link based on the current filename. The live
    // app sets this server-side instead; here the pages are static, so the drawer
    // rows are matched the same way.
    const PARENT = {'policy.html': 'policy-browse.html', 'company.html': 'company-list.html'};
    const file = window.location.pathname.split('/').pop() || 'index.html';
    const current = PARENT[file] || file;
    document.querySelectorAll('.nav-links a, .drawer-link').forEach(link => {
        const href = link.getAttribute('href');
        if (href && href !== '#' && href === current) link.classList.add('active');
    });

    // Language switcher — a custom trigger + menu, not <select>: see base.css for why.
    // Picking a language saves it in localStorage and reloads, so every script re-renders
    // in that language (see i18n.js).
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
                window.I18n.setLocale(option.dataset.code);
            });
        });

        document.addEventListener('click', (e) => {
            if (!switcher.contains(e.target)) close();
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') close();
        });
    });

    // Drawer language row — same switch as above.
    document.querySelectorAll('.drawer-lang').forEach(row => {
        row.querySelectorAll('button').forEach(btn => {
            btn.addEventListener('click', () => {
                row.querySelectorAll('button').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                window.I18n.setLocale(btn.dataset.code);
            });
        });
    });

    // Log out buttons (avatar menu + drawer). Clears the session and returns to the home page.
    document.querySelectorAll('.js-logout').forEach(btn => {
        btn.addEventListener('click', () => window.Auth.logout());
    });

    // Compare buttons ("Compare +" on cards, "Add to Compare" on a policy page). Same
    // rules as the real app: at most 3 policies, all of the same policy type.
    const compareToast = (message) => {
        let toast = document.querySelector('.compare-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.className = 'compare-toast';
            toast.setAttribute('role', 'status');
            document.body.appendChild(toast);
        }
        toast.textContent = message;
        toast.classList.add('show');
        clearTimeout(compareToast.timer);
        compareToast.timer = setTimeout(() => toast.classList.remove('show'), 3000);
    };

    const paintCompareButtons = () => {
        document.querySelectorAll('.js-compare-toggle').forEach(btn => {
            const added = window.Compare.has(btn.dataset.policyId);
            btn.classList.toggle('is-added', added);
            btn.textContent = added ? window.t('policy.compareAdded') : (btn.dataset.addLabel || window.t('policy.compare'));
        });
    };

    // Delegated, so buttons added later by page scripts (browse results, tables) just work.
    document.addEventListener('click', (e) => {
        const btn = e.target.closest('.js-compare-toggle');
        if (!btn) return;
        const id = Number(btn.dataset.policyId);
        if (window.Compare.has(id)) {
            window.Compare.remove(id);
        } else {
            const result = window.Compare.add(id, Number(btn.dataset.policyTypeId));
            if (!result.ok) {
                compareToast(window.t(result.reason === 'full' ? 'policy.compareFull' : 'policy.compareDifferentType'));
                return;
            }
        }
        paintCompareButtons();
    });
    window.addEventListener('insurenow:compare', paintCompareButtons);
    window.paintCompareButtons = paintCompareButtons;
    paintCompareButtons();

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
    document.querySelectorAll('.chip-row:not(.freq-toggle)').forEach(row => {
        row.querySelectorAll('.chip').forEach(chip => {
            chip.addEventListener('click', () => {
                row.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
                chip.classList.add('active');
            });
        });
    });

    // Payment method tabs
    document.querySelectorAll('.method-grid').forEach(grid => {
        grid.querySelectorAll('.method').forEach(m => {
            m.addEventListener('click', () => {
                grid.querySelectorAll('.method').forEach(x => x.classList.remove('active'));
                m.classList.add('active');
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
