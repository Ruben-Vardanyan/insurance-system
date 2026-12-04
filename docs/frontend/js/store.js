// store.js — everything the site remembers lives in localStorage, under "insurenow.*":
//   insurenow.session           { id, email, role, firstName, lastName, avatar }  (who is logged in)
//   insurenow.users             accounts created on the Sign-Up page
//   insurenow.profiles          { <user id>: {...} } — the user's own edits on the Profile page
//                               (name, contact, billing, password, notification preferences,
//                               picture), saved over the seed / sign-up account
//   insurenow.locale            'am' | 'en' | 'ru'
//   insurenow.compareSelection  [{ id, policyTypeId }]  (max 3, one policy type)
//   insurenow.purchases / insurenow.billing  — see Purchases below
//   insurenow.readNotifications  ids of the sample notifications marked as read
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

	// Every account with the user's own profile edits applied — what the live app's `user`
	// row would hold after POST /profile, /profile/password, /profile/notifications and
	// /profile/avatar.
	function allUsers() {
		const profiles = read('profiles', {});
		return window.InsureData.seedUsers.concat(read('users', []))
			.map((u) => Object.assign({}, u, profiles[u.id] || {}));
	}

	function toSession(user) {
		return {
			id: user.id,
			email: user.email,
			role: user.role,
			firstName: user.first_name,
			lastName: user.last_name,
			avatar: user.avatar || null,
		};
	}

	const Auth = {
		EMAIL_RE,
		session() {
			return read('session', null);
		},
		// Any account by id, profile edits included (a review's author, for instance).
		findUser(id) {
			return allUsers().find((u) => u.id === id) || null;
		},
		// The logged-in account, profile edits included. A session saved before sessions
		// carried an id is matched by email instead.
		currentUser() {
			const s = Auth.session();
			if (!s) return null;
			return allUsers().find((u) => (s.id !== undefined ? u.id === s.id : u.email === s.email)) || null;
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
			// allUsers() already carries profile edits, so a changed email counts as taken.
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

	// ------------------------------------------------------------- profile
	// The user's own data — the only account data this demo saves (the live app's
	// controllers/profileController.js and avatarController.js). Each save writes one
	// override object for the logged-in user and refreshes the session copy, so the nav shows
	// the new name / picture at once, as the live app's session update does.
	// Errors come back as { errors: { field: 'validation.key' } }, the live validators' keys.
	const PHONE_RE = /^[0-9+\-() ]{7,20}$/;
	const PREFERENCE_DEFS = [ // utils/notificationPreferences.js
		{key: 'policyRenewal', defaultOn: true},
		{key: 'claimStatus', defaultOn: true},
		{key: 'paymentConfirmation', defaultOn: true},
		{key: 'newPolicyRecommendations', defaultOn: false},
		{key: 'promotionalOffers', defaultOn: false},
	];

	function saveProfile(fields) {
		const user = Auth.currentUser();
		if (!user) return null;
		const profiles = read('profiles', {});
		profiles[user.id] = Object.assign({}, profiles[user.id] || {}, fields);
		write('profiles', profiles);
		const updated = Auth.currentUser();
		write('session', toSession(updated));
		return updated;
	}

	const Profile = {
		PREFERENCE_DEFS,
		// POST /profile — basic information (profileController.updateProfile).
		update(input) {
			const v = (k) => String(input[k] || '').trim();
			const errors = {};
			if (!v('firstName')) errors.firstName = 'validation.firstNameRequired';
			if (!v('lastName')) errors.lastName = 'validation.lastNameRequired';
			if (!EMAIL_RE.test(v('email'))) errors.email = 'validation.invalidEmail';
			if (!PHONE_RE.test(v('phone'))) errors.phone = 'validation.invalidPhone';
			if (v('idDocumentNumber') && (v('idDocumentNumber').length < 4 || v('idDocumentNumber').length > 50)) {
				errors.idDocumentNumber = 'validation.idDocumentRequired';
			}
			const me = Auth.currentUser();
			const lower = v('email').toLowerCase();
			if (!errors.email && allUsers().some((u) => u.id !== me.id && u.email.toLowerCase() === lower)) {
				errors.email = 'validation.emailExists';
			}
			if (Object.keys(errors).length) return {errors};
			return {
				user: saveProfile({
					first_name: v('firstName'),
					last_name: v('lastName'),
					email: v('email'),
					phone: v('phone'),
					country: v('country'),
					city: v('city'),
					address: v('address'),
					id_document_number: v('idDocumentNumber'),
				}),
			};
		},
		// POST /profile/password — the current password must match first.
		changePassword({currentPassword, newPassword, confirmPassword}) {
			const errors = {};
			if (!currentPassword) errors.currentPassword = 'validation.currentPasswordRequired';
			if (String(newPassword || '').length < 8) errors.newPassword = 'validation.passwordMinLength';
			if (confirmPassword !== newPassword) errors.confirmPassword = 'validation.passwordMismatch';
			if (Object.keys(errors).length) return {errors};
			// Only once the form itself is valid, as the live controller compares the hash last.
			if (currentPassword !== Auth.currentUser().password) {
				return {errors: {currentPassword: 'validation.currentPasswordIncorrect'}};
			}
			saveProfile({password: newPassword});
			return {ok: true};
		},
		// Every preference resolved to on/off, unset ones at their default.
		preferences() {
			const stored = (Auth.currentUser() || {}).prefs || {};
			return PREFERENCE_DEFS.map((d) => ({key: d.key, on: stored[d.key] === undefined ? d.defaultOn : !!stored[d.key]}));
		},
		// POST /profile/notifications
		savePreferences(values) {
			const prefs = {};
			PREFERENCE_DEFS.forEach((d) => { prefs[d.key] = !!values[d.key]; });
			saveProfile({prefs});
		},
		// POST /profile/avatar and /profile/avatar/delete. dataUrl is the already re-encoded
		// 256×256 picture (js/pages/profile.js), or null to remove it.
		setAvatar(dataUrl) {
			saveProfile({avatar: dataUrl || null});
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
			const session = Auth.session();
			if (session && record.userId === undefined) record = Object.assign({userId: session.id}, record);
			const list = read('purchases', []);
			const id = list.reduce((max, p) => Math.max(max, p.id), SEEDED_PURCHASES) + 1;
			const saved = Object.assign({id, reference: policyReference(Number(record.startDate.slice(0, 4)), id)}, record);
			write('purchases', list.concat(saved));
			return saved;
		},
		// Owner-scoped, like the live query's `WHERE pp.id = ? AND pp.user_id = ?`: someone
		// else's purchase id simply finds nothing.
		getForUser(id, email) {
			const session = Auth.session();
			const wanted = String(email || '').toLowerCase();
			const mine = (p) => (p.userId !== undefined && session ? p.userId === session.id
				: String(p.userEmail || '').toLowerCase() === wanted);
			return read('purchases', []).find((p) => p.id === Number(id) && mine(p)) || null;
		},
		// Every purchase the logged-in user made here (for "who may review which company").
		mine() {
			const session = Auth.session();
			if (!session) return [];
			return read('purchases', []).filter((p) => (p.userId !== undefined ? p.userId === session.id
				: String(p.userEmail || '').toLowerCase() === String(session.email).toLowerCase()));
		},
		// The billing details on the account, so checkout is pre-filled — the live app keeps
		// them on the `user` row (written by checkout and by the Profile page alike).
		billingFor(email) {
			const user = Auth.currentUser();
			const legacy = read('billing', {})[String(email || '').toLowerCase()];
			if (user && (user.country || user.city || user.address || user.id_document_number)) {
				return {
					country: user.country || '',
					city: user.city || '',
					address: user.address || '',
					idDocumentNumber: user.id_document_number || '',
				};
			}
			return legacy || null;
		},
		saveBilling(email, billing) {
			saveProfile({
				country: billing.country,
				city: billing.city,
				address: billing.address,
				id_document_number: billing.idDocumentNumber,
			});
		},
	};

	window.Store = Store;
	window.Auth = Auth;
	window.Profile = Profile;
	window.Compare = Compare;
	// ------------------------------------------------------- notifications
	// notifications.html and the dashboard show the same sample notifications; rows 1-3 start
	// unread (row 4 is already read in the sample). "Mark as read" only remembers the id here —
	// the live POST /notifications/:id/read sets is_read on the row. Clearing the site's
	// storage brings them back unread.
	const SAMPLE_UNREAD = ['1', '2', '3'];
	const Notifications = {
		readIds() {
			const ids = read('readNotifications', []);
			return Array.isArray(ids) ? ids.map(String) : [];
		},
		isRead(id) {
			return Notifications.readIds().includes(String(id));
		},
		markRead(id) {
			if (!Notifications.isRead(id)) write('readNotifications', Notifications.readIds().concat(String(id)));
		},
		// What the nav bell shows: the sample's unread rows not yet marked read.
		unreadCount() {
			return SAMPLE_UNREAD.filter((id) => !Notifications.isRead(id)).length;
		},
	};

	window.Purchases = Purchases;
	window.Notifications = Notifications;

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
