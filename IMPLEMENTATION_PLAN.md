# IRON HEART — Technical Implementation Plan

## Scope and status

IRON HEART has a public landing page and an authenticated Member Portal. The member release covers email OTP signup and password sign-in, prepaid memberships, Razorpay Test Mode checkout, workout bookings, and private transaction history. The home page announcement cards are labeled preview content.

| Area | Current status |
| --- | --- |
| Sign-in and sessions | Implemented. Resend signup OTP, scrypt password storage, session restoration, CSRF protection, and logout. |
| Memberships and payments | Implemented in Test Mode. Server pricing, order ownership, signature and capture verification, purchase lock while active, and transaction history. |
| Workout booking | Implemented. MongoDB availability, active membership eligibility, 10-person capacity, and cancellation cutoff. |
| Staging | Verify Razorpay webhook delivery, delayed capture, and refunds on a public HTTPS environment before expanding payment scope. |

## Local development

Use Node.js 22 or newer. Run from the project root.

```powershell
npm --prefix apps/api ci
npm --prefix apps/web ci
```

Start the API and web app in separate terminals.

```powershell
npm --prefix apps/api run dev
npm --prefix apps/web run dev
```

Open [the website](http://localhost:5173) and [the API health check](http://localhost:5173/api/health). Vite proxies same-origin `/api` requests to the Express listener at `http://127.0.0.1:3001`.

Use one ignored local environment file per app. Keep live values and secrets out of source control and logs.

| File | Settings |
| --- | --- |
| `apps/api/.env` | `MONGODB_URI`, `OTP_PEPPER`, `EMAIL_PROVIDER_API_KEY`, `EMAIL_FROM_ADDRESS`, `CLIENT_ORIGIN=http://localhost:5173`, `PORT=3001`, `NODE_ENV=development`. |
| `apps/api/.env` payment settings | `RAZORPAY_KEY_ID` (prefix `rzp_test_`), `RAZORPAY_KEY_SECRET`, and optional `RAZORPAY_WEBHOOK_SECRET` for local callback-based checks. Webhook verification requires the signing secret. |
| `apps/web/.env` | Optional `API_PROXY_TARGET` overrides the local API address. |

The API explicitly selects the `iron_heart` Atlas database. For sending OTPs to multiple email recipients, configure an authorized Resend sending domain.

## Screens

| Route | Purpose |
| --- | --- |
| `/` | Checks the session before rendering. Valid sessions go to Member Home. Visitors without a valid session see the public landing page. Successful sign-out returns here. |
| `/login`, `/signup`, `/verify-otp` | Password sign-in, email verification, and credential setup. |
| `/portal` | Member home with current plan, upcoming bookings, and preview announcements. |
| `/portal/plans` | All four plans, current membership details, and eligible checkout. |
| `/portal/book` | Date selection, real capacity, upcoming reservations, and cancellation. |
| `/portal/account` | Name, email, optional phone, and paginated personal transaction history. |

## API and data

| API | Behavior |
| --- | --- |
| `GET /api/health` | Checks Atlas connectivity. |
| `POST /api/auth/signup/start`, `GET /api/auth/otp`, `POST /api/auth/otp/resend`, `POST /api/auth/otp/verify` | Sends and verifies the signup OTP. |
| `POST /api/auth/signup/complete`, `POST /api/auth/login` | Finalizes account setup after email proof or signs in with a valid password and identifier. |
| `GET /api/auth/me`, `GET /api/portal/me`, `POST /api/auth/logout` | Restores verified identity and revokes sessions on logout. |
| `POST /api/payments/create-order`, `/verify`, `/cancel` | Creates server-priced Test Mode orders for eligible members, verifies capture, and records cancellation. The latter two paths share the `/api/payments` prefix. |
| `GET /api/payments/orders/:orderId`, `/api/payments/membership`, `/api/payments/history?page=1` | Reconciles an individual order, returns current membership, and lists 10 personal orders per page. |
| `GET /api/bookings/slots?date=YYYY-MM-DD`, `GET /api/bookings` | Returns future IST slots and the signed-in member's upcoming bookings. |
| `POST /api/bookings`, `POST /api/bookings/cancel` | Reserves a covered future slot or cancels a booking before the cutoff. |
| `POST /api/webhooks/razorpay` | Verifies raw-body HMAC and handles `payment.captured`, `payment.failed`, and `refund.processed`. |

- **Authentication:** Six-digit signup OTPs use keyed hashes, expire after 10 minutes, have a 60-second resend cooldown, and lock after five failures. Verified signup sets a salted scrypt password and optional phone login alias. Existing members can use their original email to set a password while keeping their account ID. Setup or password sign-in issues an opaque HTTP-only cookie. Production uses secure cookies. Browser mutations check the origin and CSRF header.
- **Payments:** Server catalog prices are 79900, 289900, 429900, and 599900 paise. Active members can browse but cannot create another order until expiry. A captured payment stores its membership dates in the same MongoDB document through a conditional atomic update. Refund amounts are recorded for member history, and fully refunded purchases cease to qualify as active memberships. Existing future bookings are not automatically cancelled when a refund is recorded.
- **Bookings:** Startup inserts default `gym_settings` if absent. Availability uses a 14-day window, default hours of 06:00–22:00 IST, 60-minute slots, and a two-hour cancellation cutoff. The schedule excludes closed dates and past starts. One `slot_buckets` document per slot holds member IDs. A conditional atomic write enforces uniqueness and the 10-person cap. Cancellation removes the member from that slot and releases capacity.
- **Privacy:** MongoDB identities come from the validated session. Order lookups, history, and booking mutations are scoped to the signed-in account. Payment secrets stay in the API environment.

## Verification and staging

```powershell
npm --prefix apps/api test
npm --prefix apps/web run build
```

1. Verify Resend signup in a real inbox. Check password sign-in by email and phone, session refresh, and logout.
2. In Razorpay Test Mode, confirm successful capture, a failed attempt, checkout dismissal, and a recorded refund. Check the active-plan purchase lock and Account history.
3. Point the Test Mode webhook at the application's public HTTPS endpoint and configure its signing secret. Verify delayed capture and duplicate delivery against the same order.
4. Exercise the last-seat race, duplicate booking, cancellation cutoff, and IST date boundaries. Verify another member cannot see the first member's payment history.
5. For staging, route the public frontend and its `/api` proxy through the same HTTPS origin, set `CLIENT_ORIGIN` accordingly.

Keep Razorpay Test Mode for the current release. Moving to live payments requires a separate launch decision and implementation review.
