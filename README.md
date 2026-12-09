# IRON HEART

IRON HEART is a full-stack gym membership portal. Visitors can browse membership plans, create an account, and use Razorpay Test Mode to try checkout. Members with an active plan can reserve workout slots, manage upcoming bookings, and view their transaction history.

[Live demo](https://iron-heart-lac.vercel.app) · [Product requirements](PRD.md) · [Technical implementation](IMPLEMENTATION_PLAN.md)

## Features

- **Member accounts** — Sign up and sign in with an email address or phone number and a password. Signup opens the member portal immediately. Returning members can continue with a valid session cookie.
- **Membership checkout** — Choose from four prepaid plans. The API sets the price and verifies payment capture before activating a membership.
- **Workout bookings** — Browse available sessions in Indian Standard Time (IST), reserve a spot, and cancel before the cutoff. Booking requires an active membership, and each slot has a 10-person limit.
- **Member dashboard** — View your current membership, upcoming bookings, and gym announcement previews.
- **Transaction history** — Review your own orders, payment statuses, and recorded refunds.

### Membership plans

| Plan | Duration | Price |
| --- | --- | ---: |
| Monthly | 1 month | ₹799 |
| Quarterly | 3 months | ₹2,899 |
| Half-yearly | 6 months | ₹4,299 |
| Yearly | 12 months | ₹5,999 |

**The demo uses Razorpay Test Mode for simulated payments.**

## Tech stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, React Router, Vite, Tailwind CSS |
| Backend | Node.js, Express |
| Database | MongoDB Atlas |
| Payments | Razorpay Standard Checkout in Test Mode |
| Hosting | Vercel for the frontend, Render for the API |
| Testing | Node.js test runner for API tests, TestSprite for browser testing |

The React frontend calls the Express API through `/api`. Vite proxies those requests to the local API during development, and Vercel forwards them to the Render service in the hosted demo. The backend stores salted scrypt password hashes and manages sessions with HTTP-only cookies. Booking and payment records are scoped to the signed-in member.

## Repository layout

```text
apps/
  api/                 Express API and automated tests
  web/                 React frontend and Vercel configuration
design_preference/     Google Stitch design references
PRD.md                 Product requirements
IMPLEMENTATION_PLAN.md Technical setup and implementation details
```

## Run locally

You’ll need Node.js 22 or newer, npm, and a MongoDB connection string. Razorpay Test Mode keys are required to try checkout.

1. Clone the repository and install dependencies.

   ```bash
   git clone https://github.com/arijitparamanik16-creator/IRON_HEART.git
   cd IRON_HEART
   npm --prefix apps/api ci
   npm --prefix apps/web ci
   ```

2. Create `apps/api/.env` with your local settings. Keep this file and its secrets out of source control.

   ```dotenv
   MONGODB_URI=your_mongodb_connection_string
   CLIENT_ORIGIN=http://localhost:5173
   PORT=3001
   NODE_ENV=development
   ```

   For checkout, also set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` using Test Mode credentials. The key ID must start with `rzp_test_`. Set `RAZORPAY_WEBHOOK_SECRET` if you’re testing signed webhook delivery.

3. Start the API and frontend in separate terminals.

   ```bash
   npm --prefix apps/api run dev
   ```

   ```bash
   npm --prefix apps/web run dev
   ```

4. Open [the local app](http://localhost:5173). Use the [health endpoint](http://localhost:5173/api/health) to check API and database connectivity.

## Tests and build

```bash
npm --prefix apps/api test
npm --prefix apps/web run build
```

The API suite covers email and phone signup, session expiry and logout, payment capture, transaction history, and booking rules such as capacity and cancellation cutoffs.

## Design and development tools

- **Google Stitch** generated the initial frontend design concepts. The design references are included in [`design_preference/`](design_preference/).
- **Antigravity with Gemini** and **OpenAI Codex, including Astra**, assisted with implementation and iteration.
- **TestSprite with Claude Haiku** was used for browser-based testing of the hosted application.
