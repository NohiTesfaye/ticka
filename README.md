# Tikka — Event Ticketing & QR Check-in

Next.js 14 (web) · NestJS (api) · Express (qr-service) · PostgreSQL

## Run it (4 commands)
```bash
cp .env.example .env            # then change JWT_SECRET and QR_SECRET
docker compose up -d --build
docker compose exec api node dist/seed.js
open http://localhost:3000
```

Demo accounts (password `Password123!`):

| Role      | Email               |
|-----------|---------------------|
| Admin     | admin@tikka.et      |
| Organizer | organizer@tikka.et  |
| Attendee  | attendee@tikka.et   |

Swagger docs: http://localhost:3001/api/docs

## Demo script
1. Log in as attendee → open an event → pick tickets → **Reserve** → **Pay (mock)** → My Tickets shows QR codes.
2. Log in as organizer → Dashboard → **Scan** → pick the event → scan the QR (or paste the token) → green ACCEPTED.
3. Scan again → red ALREADY USED.
4. Log in as admin → approve new organizers/events, see stats.

## Run without Docker
```bash
docker compose up -d db
cd api && npm i && npm run start:dev          # :3001
cd qr-service && npm i && npm run dev         # :4000
cd web && npm i && npm run dev                # :3000
```
(`.env` at the repo root is picked up by api and qr-service; for web copy `JWT_SECRET` into `web/.env.local`.)

## Tests
```bash
cd api && npm test            # includes the concurrent-overselling test (needs Postgres up)
cd qr-service && npm test
```

## How the pieces talk
- The browser only talks to **Next.js**. `next.config.mjs` proxies `/api/*` → NestJS and `/qr/*` → Express, so the httpOnly JWT cookie is same-origin everywhere (no CORS pain, works on Vercel + Render too).
- NestJS and Express share `JWT_SECRET` (auth) and `QR_SECRET` (ticket signatures).
- Switch payments with `PAYMENT_PROVIDER=MOCK|CHAPA`.

## Known v1 shortcuts
- TypeORM `synchronize: true` (swap for migrations before real deployment).
- QR service uses the same DB user as the API (spec wants a restricted user; see Day 10 hardening).
