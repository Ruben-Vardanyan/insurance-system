// store.js — everything the site remembers lives in localStorage, under "insurenow.*":
//   insurenow.session           { email, role, firstName, lastName }  (who is logged in)
//   insurenow.users             accounts created on the Sign-Up page
//   insurenow.locale            'am' | 'en' | 'ru'
//   insurenow.compareSelection  [{ id, policyTypeId }]  (max 3, one policy type)
//   insurenow.purchases / insurenow.billing  — see Purchases below
(function () {
    const PREFIX = 'insurenow.';
    const memory = {}; // fallback when storage is blocked (private window, file:// quirks)

    function read(key, fallback) {
        let raw = null;
        try {
            raw = window.localStorage.getItem(PREFIX + key);
        } catch (e) {
            raw = memory[key] ?? null;
        }
        if (raw === null || raw === undefined) return fallback;
        try {
            return JSON.parse(raw);
        } catch (e) {
            return fallback;
        }
    }

    function write(key, value) {
        const raw = JSON.stringify(value);
        try {
            window.localStorage.setItem(PREFIX + key, raw);
        } catch (e) {
            memory[key] = raw;
        }
    }

    function remove(key) {
        try {
            window.localStorage.removeItem(PREFIX + key);
        } catch (e) { /* ignore */
        }
        delete memory[key];
    }

    const Store = {read, write, remove};

    // ---------------------------------------------------------------- auth
    // Demo only: there is no server, so accounts and passwords sit in the browser.
    // `role` is only ever set here in code — never read from a form.
    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const page = () => window.location.pathname.split('/').pop() || 'index.html';

    function allUsers() {
        return window.InsureData.seedUsers.concat(read('users', []));
    }

    function toSession(user) {
        return {email: user.email, role: user.role, firstName: user.first_name, lastName: user.last_name};
    }

    const Auth = {
        EMAIL_RE,
        session() {
            return read('session', null);
        },
        isLoggedIn() {
            return !!Auth.session();
        },
        isAdmin() {
            const s = Auth.session();
            return !!s && s.role === 'admin';
        },

        login(email, password) {
            const wanted = String(email || '').trim().toLowerCase();
            const user = allUsers().find((u) => u.email.toLowerCase() === wanted && u.password === password);
            if (!user) return null;
            write('session', toSession(user));
            return user;
        },

        // Returns { user } or { error: <validation.* key>, field }.
        register({firstName, lastName, email, phone, password, accepted}) {
            if (!String(firstName || '').trim()) return {error: 'validation.firstNameRequired', field: 'firstName'};
            if (!String(lastName || '').trim()) return {error: 'validation.lastNameRequired', field: 'lastName'};
            if (!EMAIL_RE.test(String(email || '').trim())) return {error: 'validation.invalidEmail', field: 'email'};
            // Same pattern as the live server (controllers/authController.js registerValidators).
            if (!/^[0-9+\-() ]{7,20}$/.test(String(phone || '').trim())) return {
                error: 'validation.invalidPhone',
                field: 'phone'
            };
            if (String(password || '').length < 8) return {error: 'validation.passwordMinLength', field: 'password'};
            if (!accepted) return {error: 'validation.acceptTermsRequired', field: 'accepted'};
            const lower = String(email).trim().toLowerCase();
            if (allUsers().some((u) => u.email.toLowerCase() === lower)) return {
                error: 'validation.emailExists',
                field: 'email'
            };

            const user = {
                id: 'u-' + Date.now(),
                email: String(email).trim(),
                password,
                role: 'customer',
                first_name: String(firstName).trim(),
                last_name: String(lastName).trim(),
                phone: String(phone).trim(),
            };
            write('users', read('users', []).concat(user));
            write('session', toSession(user));
            return {user};
        },

        logout() {
            remove('session');
            window.location.href = 'index.html';
        },

        homeFor(session) {
            return session && session.role === 'admin' ? 'admin-dashboard.html' : 'dashboard.html';
        },

        // Mirrors middleware/auth.js: requireAuth, requireAdmin, redirectIfAuthenticated.
        requireAuth() {
            if (Auth.isLoggedIn()) return true;
            // The query string too: checkout's ?slug=&duration=&… IS the order, and losing it
            // would land the customer back on an empty payment page after logging in.
            window.location.replace('login.html?next=' + encodeURIComponent(page() + window.location.search));
            return false;
        },
        requireAdmin() {
            if (!Auth.requireAuth()) return false;
            if (Auth.isAdmin()) return true;
            window.location.replace('dashboard.html');
            return false;
        },
        redirectIfAuthenticated() {
            const s = Auth.session();
            if (!s) return false;
            window.location.replace(Auth.homeFor(s));
            return true;
        },
    };

    // ------------------------------------------------------------- compare
    // Same contract as the real app's public/js/compareSelection.js.
    const MAX_COMPARE = 3;

    function emitCompare() {
        window.dispatchEvent(new CustomEvent('insurenow:compare'));
    }

    const Compare = {
        MAX: MAX_COMPARE,
        list() {
            const raw = read('compareSelection', []);
            return Array.isArray(raw) ? raw.filter((e) => e && Number.isInteger(e.id)) : [];
        },
        count() {
            return Compare.list().length;
        },
        has(id) {
            return Compare.list().some((e) => e.id === Number(id));
        },
        // -> { ok: true } | { ok: false, reason: 'full' | 'different-type' }
        add(id, policyTypeId) {
            id = Number(id);
            policyTypeId = Number(policyTypeId);
            const list = Compare.list();
            if (list.some((e) => e.id === id)) return {ok: true};
            if (list.length >= MAX_COMPARE) return {ok: false, reason: 'full'};
            if (list.length && list[0].policyTypeId !== policyTypeId) return {ok: false, reason: 'different-type'};
            write('compareSelection', list.concat({id, policyTypeId}));
            emitCompare();
            return {ok: true};
        },
        remove(id) {
            write('compareSelection', Compare.list().filter((e) => e.id !== Number(id)));
            emitCompare();
        },
        clear() {
            remove('compareSelection');
            emitCompare();
        },
    };

    window.addEventListener('storage', (e) => {
        if (e.key === PREFIX + 'compareSelection') emitCompare();
    });

    // ----------------------------------------------------------- purchases
    // What the live POST /purchase transaction writes, kept in the browser instead:
    //   insurenow.purchases  [{ id, reference, userEmail, policyId, startDate, endDate,
    //                           statusName, calculatedPrice, ratingInputs, billingDetails,
    //                           paymentFrequency, discountPercent, discountAmount,
    //                           nextPaymentDate, payment: { method, provider, first4,
    //                           last4, amount, date } }]
    //   insurenow.billing    { <email>: { country, city, address, idDocumentNumber } }
    // Dates are 'YYYY-MM-DD' calendar strings, as in the DATE columns. Only the card's first
    // and last four digits are kept — never the full number, the expiry or the CVV.
    const SEEDED_PURCHASES = 11; // docs/db/seed_data.sql's purchased_policy rows

    // INS-<year>-<id padded to 5> — utils/references.js#formatPolicyReference.
    const policyReference = (year, id) => `INS-${year}-${String(id).padStart(5, '0')}`;

    const Purchases = {
        // The new record, with its id and reference. Ids continue after the seeded rows.
        add(record) {
            const list = read('purchases', []);
            const id = list.reduce((max, p) => Math.max(max, p.id), SEEDED_PURCHASES) + 1;
            const saved = Object.assign({id, reference: policyReference(Number(record.startDate.slice(0, 4)), id)}, record);
            write('purchases', list.concat(saved));
            return saved;
        },
        // Owner-scoped, like the live query's `WHERE pp.id = ? AND pp.user_id = ?`: someone
        // else's purchase id simply finds nothing.
        getForUser(id, email) {
            const wanted = String(email || '').toLowerCase();
            return read('purchases', []).find((p) => p.id === Number(id) && p.userEmail.toLowerCase() === wanted) || null;
        },
        // The billing details last used, so the next checkout is pre-filled — the live app
        // saves them onto the `user` row inside the purchase transaction.
        billingFor(email) {
            return read('billing', {})[String(email || '').toLowerCase()] || null;
        },
        saveBilling(email, billing) {
            const all = read('billing', {});
            all[String(email || '').toLowerCase()] = billing;
            write('billing', all);
        },
    };

    window.Store = Store;
    window.Auth = Auth;
    window.Compare = Compare;
    window.Purchases = Purchases;

    // No-flash first paint. The markup ships English placeholders and an empty header slot;
    // layout.js, i18n.js and the page scripts fill them in at the end of <body>. Keeping the
    // body hidden until main.js reveals it means a language switch (a reload) goes straight
    // from the old page to the finished translated one — like the real app, whose server
    // sends every page already rendered. Set here, in JS, so the page still shows with JS off;
    // the timeout reveals it anyway if a script throws before main.js gets the chance.
    const root = document.documentElement;
    root.classList.add('i18n-pending');
    setTimeout(() => root.classList.remove('i18n-pending'), 1500);
})();
