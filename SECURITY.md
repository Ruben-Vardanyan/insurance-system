# Security Policy

InsureNow is a university course project. It is not a production service, and it does
not handle real customers, real payments or real personal data.

## Supported versions

Only the latest code on the `main` branch is maintained.

## Reporting a vulnerability

Please **do not open a public issue** for a security problem.

Report it privately instead: go to this repository's **Security** tab and click
**Report a vulnerability**. Include:

- what the problem is and where it is (page, route or file)
- steps to reproduce it
- what an attacker could do with it

I'll reply as soon as I can, usually within a week. This is a student project, so there
is no bug bounty.

## Not a vulnerability

- The demo accounts and the shared demo password in the README are public on purpose.
  They exist only in the sample database that `npm run db:seed` creates.
- Gaps already listed in [docs/PRODUCTION-GAPS.md](docs/PRODUCTION-GAPS.md), such as
  real payments, TLS and password reset, are known and out of scope for this project.

## How the app is secured

For how authentication, CSRF protection, sessions, rate limiting, SQL injection and XSS
prevention, and file uploads are handled, see [docs/SECURITY.md](docs/SECURITY.md).
