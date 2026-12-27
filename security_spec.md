# Security Specification — RAB GENERATOR

## Identity & Access Control
- Authentication uses **Firebase Auth** (Google Sign-In popup).
- Two roles: `admin` and `customer`.
- Admin privileges require a **verified email** (`email_verified == true`) matching the bootstrap admin email (`tutorial.cs4@gmail.com`) or an explicit document in `/admins/{uid}`.
- Self-registered customer profiles cannot elevate `role`, `accountStatus`, or `subscriptionStatus`. Customers may only update `displayName`, `phone`, `company`, `address`, `usageRabCount`, and `updatedAt`.

## Data Privacy & Isolation
- Customer project definitions, RAB documents, work groups, line items, and personal price databases stay strictly in per-account **browser IndexedDB** (`rab_generator_${safeUid}`).
- Local customer RAB content is never automatically uploaded to Firestore or visible in the Admin dashboard.
- Logout, subscription expiry, or account suspension does not erase local IndexedDB data.

## Payments (Tripay)
- Secrets (`TRIPAY_MERCHANT_CODE`, `TRIPAY_API_KEY`, `TRIPAY_PRIVATE_KEY`) exist exclusively in server-side `process.env` and are never stored in Firestore or exposed to the browser.
- Only non-secret channel/display preferences live in `/settings/tripay_public`.
- Clients can only create `transactions` records with `status: 'pending'` and positive `amount`. Clients cannot mark transactions as `paid`.
- Server callback `/api/tripay/callback` verifies HMAC-SHA256 signatures with `crypto.timingSafeEqual` and enforces idempotency.

## AI Usage & Financial Integrity
- Gemini Interactions API calls run exclusively server-side (`POST /api/ai/draft-wbs`).
- The AI draft WBS route is strictly constrained to structural work breakdown items and never invents unit prices or modifies deterministic RAB totals.
- All financial calculations execute deterministically in `src/calculations/rabEngine.ts` without `eval()`.
