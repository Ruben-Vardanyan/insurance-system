<div align="center">

# InsureNow

**Find your insurance simply and fast.**

Compare policies from different companies, calculate your premium, buy a policy
and file claims — all in one place.

![Node.js](https://img.shields.io/badge/Node.js-20+-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL%20%2F%20MariaDB-4479A1?logo=mysql&logoColor=white)
![EJS](https://img.shields.io/badge/EJS-templates-B4CA65)
![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)

[Features](#features) · [Screenshots](#screenshots) · [Quick start](#quick-start) · [Documentation](docs/README.md)

<img src="docs/screenshots/home.png" alt="InsureNow home page" width="900">

</div>

## About

InsureNow is a full-stack web app for buying and managing insurance online. It was built as
a university course project, graded on two things: **reliable database transactions** and
**a simple, clean UI**.

## Features

| | For customers | | For admins |
|---|---|---|---|
| 🔍 | Browse and filter policies by type, price and coverage | 📊 | Platform dashboard |
| ⚖️ | Compare up to 3 policies side by side | 🏢 | Edit insurance companies and moderate reviews |
| 🧮 | Live premium calculator that shows every step | 👥 | Manage user accounts |
| 💳 | Buy a policy, pay monthly or annually | ✅ | Review claims and approve or reject them |
| 📄 | Submit claims with documents and track their status | | |
| ⭐ | Rate companies and get notifications | | |

## Screenshots

| Browse policies | Compare policies |
|:---:|:---:|
| ![Browse policies](docs/screenshots/policy-browse.png) | ![Compare policies](docs/screenshots/compare.png) |
| **Premium calculator** | **Customer dashboard** |
| ![Premium calculator](docs/screenshots/premium-calculator.png) | ![Customer dashboard](docs/screenshots/dashboard.png) |
| **Submit a claim** | **Admin: claims** |
| ![Submit a claim](docs/screenshots/submit-claim.png) | ![Admin claims list](docs/screenshots/admin-claims.png) |

## Quick start

You need **Node.js 20.9+** and **MySQL or MariaDB**.

```bash
git clone https://github.com/Ruben-Vardanyan/insurance-system.git
cd insurance-system
npm install
cp .env.example .env        # then fill in your database settings
npm run db:setup && npm run db:seed
npm run dev
```

Open **http://localhost:3000** and log in with a demo account (password `InsureNow2026!`):

| Role | Email |
|---|---|
| Customer | `aram.petrosyan@mail.am` |
| Admin | `admin@insurenow.am` |

All npm scripts, migrations and how to open the app on your phone: [docs/SETUP.md](docs/SETUP.md).

## Under the hood

- **Tech:** Node.js, Express 5, EJS, MySQL with raw SQL (`mysql2`), plain JavaScript.
  No frontend framework and no ORM, so every query is easy to read.
- **Transactions:** buying a policy, filing a claim, paying an instalment and every other
  multi-table write runs in one database transaction, so a failure never leaves half-saved
  data. → [docs/TRANSACTIONS.md](docs/TRANSACTIONS.md)
- **One pricing engine:** [`shared/pricing.js`](shared/pricing.js) powers the live calculator
  in the browser, and the server recalculates every price with it before saving.
- **Security:** hashed passwords, CSRF protection, parameterized SQL, rate limiting, and
  uploads kept out of the public folder. → [docs/SECURITY.md](docs/SECURITY.md)

Full documentation: [docs/README.md](docs/README.md)

## License

[MIT](LICENSE) © 2026 Ruben Vardanyan
