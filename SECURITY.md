# ReliefGrid Security Policy & Hardening Controls

## Transport, Headers & Injection Defense
- **HTTP Security Headers**: `helmet` enforces strict Content-Security-Policy-compatible headers, X-Content-Type-Options, X-Frame-Options, and referrer protections.
- **NoSQL Injection Prevention**: `express-mongo-sanitize` strips `$` and `.` operator keys from `req.body`, `req.query`, and `req.params`.
- **HTTP Parameter Pollution**: `hpp` prevents duplicate query parameter pollution attacks.
- **Compression & Body Limits**: `compression` optimizes responses while JSON payloads are capped at `4mb`.

## CORS & Rate Limiting
- **Strict Origin Allowlist**: Both Express CORS and Socket.IO CORS restrict browser origins exclusively to normalized `CLIENT_URL` entries (no wildcard `'*'` bypass).
- **Rate Limiting**:
  - Global `/api` limiter: 240 requests/minute per IP.
  - Auth `/api/auth/login` limiter: 20 attempts per 15 minutes per IP.

## Input Validation
- **Strict Zod Schemas**: All request bodies, query parameters, and `:id` route parameters (`24-hex` MongoDB ObjectId validation) are validated with Zod `.strict()` schemas so unknown fields are rejected with HTTP `400`.

## Authentication & Role-Based Access Control (RBAC)
- **Password Hashing**: Passwords are hashed using `bcryptjs` (`cost = 10`).
- **Short-Lived JWT + httpOnly Cookie**: `POST /api/auth/login` issues a 15-minute HMAC-SHA256 JWT delivered both as an `httpOnly`, `sameSite: 'lax'`, `secure` (in production) cookie and Bearer token.
- **Role Enforcement**: Protected routes enforce `requireAuth` and `requireRole('admin' | 'dispatcher' | 'driver')`:
  - `admin`: System settings (`PUT /api/settings`) plus all dispatcher/driver operations.
  - `dispatcher`: Resource mutations, order approvals/rejections, orchestrator triggers, and simulation lab endpoints.
  - `driver`: Delivery proof confirmation (`POST /api/orders/:id/deliver`).

## Environment & Error Handling
- **Startup Env Validation**: `server/src/config/env.ts` validates all environment variables via Zod and fails fast in `production` if `JWT_SECRET` (>= 24 chars) or `MONGODB_URI` is missing.
- **No Stack Trace Leaks**: Centralized error middleware logs internally and returns generic `"Internal server error"` for `5xx` responses in production.
- **Client XSS Defense**: Zero `dangerouslySetInnerHTML` usage anywhere in `/client`; user-supplied text is sanitized via `sanitizeText()` and React auto-escaping.

