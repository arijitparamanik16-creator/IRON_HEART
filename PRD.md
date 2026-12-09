# IRON HEART — Product Requirements Document (PRD)

**Document Status:** Draft v1.0 (MVP)  
**Product Name:** IRON HEART  
**Target Stack:** React, Vite, Tailwind CSS, Node.js, Express, MongoDB Atlas  
**Design Workflow:** Google Stitch (`DESIGN.md` + approved responsive screens) → Google Antigravity  
**Currency & Timezone:** INR (`₹`) | Stored in UTC, displayed in `Asia/Kolkata` (IST)

> **How to use this document with an AI coding agent:**  
> Work through the **Implementation Milestones** in order, one milestone at a time. Before asking your AI agent to build a milestone, point it to `PRD.md` (and `DESIGN.md` once exported from Google Stitch), name the exact milestone number, and verify the milestone's checklist and relevant Acceptance Criteria before moving to the next milestone.

---

## 1. Product Overview

**IRON HEART** is a web application for a single-location gym that serves prospective and active members through two integrated experiences:

1. **Public Landing Page:** Introduces the IRON HEART brand, showcases the four prepaid membership plans, shares gym highlights/schedule overview, and routes visitors into Member Sign-In.
2. **Member Portal:** Allows members to sign up with email OTP and sign in with a password and their email or optional phone, purchase a prepaid membership via Razorpay Standard Checkout, view their active plan and dates, book and cancel individual workout slots, and read gym announcements.

### Tech Stack & Design Workflow
- **Design:** Google Stitch for responsive screens and key UI states; export approved screens and `DESIGN.md` into the project before coding the UI.
- **Frontend:** React + Vite + Tailwind CSS.
- **Backend:** Node.js + Express (REST API).
- **Database:** MongoDB Atlas (with atomic operations/transactions for slot capacity and webhook idempotency).
- **Third-Party Integrations:**
  - **Transactional Email Provider:** (e.g., Resend, Postmark, or Brevo) for delivering 6-digit one-time verification codes (OTPs).
  - **Razorpay Standard Checkout & Webhooks:** INR payment collection, payment verification, and refund tracking.

---

## 2. Goals

### Business & Product Goals
- **Frictionless Onboarding & Payment:** Let new and returning gym members discover plans, verify their email, and activate a prepaid INR membership online without manual front-desk entry.
- **Controlled Gym Floor Capacity:** Prevent overcrowding by letting active members book specific workout time slots up to the configured per-slot capacity.
- **Member Payment Visibility:** Give members access to their own payment and refund history.
- **Safe, Beginner-Friendly Delivery:** Structure requirements, data models, and milestones so a builder can guide an AI coding agent step by step from design to verified staging.

### Measurable MVP Success Indicators
- 100% of active memberships are backed by a verified, captured Razorpay payment record.
- Zero overbooked workout slots (concurrent bookings for the last seat never exceed configured slot capacity).
- Zero accounts without verified email accessing the Member Portal.
- Payment state stays consistent between frontend checkout callbacks and backend Razorpay webhooks (no duplicate activations or missed activations).

---

## 3. User Roles

| Role | Description | Access & Capabilities |
| :--- | :--- | :--- |
| **Visitor (Unauthenticated)** | Anyone visiting the public website. | View Public Landing Page, membership plans, pricing, and general gym info; start signup or sign in. |
| **Verified Member (No Active Plan)** | Signed in without an active membership. | View membership plans and purchase via Razorpay; view expired/past status and published announcements (if verified). Cannot book workout slots without an active membership. |
| **Active Member** | Verified member with an active, non-expired prepaid membership. | All verified member capabilities plus: view current plan start/expiry dates, browse available workout slots, book slots, cancel bookings before cutoff, and view upcoming bookings. |

---

## 4. MVP Scope

### In Scope (MVP)
- Single gym location operating in INR (`₹`).
- Public Landing Page with brand overview, transparent 4-tier pricing, and sign-in entry.
- Member authentication uses email OTP for signup, password sign-in by email or optional phone, and a server-managed cookie for session restoration.
- Four fixed prepaid plans (manual renewal, calendar-month durations):
  - **Monthly** — ₹799 for 1 month
  - **Quarterly** — ₹2,899 for 3 months
  - **Half-yearly** — ₹4,299 for 6 months
  - **Yearly** — ₹5,999 for 12 months
- Razorpay Standard Checkout integration supporting `pending`, `captured` (successful), `failed`, and `cancelled` checkout states, plus Razorpay webhook reconciliation and refund tracking.
- Individual date-and-time workout slot booking and cancellation within a configurable cutoff window.
- Member home with a labeled announcements preview. A live announcements feed is future scope.
- All timestamps stored in UTC in MongoDB and rendered in `Asia/Kolkata` (IST) in the UI.

### Out of Scope / Future Scope (Post-MVP)
- **Auto-renewal / Subscriptions:** Recurring mandates or automatic card/UPI debits.
- **Recurring Bookings:** Automatically booking the same workout slot every day/week.
- **Waitlists:** Queuing members when a workout slot is full and auto-promoting on cancellation.
- **Multi-Location Support:** Branch selection, cross-branch access, or per-branch settings.
- Additional post-MVP ideas (not built in MVP): trainer assignment, QR check-in at the front desk, native mobile apps, GST invoice PDFs.

---

## 5. User Journeys

### Journey A: Public Visitor → Verified Member → Active Membership → Slot Booking (Member Portal)
1. **Landing & Discovery:** A visitor opens the IRON HEART Public Landing Page, reviews gym facilities and the four prepaid plans (₹799 to ₹5,999), and clicks **Join / Member Sign-In**.
2. **Signup:** The visitor enters their email and receives a six-digit OTP.
3. **Email Verification:** After verifying the code, the visitor sets a name, password, and optional phone.
4. **Portal Entry:** Credential setup creates a session. Returning members can use their password or a valid session cookie.
5. **Plan Selection & Payment:** Because the member has no active plan, the portal highlights the four membership plans. The member selects e.g. **Quarterly — ₹2,899 for 3 months** and clicks **Pay Now**.
6. **Razorpay Checkout:**
   - The backend creates a Razorpay Order using the server-side plan price (`289900` paise) and records a `pending` payment.
   - Razorpay Standard Checkout opens.
   - If the member closes the modal, the UI shows a **Payment Cancelled** message and lets them retry.
   - If the payment fails, the UI shows a **Payment Failed** state with retry guidance.
   - If the payment succeeds, the UI shows **Confirming payment...** until the backend confirms signature/capture (or webhook reconciliation) and activates the membership with start date and calendar-month expiry date.
7. **Booking a Workout Slot:** On the Member Dashboard, the active member picks a date, sees available slots in IST (`Asia/Kolkata`) with remaining capacity, selects a slot, and clicks **Confirm Booking**. The booking appears under **Upcoming Bookings**.
8. **Cancelling & Announcements:** If plans change before the configured cancellation cutoff, the member cancels the booking and the seat immediately returns to slot capacity. While on the dashboard, the member can see the labeled announcements preview.

## 6. Numbered Functional Requirements

### 6.1 Public Landing Page
- **FR-01:** The application shall provide a responsive Public Landing Page displaying IRON HEART branding, value proposition, gym overview, the four prepaid membership plans with exact INR prices and durations, and a clear CTA to open the Member Portal sign-in flow.

### 6.2 Member Authentication and Email Verification
- **FR-02:** Signup requires a valid, single-use email OTP.
- **FR-03:** After verification, the member sets a name and password, with an optional phone number for sign-in.
- **FR-04:** Portal access requires completed signup, valid password sign-in, or a valid server-managed session.
- **FR-05:** Enforce OTP expiry, resend cooldown, rate limits, and the five-attempt limit.

### 6.3 Membership Plans & Razorpay Checkout
- **FR-06:** The Member Portal shall display the four prepaid membership plans strictly as:
  - Monthly — ₹799 for 1 month
  - Quarterly — ₹2,899 for 3 months
  - Half-yearly — ₹4,299 for 6 months
  - Yearly — ₹5,999 for 12 months
- **FR-07:** When a member initiates checkout for a selected plan, the backend shall look up the authoritative price in INR/paise on the server, create a Razorpay Order, persist a `pending` payment record, and return the `order_id` and public Razorpay Key ID to the frontend. Client-supplied prices or durations shall never be trusted.
- **FR-08:** The frontend shall launch Razorpay Standard Checkout and explicitly handle four UI states:
  1. **Pending:** Order created / awaiting payment or backend capture confirmation.
  2. **Successful:** Backend confirms signature verification and `captured` payment status; membership becomes active.
  3. **Failed:** Payment failed at gateway or verification failed; clear error message and retry option shown; membership remains unchanged.
  4. **Cancelled:** User dismissed/closed the Razorpay modal before completing payment; payment marked cancelled/abandoned (if not captured via delayed webhook) and retry option shown.
- **FR-09:** A membership shall be created or activated **only** after the backend confirms a verified, `captured` payment (via either the authenticated verification endpoint checking Razorpay payment status/signature or an authentic Razorpay `payment.captured` webhook).
- **FR-10:** The backend shall expose a Razorpay webhook endpoint that verifies `X-Razorpay-Signature`, handles `payment.captured`, `payment.failed`, and `refund.processed` (and/or `refund.created`) events idempotently, and reconciles delayed or duplicate events without creating duplicate memberships or duplicating member transaction records.

### 6.4 Member Dashboard, Bookings & Announcements
- **FR-11:** The Member Portal shall display the member's current membership plan name, status (`Active`, `Expired`, or `None`), start date, expiry date (formatted in `Asia/Kolkata`), and a list of upcoming bookings.
- **FR-12:** Only members with an `Active` membership (current UTC timestamp `< expiryAt` and within active window) shall be permitted to book workout slots.
- **FR-13:** Active members shall be able to select a valid open date, view generated workout time slots in `Asia/Kolkata` along with remaining capacity (excluding closed dates and past slots), and confirm a booking for an available slot.
- **FR-14:** Slot booking shall enforce capacity atomically at the database level so concurrent attempts for the final remaining seat cannot cause overbooking.
- **FR-15:** Active members shall be able to cancel an upcoming booking only if the current time is before `slotStartTime - cancellationCutoffMinutes`. Cancelled bookings free up the seat immediately.
- **FR-16 (Future):** A live announcements feed should display published announcements newest first. The current member home displays labeled preview content.

## 7. Screen Inventory (For Google Stitch Design & Export)

Design all screens responsively (mobile `375px`+ and desktop `1280px`+) in **Google Stitch**, capture key UI states, and export the screens and `DESIGN.md` to Antigravity before starting Milestone 2.

| Area | Screen / View Name | Key Elements & Required UI States |
| :--- | :--- | :--- |
| **Public** | **Public Landing Page (`/`)** | Hero section (IRON HEART brand, CTA), gym highlights, 4 prepaid plan cards (₹799 / ₹2,899 / ₹4,299 / ₹5,999), basic hours/location info, Sign-In button. States: Default, Mobile nav open. |
| **Auth** | **Signup and Sign-In (`/signup`, `/verify-otp`, `/login`)** | OTP verification, credential setup, and password sign-in. |
| **Member Portal** | **Member Dashboard (`/portal`)** | Current Plan card (plan name, Active/Expired/None badge, start & expiry dates in IST), Quick CTA to Buy/Renew, Upcoming Bookings summary, Gym Announcements feed (newest first). States: No Plan (onboarding prompt), Active Plan, Expired Plan, Empty bookings, Empty announcements. |
| **Member Portal** | **Membership Plans & Checkout (`/portal/plans`)** | All 4 plans with full price & duration, comparison badges, "Pay with Razorpay" button, Razorpay modal trigger, payment status banner/modal. States: Ready, Pending/Verifying, Success (activated), Failed (with retry), Cancelled (dismissed modal). |
| **Member Portal** | **Workout Slot Booking (`/portal/book`)** | Date picker (IST, showing closed dates disabled), time slot grid/list with remaining seats badge, booking confirmation modal/bar, upcoming bookings list with Cancel button (disabled/explained after cutoff). States: Loading slots, Closed date notice, Slot full (`0 seats left`), Active-membership-required gate, Booking confirmed, Cancellation confirmed, Cutoff passed error. |
| **Member Portal** | **Account (`/portal/account`)** | Name, email, optional phone, and private payment and refund history. |

---

## 8. Business Rules

1. **Timezone Standard:**
   - All timestamps in MongoDB (`createdAt`, `startsAt`, `endsAt`, `paidAt`, `expiresAt`, `publishedAt`) **must be stored in UTC** (`Date` / ISO-8601 UTC).
   - All workout dates, slot times, membership display dates and payment history **must be computed and displayed in `Asia/Kolkata` (UTC+05:30)**.
2. **Membership Duration & Manual Renewal:**
   - Durations use **calendar months** (1, 3, 6, or 12 months) calculated in `Asia/Kolkata` (e.g., Jan 31 + 1 calendar month clamps to Feb 28/29; expiry is the end of the resulting IST date).
   - No auto-renewal. When a membership expires, status becomes `expired` and slot booking is blocked until the member manually purchases another plan.
   - Members can browse all plans during an active membership. The API blocks checkout until the membership expires.
3. **Server-Side Authoritative Pricing:**
   - Plan catalog prices are defined on the server (`79900`, `289900`, `429900`, `599900` paise).
   - Any price or plan duration sent by the frontend is ignored or rejected if mismatched.
4. **Transaction History:**
   - Each verified member can view only their own order amounts, payment statuses, and recorded refunds.
5. **Slot Generation & Capacity:**
   - Slots are generated dynamically (or materialized on demand) from `gym_settings` for a given `Asia/Kolkata` date between `openTime` and `closeTime` at intervals of `slotDurationMinutes`.
   - If the date is in `closureDates`, **zero** slots are bookable.
   - A member cannot book a slot whose start time has already passed.
   - A member cannot hold two active (`confirmed`) bookings for the exact same date and start time.
   - Each slot allows at most 10 confirmed bookings. Members can browse the next 14 calendar dates in IST.
6. **Cancellation Cutoff:**
   - A member can cancel a `confirmed` booking only when `nowUtc <= slotStartUtc - (cancellationCutoffMinutes * 60_000)`.
   - After the cutoff, the API rejects cancellation with `400/409` and a clear message.
7. **OTP Lifecycle:**
   - Valid for a short window (e.g., 10 minutes), single-use, invalidated immediately upon successful verification or when a newer OTP is issued for the same user, and locked after max failed attempts (e.g., 5 attempts).
8. **Announcement Visibility:**
   - Only `status === 'published'` announcements are visible in the Member Portal, sorted by `publishedAt` descending (newest first).
   - Unpublishing sets `status` back to `draft` (or `unpublished`) and immediately hides the announcement from the Member Portal.

---

## 9. Proposed MongoDB Data Model

All timestamps are BSON `Date` stored in UTC.

### 9.1 `users`
Stores members.
- `_id`: ObjectId
- `phone`: Optional unique normalized phone identifier.
- `passwordHash`: Salted password hash. Omitted from all account responses.
- `email`: String (unique, lowercase, indexed) — verified email address
- `name`: String
- `avatarUrl`: String (optional)
- `otpVerifiedAt`: Date (nullable — tracks last verified login session or per-login verification)
- `createdAt`: Date
- `updatedAt`: Date

### 9.2 `otp_challenges`
Stores active OTP verification challenges (TTL indexed for automatic cleanup).
- `_id`: ObjectId
- `userId`: ObjectId (ref `users`, indexed)
- `email`: String (lowercase)
- `codeHash`: String (SHA-256 or bcrypt/HMAC hash of the 6-digit OTP; never store plaintext)
- `attempts`: Number (default `0`)
- `maxAttempts`: Number (default `5`)
- `usedAt`: Date (nullable)
- `expiresAt`: Date (TTL index `{ expiresAt: 1 }, { expireAfterSeconds: 0 }`)
- `createdAt`: Date

### 9.3 `membership_plans` (or server config + synced collection)
Canonical catalog of the four prepaid plans.
- `_id`: ObjectId
- `code`: String (unique: `"monthly"`, `"quarterly"`, `"half_yearly"`, `"yearly"`)
- `name`: String (`"Monthly"`, `"Quarterly"`, `"Half-yearly"`, `"Yearly"`)
- `priceInr`: Number (`799`, `2899`, `4299`, `5999`)
- `amountPaise`: Number (`79900`, `289900`, `429900`, `599900`)
- `durationMonths`: Number (`1`, `3`, `6`, `12`)
- `isActive`: Boolean (default `true`)

### 9.4 `payments`
Tracks every Razorpay checkout attempt, verification, and refund state.
- `_id`: ObjectId
- `userId`: ObjectId (ref `users`, indexed)
- `planCode`: String
- `planName`: String
- `durationMonths`: Number
- `amountPaise`: Number (authoritative server amount)
- `currency`: String (`"INR"`)
- `razorpayOrderId`: String (unique, indexed)
- `razorpayPaymentId`: String (unique sparse index, nullable)
- `razorpaySignature`: String (nullable)
- `status`: String (`"pending"` | `"captured"` | `"failed"` | `"cancelled"` | `"refunded"` | `"partially_refunded"`)
- `capturedAt`: Date (nullable, used for member payment history)
- `failedReason`: String (nullable)
- `refunds`: Array of objects:
  - `razorpayRefundId`: String
  - `amountPaise`: Number
  - `status`: String (`"pending"` | `"processed"` | `"failed"`)
  - `processedAt`: Date (nullable, indexed)
  - `createdAt`: Date
- `createdAt`: Date
- `updatedAt`: Date

### 9.5 `memberships`
Records activated prepaid memberships linked to a verified captured payment.
- `_id`: ObjectId
- `userId`: ObjectId (ref `users`, indexed)
- `paymentId`: ObjectId (ref `payments`, unique — guarantees 1 payment cannot activate 2 memberships)
- `planCode`: String
- `planName`: String
- `durationMonths`: Number
- `amountPaise`: Number
- `startsAt`: Date (UTC)
- `expiresAt`: Date (UTC, indexed)
- `status`: String (`"active"` | `"expired"` | `"cancelled"`)
- `createdAt`: Date
- `updatedAt`: Date

### 9.6 `workout_slots` & `bookings` (Atomic Capacity Pattern)
To prevent two members from booking the last seat concurrently without race conditions, maintain a **`slot_buckets`** (or `workout_slots`) counter document per `(dateIst, startTimeIst)` alongside **`bookings`**:

**`slot_buckets`** (created lazily via `findOneAndUpdate(..., { upsert: true })` or transaction):
- `_id`: ObjectId
- `slotKey`: String (unique, e.g., `"2026-12-10T06:00+05:30"`)
- `dateIst`: String (`"YYYY-MM-DD"`, indexed)
- `startTimeIst`: String (`"HH:mm"`)
- `startsAt`: Date (UTC)
- `endsAt`: Date (UTC)
- `bookedCount`: Number (default `0`, incremented atomically **only when** `bookedCount < effectiveCapacity`)

**`bookings`**:
- `_id`: ObjectId
- `userId`: ObjectId (ref `users`, indexed)
- `membershipId`: ObjectId (ref `memberships`)
- `slotKey`: String (indexed)
- `dateIst`: String (`"YYYY-MM-DD"`, indexed)
- `startTimeIst`: String (`"HH:mm"`)
- `startsAt`: Date (UTC, indexed)
- `endsAt`: Date (UTC)
- `status`: String (`"confirmed"` | `"cancelled"`)
- `cancelledAt`: Date (nullable)
- `createdAt`: Date
- `updatedAt`: Date
- **Partial Unique Index:** `{ userId: 1, slotKey: 1 }` with `partialFilterExpression: { status: "confirmed" }` to prevent duplicate active bookings by the same member for the same slot.

> **Why this design?** Using a conditional atomic update (`$inc: { bookedCount: 1 }` with filter `{ slotKey, bookedCount: { $lt: capacity } }`) inside a MongoDB transaction (with the `bookings` insert) guarantees strict capacity enforcement even under simultaneous requests for the last seat.

### 9.7 `gym_settings`
Singleton configuration document (`key: "default"`).
- `_id`: ObjectId
- `key`: String (unique, `"default"`)
- `timezone`: String (`"Asia/Kolkata"`)
- `openTimeIst`: String (e.g., `"06:00"`)
- `closeTimeIst`: String (e.g., `"22:00"`)
- `slotDurationMinutes`: Number (configurable, e.g., `60`)
- `slotCapacity`: Number (10 members per slot)
- `cancellationCutoffMinutes`: Number (configurable, e.g., `120`)
- `closureDates`: Array of Strings (`"YYYY-MM-DD"` in IST)
- `updatedBy`: ObjectId (ref `users`)
- `updatedAt`: Date

### 9.8 `announcements`
- `_id`: ObjectId
- `title`: String
- `body`: String
- `status`: String (`"draft"` | `"published"`, indexed)
- `publishedAt`: Date (nullable, indexed descending for newest-first feed)
- `createdBy`: ObjectId (ref `users`)
- `updatedBy`: ObjectId (ref `users`)
- `createdAt`: Date
- `updatedAt`: Date

### 9.9 `webhook_events`
Ensures Razorpay webhooks are strictly idempotent.
- `_id`: ObjectId
- `eventId`: String (unique — from Razorpay `X-Razorpay-Event-Id` header or composite event key)
- `eventType`: String (`"payment.captured"`, `"payment.failed"`, `"refund.processed"`, etc.)
- `payloadHash`: String
- `processedAt`: Date

---

## 10. Security Requirements

1. **Signup and Password Sign-In**
   - Verify email before setting credentials. A phone number is an optional login alias.
   - Store salted scrypt password hashes. Rate-limit sign-in by IP and identifier and return generic invalid-credentials errors.
2. **Session Gate**
   - Issue an opaque HTTP-only, SameSite=Lax session cookie after successful setup or password sign-in. Require Secure cookies in production and revoke the session on logout.
   - Use keyed OTP hashes and enforce expiration, single use, and attempt limits.

3. **Server-Side Authorization (RBAC):**
   - Protected APIs require a verified member session. Bookings and payment history are scoped to the signed-in account.
4. **Payment & Webhook Integrity:**
   - Compute order amounts strictly on the server from `membership_plans`.
   - Verify Razorpay payment signatures (`HMAC-SHA256(order_id + "|" + payment_id, RAZORPAY_KEY_SECRET)`) using constant-time comparison (`crypto.timingSafeEqual`), AND confirm `status === "captured"` via Razorpay API or verified webhook before activating a membership.
   - Verify Razorpay webhook signatures using the **raw request body** and `RAZORPAY_WEBHOOK_SECRET` with constant-time comparison.
   - Record processed `webhook_events` with a unique index on `eventId` (and unique index on `memberships.paymentId`) so duplicate or out-of-order webhooks are safe.
5. **General API & Data Hardening:**
   - Use Helmet security headers, strict CORS allowlist (frontend origin only), Express rate limiting on auth/OTP/payment endpoints, and schema validation (e.g., Zod or Joi) on all inputs.
   - Never log secrets, OTP codes, full tokens, or Razorpay secrets. Keep all secrets in environment variables (`.env`, never committed to Git).

---

## 11. Implementation Milestones (Beginner-Friendly Build Plan)

> **Instructions for the builder:** Complete **one milestone at a time**. Do not ask the AI coding agent to skip ahead. After each milestone, test it yourself before starting the next one.

### Milestone 1: Stitch Design
- **Goal:** Create the visual blueprint and design system before writing application code.
- **What to do:**
  1. Open **Google Stitch** and design responsive screens (mobile + desktop) for every view in **Section 7 (Screen Inventory)**: Public Landing Page, Sign-In & OTP screens, Member Portal (Dashboard, Plans/Checkout states, Slot Booking), and Account with transaction history.
  2. Include key states (empty, loading, payment pending/failed/cancelled, slot full, draft vs. published announcement).
  3. Export the approved screens and `DESIGN.md` into your IRON HEART project folder for Google Antigravity.
- **Done when:** All screens in Section 7 are approved in Google Stitch and `DESIGN.md` is saved in the project.

### Milestone 2: Project Scaffold
- **Goal:** Set up the frontend, backend, database connection, and static landing page matching `DESIGN.md`.
- **What to ask your AI coding agent:**
  - Create a clean monorepo or `client/` (React + Vite + Tailwind CSS) and `server/` (Node.js + Express) structure.
  - Connect `server/` to MongoDB Atlas using an environment variable (`MONGODB_URI`) and add a `/api/health` endpoint.
  - Seed/initialize `membership_plans` (the 4 exact INR plans) and default `gym_settings`.
  - Build the responsive Public Landing Page following `DESIGN.md`, showing the 4 plans (₹799, ₹2,899, ₹4,299, ₹5,999).
- **Done when:** Both frontend and backend run locally, `/api/health` confirms MongoDB Atlas connection, and the Public Landing Page renders cleanly on mobile and desktop.

### Milestone 3: Email Signup and Password Sign-In
- **Goal:** Verify email on signup and support password sign-in by email or an optional phone number.
- **Done when:** Valid setup or credentials issue a session, existing members can set a password using their original email, and expired or reused codes are rejected.

### Milestone 4: Razorpay Test Mode (Plans, Checkout & Webhooks)
- **Goal:** Let verified members buy any of the four prepaid memberships in Razorpay Test Mode and handle all payment states safely.
- **What to ask your AI coding agent:**
  - Build `/portal/plans` showing the 4 plans and their exact prices/durations.
  - Build `POST /api/payments/create-order` using server-side plan prices only.
  - Integrate Razorpay Standard Checkout in Test Mode on the frontend, handling `pending`, `successful`, `failed`, and `cancelled` UI states.
  - Build `POST /api/payments/verify` (verifies signature + checks captured status) and `POST /api/webhooks/razorpay` (verifies raw-body HMAC signature and handles `payment.captured`, `payment.failed`, and `refund.processed` idempotently).
  - Activate the `memberships` record with UTC `startsAt` and calendar-month `expiresAt` (computed in `Asia/Kolkata`) only upon confirmed captured payment.
- **Done when:** A Razorpay Test Mode payment activates the membership and shows correct start/expiry dates on `/portal`, while cancelled/failed payments do not activate access, and duplicate webhooks do not create duplicate memberships.

### Milestone 5: Booking (Slots, Capacity & Cancellation)
- **Goal:** Let active members book and cancel workout slots.
- **What to ask your AI coding agent:**
  - Build the slot availability endpoint generating slots from `gym_settings` in `Asia/Kolkata` (respecting `closureDates` and past times).
  - Build atomic booking creation using MongoDB transactions + `slot_buckets` so two concurrent requests for the last seat never overbook.
  - Build booking cancellation enforcing `cancellationCutoffMinutes`.
  - Enforce active-membership checks on all booking endpoints.
  - Build `/portal/book` and show upcoming bookings on `/portal`.
- **Done when:** Active members can book/cancel within cutoff, non-active members are blocked from booking, closed dates show no slots, and two simultaneous booking attempts for 1 remaining seat result in exactly 1 success and 1 rejection.

### Milestone 6: Staging Verification
- **Goal:** Test the entire app end to end in a realistic staging environment before going live.
- **What to ask your AI coding agent:**
  - Deploy frontend, backend, and MongoDB Atlas staging environment (with HTTPS so `Secure` cookies and Razorpay webhooks work).
  - Configure live/staging Razorpay webhook URL pointing to `/api/webhooks/razorpay` and verify webhook delivery in Razorpay Dashboard.
  - Run every test case in **Section 12 (Acceptance Criteria)** manually and/or via automated integration tests.
  - Verify `Asia/Kolkata` dates/times across midnight UTC boundaries (e.g., 12:30 AM IST / 19:00 UTC).
- **Done when:** Every acceptance criterion in Section 12 passes in staging with zero console/server errors and clean logs.

---

## 12. Acceptance Criteria (Testable)

### 12.1 Authentication & Expired / Reused OTPs
- **AC-01 (Email Verification):** Signup sends a code to a valid email address and rejects malformed addresses.
- **AC-02 (Portal Gate):** OTP dispatch and verification alone cannot open the portal. Successful password setup or sign-in creates a session.
- **AC-03 (Expired OTP):** Given an OTP whose `expiresAt` is in the past, submitting that OTP returns `400/401` (`"Verification code expired"`), does not issue a session cookie, and keeps portal access blocked.
- **AC-04 (Reused OTP):** Given a user successfully verifies OTP `123456` once, submitting `123456` a second time (in the same or a new login attempt) fails with `400/401` (`"Invalid or already used verification code"`).

### 12.2 Member Access Restrictions
- **AC-05 (No Active Membership Booking Block):** Given an OTP-verified member with no membership or an expired membership (`expiresAt <= now`), calling `POST /api/bookings` returns `403 Forbidden` (`"Active membership required to book slots"`) and creates no booking record.

### 12.3 Server-Side Pricing & Checkout States
- **AC-07 (Server-Side Pricing Tamper Test):** Given a client submits `POST /api/payments/create-order` with `planCode: "yearly"` and a tampered price (e.g., `amount: 100`), the backend either rejects the mismatched payload or ignores the client price and creates the Razorpay Order for **599900 paise (₹5,999)** from the server catalog.
- **AC-08 (All Four Plans Accurate):** The `/portal/plans` API/UI displays exact prices and durations: Monthly (₹799 / 1 month), Quarterly (₹2,899 / 3 months), Half-yearly (₹4,299 / 6 months), Yearly (₹5,999 / 12 months).
- **AC-09 (Failed & Cancelled Payments):**
  - When a user dismisses Razorpay Standard Checkout, the UI displays the **Cancelled** state, payment status is recorded as `cancelled` (or remains non-captured), and the user's membership stays inactive.
  - When Razorpay returns a payment failure (or `payment.failed` webhook arrives), payment status becomes `failed`, the UI shows the **Failed** state with a retry option, and the user's membership stays inactive.
- **AC-10 (Pending Until Captured):** When a Razorpay order is `authorized` or `pending` but **not yet `captured`**, the membership is **not** activated and the UI shows a `Pending` / confirmation-in-progress state.

### 12.4 Duplicate or Delayed Razorpay Webhooks & Refund Handling
- **AC-11 (Duplicate Webhook Idempotency):** Given Razorpay delivers the exact same `payment.captured` webhook payload twice for an order, the backend processes it once, creates **exactly one** `memberships` document (`memberships.paymentId` unique).
- **AC-12 (Delayed Webhook Reconciliation):** Given a member completes payment in Razorpay Checkout and closes the browser tab before the frontend `/verify` call finishes, when Razorpay later delivers the `payment.captured` webhook, the backend verifies the webhook signature, updates the payment to `captured`, and activates the membership so the member sees their active plan on next login.
- **AC-13 (Personal Transaction History):** A verified member sees only their own orders, including recorded refund amounts and statuses.

### 12.5 Concurrent Last-Seat Booking & Cancellation Cutoff
- **AC-14 (Race Condition — Two Members, One Last Seat):** Given a workout slot has `slotCapacity = 10` and `9` confirmed bookings (`1` seat remaining), when Member A and Member B send `POST /api/bookings` concurrently for that same slot:
  - Exactly **one** request succeeds (`201 Created`), bringing `bookedCount` to `10`.
  - The other request fails cleanly (`409 Conflict` — `"Slot is full"`).
  - Total confirmed bookings in `bookings` for that slot equals `10` (never `11`).
- **AC-15 (Cancellation Cutoff):** Given `cancellationCutoffMinutes = 120` and a booked slot starting at `18:00 IST`:
  - Cancelling at `15:59 IST` succeeds, marks booking `cancelled`, and increments remaining slot capacity by `1`.
  - Cancelling at `16:01 IST` fails with `400/409` (`"Cancellation cutoff has passed"`) and keeps the booking `confirmed`.

## 13. Open Decisions (Owner & Technical Lead Sign-Off)

These items must be decided by the gym owner / technical lead before or during the milestone indicated. Default recommendations are provided to keep momentum moving.

| # | Decision Topic | Options / Considerations | Recommended Default | Decide By |
| :--- | :--- | :--- | :--- | :--- |
| **OD-1** | **Gym Opening & Closing Hours** | Actual daily operating hours in `Asia/Kolkata` (e.g., `05:30–22:00` or `06:00–22:00`, same every day vs. Sunday hours). | `06:00` to `22:00` IST daily. | Milestone 2 / 5 |
| **OD-2** | **Default Workout Slot Duration** | Fixed length of each bookable slot (e.g., `45`, `60`, or `90` minutes). | `60` minutes. | Milestone 2 / 5 |
| **OD-3** | **Default Slot Capacity** | Max number of members allowed per time slot based on gym floor size/equipment. | `10` members per slot. | Milestone 2 / 5 |
| **OD-4** | **Default Cancellation Cutoff** | How close to slot start time a member can cancel without penalty/restriction (e.g., `60`, `120`, or `240` minutes before start). | `120` minutes (2 hours) before slot start. | Milestone 2 / 5 |
| **OD-5** | **Plan Purchase Eligibility** | When can a member buy another plan? | Members may browse plans at any time. Checkout becomes available after the current membership expires. | Milestone 4 |
| **OD-6** | **Calendar-Month Expiry Boundary** | Exact moment a membership expires in `Asia/Kolkata`: end of the expiry calendar day (`23:59:59 IST`) vs. exact purchase time-of-day. | End of expiry day (`23:59:59.999 Asia/Kolkata`, stored in UTC). | Milestone 4 |
| **OD-7** | **Refund Impact on Active Membership** | When a Razorpay refund is processed for a payment, should the linked membership automatically become `cancelled`/`revoked` (and cancel future bookings)? | Yes — full processed refund revokes the linked membership. Automatic cancellation of future bookings is a follow-up. | Milestone 4 / 6 |
| **OD-9** | **Identity** | Verified email, password, and optional phone. | Resend verifies email during signup. | Milestone 3 |
| **OD-10** | **OTP Policy & Email Provider** | OTP expiry (`5` vs `10` mins), resend cooldown (`30s` vs `60s`), and provider (Resend vs Postmark vs Brevo). | `10` min expiry, `60s` resend cooldown, max `5` attempts; **Resend** (simple Node SDK + high deliverability). | Milestone 3 |
