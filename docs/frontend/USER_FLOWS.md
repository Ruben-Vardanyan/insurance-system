# Main user flows — frontend

The six flows the frontend (`docs/frontend/`) demonstrates, page by page. Open
`index.html` by double-clicking it; no server is needed. Each flow says what is **live**
(works and, where stated, is saved in `localStorage`) and what is **sample** (the live app's
page with its seed data — its buttons lead to the right next page, but nothing is saved,
because that needs the backend's tables and transactions).

| Account | Email | Password |
|---|---|---|
| Customer — Ruben Vardanyan | `user@user.com` | `root` |
| Admin — Tigran Adminyan | `admin@admin.com` | `root123456` |

To start a demo from a clean state, clear the site's local storage (`localStorage.clear()`
in the browser console).

| # | Flow | Who | Frontend state |
|---|---|---|---|
| 1 | [Buying and paying for a policy](#1-buying-and-paying-for-a-policy) | Customer | Buying: **live, saved**. Paying an instalment: sample |
| 2 | [Comparing policies](#2-comparing-policies) | Anyone | **Live, saved** |
| 3 | [Leaving a review on a company page](#3-leaving-a-review-on-a-company-page) | Customer who bought from the company | **Live** on the page, not saved |
| 4 | [Submitting a claim and uploading documents](#4-submitting-a-claim-and-uploading-documents) | Customer | Sample; the file picker is **live** |
| 5 | [Following the status of claims](#5-following-the-status-of-claims) | Customer, admin | Sample; search and filters are **live** |
| 6 | [Notifications](#6-notifications) | Customer | Sample; Mark as read is **live, saved** |

---

## 1. Buying and paying for a policy

**Goal:** choose a policy, see its exact price, pay the first instalment, and later pay the
next ones.

```mermaid
flowchart TD
	A[Browse policies<br/>policy-browse.html] --> B[Policy page + calculator<br/>policy.html]
	B -- Buy Policy --> C{Logged in?}
	C -- no --> L[login.html] --> D
	C -- yes --> D[Checkout<br/>payment.html]
	D -- Pay --> E[Receipt<br/>confirmation.html]
	E --> F[My Policies<br/>my-policies.html]
	F --> G[Policy details<br/>purchased-policy.html]
	G -- Pay now --> H[Instalment payment<br/>instalment-payment.html]
	H -- Pay --> G
```

| Step | Page | What happens |
|---|---|---|
| 1 | `policy-browse.html` | Filter by type, price, coverage, company rating, duration; open a policy. |
| 2 | `policy.html?slug=…` | The calculator: risk inputs for the policy type (vehicle age, age, smoker, …), the term, and the payment plan (monthly, annual, or once). The price updates on every change, with the same formula as the live app (`js/pricing.js`). **Buy Policy**. |
| 3 | `login.html` | Only for a guest: after logging in, the checkout opens with the same order. |
| 4 | `payment.html` | Order summary (re-priced from the calculator choices, never taken from the page), card and billing form. Billing is pre-filled from the profile. Every field is validated (card number with the Luhn check, card brand detected, expiry in the future, CVV); then a short simulated authorisation. **Live:** the purchase, its first payment and the billing details are saved. |
| 5 | `confirmation.html?id=…` | The receipt: reference `INS-YYYY-NNNNN`, dates, what was charged now, the next payment date. Back cannot buy the policy twice. |
| 6 | `my-policies.html` → `purchased-policy.html` | **Sample:** the policy's payment history and instalment plan. **Pay now** appears when the next instalment is due within 14 days. **Cancel Policy** asks first ("Cancel this policy? You'll keep coverage until …") → **Yes, cancel** shows the cancelled state: "Cancelled — coverage ends …", the end date moved to the paid-through date, nothing more to pay (not saved). |
| 7 | `instalment-payment.html` | **Sample:** the instalment amount and due date, the same card form. **Pay** returns to the policy page. |

**Demo:** log in as Ruben → Policies → *Auto Standard* → change the vehicle age and the term →
Buy Policy → test card `4242 4242 4242 4242`, any future expiry, any CVV → Pay → the
receipt.

---

## 2. Comparing policies

**Goal:** put up to three policies of the same type side by side and pick one.

```mermaid
flowchart LR
	A[Policy cards<br/>home, browse, company page] -- Compare + --> S[(Selection<br/>max 3, one type)]
	P[Policy page] -- Add to Compare --> S
	S --> B[Compare n/3 badge]
	B --> C[Compare table<br/>compare.html]
	C -- × --> S
	C -- Buy Policy --> D[Policy page<br/>calculator]
```

| Step | Page | What happens |
|---|---|---|
| 1 | home, `policy-browse.html`, `company.html`, `policy.html` | **Compare +** adds a policy, a second click removes it. The selection holds at most 3 policies, all of one type; a 4th, or another type, is refused with a short message. **Live, saved** — the selection survives a reload and is shared by every open tab. |
| 2 | every page | The **Compare n/3** badge in the top bar shows the count and opens the comparison. |
| 3 | `compare.html` | One column per policy: price, coverage, duration, and each feature (covered / excluded / not stated). The best value in each row is highlighted (all of them on a tie; none when every value is the same). **×** removes a policy from the comparison. |
| 4 | `compare.html` → `policy.html` | **Buy Policy** under a column opens that policy's calculator — flow 1 continues from there. |

**Demo:** Policies → filter *Auto* → **Compare +** on two policies → filter *Health* →
**Compare +** is refused (another type) → back to *Auto*, add a third → the badge shows 3/3 →
Compare → remove one with **×** → Buy Policy.

---

## 3. Leaving a review on a company page

**Goal:** a customer who bought from a company rates it 1–5 stars with an optional comment;
the company's rating is the average of those reviews.

```mermaid
flowchart TD
	A[Company page<br/>company.html] --> B{Who is viewing?}
	B -- guest --> G[Log in to rate it]
	B -- admin --> M[Moderate reviews<br/>admin-company-edit.html]
	B -- customer, never bought here --> N[Not eligible message]
	B -- customer who bought here --> R{Already reviewed?}
	R -- no --> F[Star picker + comment<br/>Submit Review]
	R -- yes --> V[Your review<br/>Edit / Delete]
	F --> U[Rating, bars and every<br/>Company · ★ line update]
	V --> U
```

| Step | Page | What happens |
|---|---|---|
| 1 | `company-list.html` → `company.html?slug=…` | The rating badge and "Reviews: N" in the header, then **Customer Reviews**: the average, its stars, one bar per star level (5 → 1), and the written reviews (newest first, with the author's picture or initial). Reviews without a comment count in the average but aren't listed. |
| 2 | same page | The review card depends on who is looking: a guest is asked to log in; the admin gets a link to the moderation table; a customer who never bought from this company is told they can rate it after buying; a customer who did gets the form. |
| 3 | same page | **Submit Review** (1–5 stars required, comment optional, up to 1000 characters). The review then shows read-only with **Edit Review** / **Delete Review**. |
| 4 | same page | After each save or delete, the rating badge, the summary bars and every "Company · ★" line on the page update at once, without a reload. **Not saved:** a reload shows the original reviews. |
| 5 | `admin-company-edit.html#reviews` | Admin side, **sample:** the read-only rating and the moderation table (Hide / Unhide). |

Who may review: Ruben owns policies from **Ararat Insurance** and **Cascade Life** (and has
reviewed both); any customer becomes eligible for a company after buying one of its
policies in flow 1.

**Demo:** as Ruben → Companies → *Ararat Insurance* → Edit Review → 3 stars → Update Review
(the rating drops from 4.7 to 4.0) → Delete Review (4.5, and the empty form) → *Shield
Armenia* shows the "not eligible" message.

---

## 4. Submitting a claim and uploading documents

**Goal:** report an incident against an active policy, with evidence, and send it for
review — or keep it as a draft.

```mermaid
flowchart TD
	A[New Claim] --> B[Choose a policy<br/>claim-select-policy.html]
	B --> C[Claim form + files<br/>submit-claim.html]
	C -- Save as Draft --> D[Claim details<br/>claim-detail.html]
	C -- Submit Claim --> D
	D -- Edit --> E[claim-edit.html] --> D
	D -- Delete --> X[Delete this claim?] -- Yes --> L[My Claims<br/>claims-list.html]
```

| Step | Page | What happens |
|---|---|---|
| 1 | top bar → **New Claim** → `claim-select-policy.html` | **Sample:** the customer's active policies; each card is the link to the form. |
| 2 | `submit-claim.html` | **Sample** form: incident date, location, estimated amount, description. |
| 3 | same page | **Documents — live:** click the box or drag files onto it. Each pick adds to the list (the same file twice is kept once); each row shows a thumbnail for an image, otherwise an icon, the name, type and size, and **Remove**. Accepted: images, PDF, Word, Excel, text, audio, video; another type is refused with a message; at most 10 files. Nothing is uploaded. |
| 4 | same page | **Save as Draft** (allowed incomplete) or **Submit Claim** → the claim's page. |
| 5 | `claim-detail.html` | While a claim is a draft or submitted, its owner sees **Edit** (→ `claim-edit.html`, the same form with the already-uploaded files) and **Delete** — which asks first: "Delete this claim? This can't be undone." → **Yes, delete** returns to My Claims. |

**Demo:** as Ruben → New Claim → *Auto Standard* → drop two photos and a PDF, try an `.exe`
(refused), remove one file → Submit Claim → Delete → Cancel → Delete → Yes, delete.

---

## 5. Following the status of claims

**Goal:** the customer sees where each claim stands; the admin moves it along and explains
the decision.

```mermaid
flowchart LR
	D[draft] -- customer submits --> S[submitted]
	S -- admin --> RV[reviewing]
	RV -- admin --> AP[approved]
	RV -- admin --> RJ[rejected]
	S -. owner may edit or delete .-> S
	D -. owner may edit or delete .-> D
```

| Step | Page | What happens |
|---|---|---|
| 1 | avatar menu → **My Claims** → `claims-list.html` | Every claim with its status, policy, dates and amount. **Live:** the status chips (Draft / Submitted / Reviewing / Approved / Rejected) and the search (claim number or policy) filter the list and the count; "No claims match your search" with **Clear filters** when nothing does. |
| 2 | `claim-detail.html` | The claim's status, incident date and submitted date at the top, the description, the documents, the related policy, and the **Administrator's Notes** once a decision is made. Edit / Delete only while it's a draft or submitted — once an admin is reviewing it, they're gone. |
| 3 | `admin-claims.html` (admin) | **Sample** queue of every submitted claim (drafts never reach it). **Live:** search and status chips; the **Deleted** chip lists withdrawn claims, with an "Is Deleted" column. |
| 4 | `claim-detail.html` as admin | **Sample:** the **Admin Review** card — who submitted it (name, contact, address, ID), a status select and a note visible to the customer → **Update Claim**. In the live app the customer is then notified (flow 6). |

**Demo:** as Ruben → My Claims → chip *Approved* → search `00025` (one claim left) → clear
filters → open a claim → its status, dates and the administrator's notes. Then as admin →
Administration → Claims → chip *Deleted* (the withdrawn claim, which can't be opened) →
*All* → open a claim → the Admin Review card.

---

## 6. Notifications

**Goal:** the customer learns about what happened to their policies and claims without
looking for it.

```mermaid
flowchart LR
	E[Purchase, instalment payment,<br/>claim submitted, status changed] --> N[(Notifications)]
	N --> B[Bell badge in the top bar<br/>unread count]
	N --> P[notifications.html]
	N --> DB[dashboard.html preview]
	P -- Mark as read --> R[Row fades, bell counts down]
	DB -- Mark as read --> R
	PR[profile.html<br/>Notification Preferences] -.-> N
```

| Step | Page | What happens |
|---|---|---|
| 1 | every page | The bell in the top bar (and in the mobile drawer) shows the unread count; it disappears at 0. |
| 2 | `notifications.html` | **Sample** notifications, each a sentence in the current language ("Your "Auto Standard" claim has been approved…") with its date; unread ones are highlighted. |
| 3 | same page, or the dashboard's preview | **Mark as read — live, saved:** the row fades, its button goes, and the bell counts down (3 → 2 → … → hidden) without a reload. The read state is kept after a reload and on both pages. |
| 4 | `profile.html` | **Notification Preferences — live, saved:** the on/off switches for policy renewal reminders, claim status updates, payment confirmations, recommendations and offers (in the live app these decide which notifications are created). |

**Demo:** as Ruben → the bell shows 3 → Notifications → Mark as read on one (the bell shows
2) → Dashboard: the same notification is read there too → reload: still read.
