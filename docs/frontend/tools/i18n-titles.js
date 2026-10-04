// One-off: adds data-i18n to each page's <title> ("InsureNow — X").
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const MAP = {
	index: 'nav.home', about: 'footer.about', contact: 'footer.contact', 'terms-of-service': 'legal.terms.title',
	'privacy-policy': 'legal.privacy.title', login: 'auth.loginTitle', register: 'auth.registerTitle',
	'policy-browse': 'browse.title', 'company-list': 'companies.title', compare: 'compare.title',
	dashboard: 'dashboard.title', profile: 'profile.title', 'my-policies': 'myPolicies.title',
	'purchased-policy': 'myPolicies.detailTitle', payment: 'checkout.title', 'instalment-payment': 'myPolicies.payTitle',
	confirmation: 'checkout.confirmationTitle', payments: 'payments.title', notifications: 'notifications.title',
	'claims-list': 'claims.title', 'claim-select-policy': 'claims.new.formTitle', 'submit-claim': 'claims.new.formTitle',
	'claim-detail': 'claims.detail.title', 'claim-edit': 'claims.new.editTitle',
	'admin-dashboard': 'admin.dashboard.title', 'admin-users': 'admin.users.title', 'admin-companies': 'admin.companies.title',
	'admin-company-edit': 'admin.companies.editTitle', 'admin-claims': 'admin.claims.title',
};
for (const f of fs.readdirSync(root).filter((x) => x.endsWith('.html'))) {
	const key = MAP[f.replace('.html', '')];
	if (!key) { console.log('no title key for', f); continue; }
	const p = path.join(root, f);
	const html = fs.readFileSync(p, 'utf8');
	const out = html.replace(/<title>([^<]*)<\/title>/, `<title data-i18n="${key}">$1</title>`);
	fs.writeFileSync(p, out);
}
