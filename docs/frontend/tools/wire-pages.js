// One-off migration: rewires the copied wireframe pages onto the shared layout.
//  - topbar/drawer  -> <div id="site-header"></div>   (js/layout.js fills it)
//  - footer         -> <div id="site-footer"></div>
//  - scripts        -> the shared script set + the page's own script
//  - js/guard.js with data-guard="auth|admin|guest" where the page needs a login
// Safe to re-run: pages already wired are left alone.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const AUTH = ['dashboard', 'profile', 'my-policies', 'purchased-policy', 'payment', 'instalment-payment',
	'confirmation', 'payments', 'notifications', 'claims-list', 'claim-select-policy', 'submit-claim',
	'claim-detail', 'claim-edit'];
const GUEST = ['login', 'register'];

const HEAD_SCRIPTS = `<script src="js/data.js"></script>
<script src="js/store.js"></script>`;
const guardTag = (rule) => `<script src="js/guard.js"${rule ? ` data-guard="${rule}"` : ''}></script>`;
const SHARED_SCRIPTS = `<script src="locales/am.js"></script>
<script src="locales/en.js"></script>
<script src="locales/ru.js"></script>
<script src="js/pricing.js"></script>
<script src="js/i18n.js"></script>
<script src="js/layout.js"></script>
<script src="js/main.js"></script>`;

for (const file of fs.readdirSync(root).filter((f) => f.endsWith('.html'))) {
	const name = file.replace(/\.html$/, '');
	let html = fs.readFileSync(path.join(root, file), 'utf8');
	if (html.includes('id="site-header"')) continue;

	const guard = name.startsWith('admin-') ? 'admin' : AUTH.includes(name) ? 'auth' : GUEST.includes(name) ? 'guest' : '';

	html = html.replace(/<nav class="topbar">[\s\S]*?<\/nav>/, '<div id="site-header"></div>');
	html = html.replace(/<footer class="site-footer">[\s\S]*?<\/footer>/, '<div id="site-footer"></div>');

	const pageScript = (html.match(/<script src="(js\/pages\/[^"]+)"[^>]*><\/script>/) || [])[1];
	html = html.replace(/<script src="[^"]*"[^>]*><\/script>\s*/g, '');
	const tail = `${SHARED_SCRIPTS}\n${pageScript ? `<script src="${pageScript}"></script>\n` : ''}`;
	html = html.replace('</body>', `${tail}</body>`);
	html = html.replace('</head>', `${HEAD_SCRIPTS}\n</head>`);
	if (guard) html = html.replace('<body>', `<body data-guard="${guard}">`);
	html = html.replace(/<html lang="en">/, '<html lang="hy">');
	fs.writeFileSync(path.join(root, file), html);
	console.log(`${file}${guard ? '  [' + guard + ']' : ''}`);
}
