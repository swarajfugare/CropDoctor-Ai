# Production HTTP 429 Rate-Limit Incident Investigation & Fix

## 1. Incident Summary

Following deployment of commit `3295267` in the single-process Hostinger Node.js server (`services/api-node` + `apps/admin` + `apps/web`), both the **Android App** and **Super Admin Panel** began receiving widespread HTTP `429 Too Many Requests` (`"Too many requests. Please slow down and try again."` / `"Request failed (429)"`).

---

## 2. Exact Root Cause

1. **All Users & Proxied Traffic Shared One IP Bucket (`127.0.0.1`):**
   - Hostinger terminates TLS at `hcdn` / LiteSpeed (`lsnode.js`) and forwards requests locally to Fastify without `keyGenerator` or trusted-proxy IP resolution. Every farmer, admin, and Next.js SSR request hit Fastify with `request.ip = "127.0.0.1"`.
2. **Global `60 req/min` Limiter Counted Next.js Static Assets & UI Pages:**
   - `@fastify/rate-limit` in `services/api-node/src/app.ts` was registered globally with `max: cfg.rateLimitPerMinute` (`60/min`) and only exempted `/health`.
   - Because `nextHandler` is mounted via `app.setNotFoundHandler(...)`, every `/_next/static/*` JS/CSS chunk, image, and HTML route consumed the same `60/min` API bucket alongside `/api/v1/*` requests.
3. **Admin Session Wiped on 429:**
   - `AdminAuthProvider.tsx` caught *any* error from `fetchAdminMe()` (including HTTP `429`) and called `clearSessionState()`, logging out valid Super Admins during temporary throttling.

---

## 3. Rate-Limit Configuration Before vs After

| Policy Area | Before | After (`rateLimitPolicy.ts`) |
| :--- | :--- | :--- |
| **Next.js UI & `/_next/static/*`** | Counted against `60/min` global bucket | **Bypassed** (`shouldBypassApiRateLimit`) — only `/api/v1/*` (excluding `/health`) is rate-limited |
| **Rate-Limit Identity** | Raw `req.ip` (`127.0.0.1` for all users) | **Verified JWT `userId`** (`<bucket>:user:<userId>`) for authenticated traffic; `resolveTrustedClientIp()` (`x-real-ip` / rightmost non-private `x-forwarded-for` in production) for unauthenticated traffic |
| **Farmer Read / Write** | Shared `60/min` | `farmer_read`: `300/min` per user; `farmer_write`: `120/min` per user |
| **Admin Read / Write** | Shared `60/min` | `admin_read`: `300/min` per user; `admin_write`: `120/min` per user |
| **AI Endpoints** | Shared `60/min` | `ai_scan`: `30/min`; `ai_chat`: `40/min`; `ai_localize`: `90/min` per user |
| **Public APIs & Share Links** | Shared `60/min` | `public_read`: `240/min` per IP; `public_share`: `120/min` per IP; `auth`: `60/min` |
| **429 Headers & Envelope** | No `Retry-After` / `X-RateLimit-*` | Emits `Retry-After`, `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, and `retry_after_seconds` |

---

## 4. Client Recovery Changes (Admin & Android)

- **Admin Panel (`apps/admin/src/lib/adminApi.ts`, `AdminAuthProvider.tsx`):**
  - Added typed `AdminApiError(message, status, retryAfterSeconds)`.
  - `429` parses `Retry-After` and throws `AdminApiError(..., 429)` **without** clearing `sessionStorage` tokens or query cache.
  - `AdminAuthProvider` only calls `clearSessionState()` on HTTP `401`/`403` (`UNAUTHORIZED`), preserving valid Super Admin sessions during `429`.
- **Android App (`apps/android/app/src/main/java/com/cropdoctor/ai/core/network/Network.kt`):**
  - `ErrorParser.fromThrowable()` parses `Retry-After` on HTTP `429`, sets `retryAfterSeconds`, displays `"Too many requests. Please retry in Xs."`, and keeps `isUnauthorized = false` so `429` never triggers logout.
  - `UserScopedCache` (`allowStaleOnError = true`, `!fetched.isUnauthorized`) preserves cached farmer profile/data on `429`.

---

## 5. Files Modified

- `services/api-node/src/services/rateLimitPolicy.ts` (new)
- `services/api-node/src/app.ts`
- `services/api-node/tests/rateLimiting.test.ts` (new)
- `apps/admin/src/lib/adminApi.ts`
- `apps/admin/src/components/AdminAuthProvider.tsx`
- `apps/android/app/src/main/java/com/cropdoctor/ai/core/network/Network.kt`
- `apps/android/app/src/test/java/com/cropdoctor/ai/RateLimitHandlingTest.kt` (new)
- `docs/production-429-rate-limit-incident-fix.md` (new)

---

## 6. Verification Results

- **`services/api-node` (`npm run typecheck && npm run lint && npm test`):** **PASSED** (`14/14` test files, `62/62` tests, including `rateLimiting.test.ts`).
- **`apps/admin` (`npm run typecheck && npm run build`):** **PASSED** (`19/19` routes).
- **`apps/android` (`./gradlew testDebugUnitTest lintDebug assembleDebug`):** **PASSED** (including `RateLimitHandlingTest.kt`).

---

## 7. Production Deployment & Remaining Limitations

- Committed and pushed to `origin/main` to trigger Hostinger auto-deployment.
- Authenticated end-to-end production smoke tests (farmer Dashboard/Profile/Farms/Scans and Super Admin login/Analytics) require Hostinger auto-deployment to finish and valid user/admin credentials in a live session.
