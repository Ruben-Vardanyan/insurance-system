// store.js — everything the site remembers lives in localStorage, under "insurenow.*":
//   insurenow.session           { email, role, firstName, lastName }  (who is logged in)
//   insurenow.users             accounts created on the Sign-Up page
//   insurenow.locale            'am' | 'en' | 'ru'
//   insurenow.compareSelection  [{ id, policyTypeId }]  (max 3, one policy type)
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
            if (!/^\+?[0-9 ()-]{7,20}$/.test(String(phone || '').trim())) return {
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
            window.location.replace('login.html?next=' + encodeURIComponent(page()));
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

    window.Store = Store;
    window.Auth = Auth;
    window.Compare = Compare;
})();
