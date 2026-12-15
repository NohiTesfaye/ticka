# Tikka — Event Ticketing & QR Check-in

Discover events, buy tickets, get a **signed QR code**, get scanned once at the gate.
Built for the Ethiopian market, where paper tickets and ticket fraud are common.

**Stack:** NestJS (API) · Express (QR check-in microservice) · Next.js 14 (web) · PostgreSQL (TypeORM)

## What this project demonstrates

| Requirement (capstone brief) | Where to find it |
|---|---|
| 3+ feature modules, controller + service each | `api/src/{auth,users,events,ticket-types,orders,payments,tickets,admin,ai,realtime,uploads}` |
| JWT auth with expiry (1 day), roles (attendee / organizer / admin) | `auth/`, `common/guards/jwt-auth.guard.ts`, `roles.guard.ts` |
| Passwords hashed with bcrypt, never returned | `auth/auth.service.ts`, `users/users.service.ts` (`sanitize`) |
| Rate limiting, helmet, CORS | `app.module.ts` (throttler), `main.ts` (helmet, CORS) |
| Custom **middleware** | `common/middleware/request-id.middleware.ts` |
| **Guards** | `JwtAuthGuard`, `RolesGuard`, `ThrottlerGuard` (all global) |
| **Pipes / DTOs** | global `ValidationPipe` + DTO classes in every module, `ParseUUIDPipe`, `ParseEnumPipe` |
| **Interceptor** | `common/interceptors/timing.interceptor.ts` |
| Global **exception filter**, one error format | `common/filters/all-exceptions.filter.ts` |
| File upload: size limit, real type check, `sharp` | `uploads/` + `POST /events/:id/image` |
| WebSocket feature | `realtime/stock.gateway.ts` (live "tickets left") |
| AI integration with timeout + failure handling | `ai/ai.service.ts` |
| Nest `Logger`, Swagger | everywhere / `http://localhost:3001/api/docs` |

## Run it

```bash
cp .env.example .env            # then set JWT_SECRET and QR_SECRET to long random strings
docker compose up -d --build
docker compose exec api node dist/seed.js
# web: http://localhost:3000   API docs: http://localhost:3001/api/docs
```

Without Docker (needs Node 20+ and a local PostgreSQL; see `DATABASE_URL`):

```bash
cd api && npm install && npm run start:dev       # :3001  (creates tables on first start)
cd api && npm run seed                           # once, after the API has started
cd qr-service && npm install && npm run dev      # :4000
cd web && npm install && cp .env.local.example .env.local && npm run dev   # :3000
```

Demo accounts (password `Password123!`): `admin@tikka.et`, `organizer@tikka.et`, `attendee@tikka.et`.

### Environment variables (`.env.example`)

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Signs login tokens. Shared by API, QR service, and `web/.env.local` |
| `QR_SECRET` | Signs ticket QR codes (HMAC). Shared by API and QR service |
| `PAYMENT_PROVIDER` | `MOCK` (default) or `CHAPA`; `CHAPA_SECRET_KEY`, `API_PUBLIC_URL` for Chapa |
| `WEB_URL` | Allowed browser origin (CORS + WebSocket) |
| `THROTTLE_LIMIT` | Global requests/minute/IP (default 120) |
| `AI_API_KEY`, `AI_MODEL`, `AI_TIMEOUT_MS` | Optional AI description helper. No key => endpoint answers 503, app keeps working |
| `UPLOAD_DIR` | Where processed posters are stored (default `./uploads`) |
| `COOKIE_SECURE`, `ORDER_TTL_MINUTES` | `true` behind HTTPS; unpaid-order hold time (default 15) |

`.env` is git-ignored; only `.env.example` is committed.

## How a request travels

```
Request
  -> Middleware    RequestIdMiddleware   (route-independent: gives the request an ID)
  -> Guards        ThrottlerGuard -> JwtAuthGuard -> RolesGuard   (can this caller come in?)
  -> Interceptor   TimingInterceptor     (starts clock; logs + X-Response-Time on the way out)
  -> Pipes         ValidationPipe / ParseUUIDPipe                  (is the input valid?)
  -> Controller    HTTP only: reads input, calls a service
  -> Service       business rules, ownership checks, DB transactions
  -> Response
Any error at any step -> AllExceptionsFilter -> one JSON shape:
{ statusCode, error, message, errors?, path, timestamp, requestId }
```

Why each piece sits where it does: guards need route metadata (`@Roles`, `@Public`), which middleware does not have;
validation happens after auth so anonymous callers never reach DTO parsing; the interceptor is the only place that
sees both before and after the handler.

## Endpoints (base `/api`)

| Method & path | Access | Purpose |
|---|---|---|
| POST `/auth/register` | public, 10/min | Create account (attendee or organizer) |
| POST `/auth/login` | public, **5/min** | Log in, sets httpOnly cookie |
| POST `/auth/logout` | public | Clear cookie |
| GET `/auth/me` | any user | Current profile |
| GET `/events?search=&city=&date=&page=&limit=` | public | List published events |
| GET `/events/:id` | public | Event + ticket types |
| GET `/events/mine` | organizer | My events |
| POST `/events` | approved organizer | Create event (starts as DRAFT) |
| PATCH `/events/:id` | organizer (owner) | Edit / submit for approval (DRAFT <-> PENDING) |
| DELETE `/events/:id` | organizer (owner) | Cancel event |
| POST `/events/:id/image` | organizer (owner) | Upload poster (multipart `file`, max 2 MB) |
| POST `/events/:id/ticket-types` | organizer (owner) | Add ticket type |
| GET `/events/:id/attendance` | organizer (owner) | Sold / checked-in / revenue |
| POST `/orders` | attendee, organizer | Reserve tickets (atomic stock check) |
| GET `/orders/mine` | attendee, organizer | My orders |
| DELETE `/orders/:id` | owner | Cancel unpaid order, seats released |
| POST `/payments/mock/confirm` | owner | Dev "pay" button (disabled unless `PAYMENT_PROVIDER=MOCK`) |
| POST `/payments/chapa/webhook` | public | Re-verified with Chapa before tickets are issued |
| GET `/tickets/mine` | attendee, organizer | My tickets + QR tokens |
| POST `/ai/event-description` | organizer, 5/min | AI-drafted description |
| GET `/admin/stats`, `/admin/users`, `/admin/organizers?status=`, `/admin/events?status=` | admin | Dashboard data |
| PATCH `/admin/events/:id/status`, `/admin/organizers/:id`, `/admin/users/:id/active` | admin | Approve / reject / deactivate |

**WebSocket** (namespace `/stock`): client sends `watch { eventId }`, server pushes `stock { eventId, types[] }` whenever seats are reserved or released.
**QR service** (`:4000`): `POST /scan { token, eventId }` (organizer JWT), `GET /health`.

## Security: threats considered and how each is stopped

| Threat | Defense |
|---|---|
| Brute-forcing passwords | Login limited to 5/min/IP (`@Throttle`); bcrypt; same error for unknown email and wrong password |
| Secrets leaking | `.env` git-ignored, `.env.example` has placeholders only, app refuses to start without `JWT_SECRET` |
| Plain-text passwords / leaked hashes | bcrypt (cost 10); `UsersService.sanitize` strips the hash from every response, including admin lists |
| Token theft via XSS | JWT lives in an **httpOnly** cookie, JavaScript cannot read it; `SameSite=Lax` limits CSRF |
| Stolen/old session of a banned user | `JwtStrategy` re-checks `isActive` in the DB on every request |
| Role escalation | Register only accepts ATTENDEE/ORGANIZER; organizers need admin approval; `@Roles` on every non-public route; admin routes are class-level `@Roles(ADMIN)` |
| Reading/changing other people's data (IDOR) | Ownership checks in services (`assertOwner`, order owner check); `tickets/mine` filters by the token's user id, never a client-supplied id |
| Invalid / hostile input | Global `ValidationPipe` (`whitelist` + `forbidNonWhitelisted`), `ParseUUIDPipe`, `ParseEnumPipe`; 10 kB body limit on QR service |
| Overselling under concurrency | One atomic `UPDATE ... WHERE quantity_sold + :qty <= quantity_total`; tested with 25 parallel buyers for 5 seats |
| Fake or edited QR code | HMAC-SHA256 signature over `ticketId + eventId` with `QR_SECRET`, compared with `timingSafeEqual` |
| Copied QR code (double entry) | Single atomic `UPDATE ... WHERE status = 'VALID'`: first scan wins, the second gets ALREADY USED |
| Malicious file upload | 2 MB limit; declared MIME pre-check; real format detected from the bytes by `sharp` (JPEG/PNG/WebP only, **SVG rejected**); pixel-count cap against decompression bombs; re-encoded to WebP (strips EXIF/scripts); random server-side filename (no path traversal) |
| Event-loop blocking | Native `bcrypt` and `sharp` run in the libuv thread pool |
| Cost abuse of the AI endpoint | Organizer-only, 5/min, input length limits, `max_tokens` cap |
| Prompt injection | Event fields are wrapped as untrusted data and the system prompt says to ignore instructions inside them; output is plain text only (React escapes it) |
| AI slow or down | `AbortController` timeout (default 8 s) -> 504; upstream error -> 502 with a generic message (upstream body is only logged) |
| Fake payment confirmation | Mock endpoint disabled when `PAYMENT_PROVIDER` is not MOCK; Chapa webhook body is never trusted, the API asks Chapa to verify `tx_ref` |
| Information leakage in errors | Global filter returns a generic 500 for unexpected errors (stack goes to the log only) |
| Clickjacking, MIME sniffing, etc. | `helmet()` on the API and the QR service |
| Flooding | Global throttler (120/min/IP) on the API, `express-rate-limit` (300/min/IP) on the QR service; `trust proxy` set so the real client IP is used behind Next |

## Known limitations (be honest about these)

- `synchronize: true` creates tables automatically in development; production should use migrations.
- The QR service uses the same DB user as the API; production should use a user limited to `tickets` (+ read on `events`/`users`).
- Rate limiter state is in memory: with several API instances, use a shared store (e.g. Redis).
- A Chapa payment that completes after the 15-minute hold expired cannot issue tickets (needs a refund flow).
- Swagger is public; disable `/api/docs` in production.
- Camera scanning needs HTTPS or `localhost`.

## Tests

```bash
cd api && npm test          # needs PostgreSQL (docker compose up -d db)
cd qr-service && npm test
```

- `oversell.spec.ts` 25 concurrent buyers, 5 seats: exactly 5 succeed
- `stock-gateway.spec.ts` WebSocket push on reserve and on cancel
- `upload.spec.ts` real PNG accepted and re-encoded; text-as-image, SVG, path traversal rejected
- `qr-token.spec.ts` / `qr-service/test/verify.test.js` signature round-trip, forged and edited tokens rejected

## Demo script (about 10 minutes)

1. **Architecture (2 min):** modules, the request-flow diagram above.
2. **Attendee:** sign up, open an event in two windows, reserve tickets in one: the other window's counter drops live (WebSocket). Pay (mock), see the QR.
3. **Organizer:** create an event, click "Draft description" (AI), upload a poster (try a renamed `.txt`: rejected), add ticket types, submit for approval.
4. **Admin:** approve the event.
5. **Gate:** scan the QR: ACCEPTED. Scan again: ALREADY USED. Paste an edited token: FAKE.
6. **Security (2 min):** 6 wrong logins -> 429; show the error JSON with `requestId`; show `helmet` headers.
7. **Reflection:** migrations, restricted DB user, Redis for rate limits and a queue for emailing tickets.
