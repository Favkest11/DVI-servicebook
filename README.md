# DVI ServiceBook: digital vehicle inspections for repair shops

**[Live demo](https://dviservicebook.netlify.app/)** (no sign-up: click "Otwórz demo warsztatu" / "Open the shop demo")

The technician fills in a traffic-light checklist with photos on a phone. The customer opens a link
to a clear report with prices and the vehicle's service history. The system schedules reminders
for the next service and for postponed repairs.

This is a demonstration project: the shop, customers and vehicles are fictional.
It was built with the help of an AI agent.

| Shop dashboard | Customer report |
|---|---|
| ![Shop dashboard](public/screens/dashboard.png) | ![Customer report](public/screens/report.png) |

## How the public demo works

"Open demo" creates a separate shop with sample data for each visitor and signs them in
(`POST /api/auth/demo`). Visitors never see each other's changes. Demo shops are deleted
after 24 hours, and there are never more than 200 of them.

## Quick start

You need Node.js 20+ and a PostgreSQL database (local, or a free one from [Neon](https://neon.com)).

```bash
npm install
cp .env.example .env   # set DATABASE_URL and JWT_SECRET
npm run setup          # create the tables
npm run dev            # http://localhost:3000
```

To create a real shop account, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`
and run `npm run db:seed`.

## Deploying to Netlify

1. Create a PostgreSQL database and copy its **direct** (not pooled) connection string.
2. In Netlify, open Project configuration → Environment variables and set `DATABASE_URL`,
   `JWT_SECRET` (32+ random characters) and `CRON_SECRET`.
3. Deploy. `netlify.toml` runs the migrations before every build.

### Locale

The app UI is in English with US defaults (dollars, miles). Change `CURRENCY_SYMBOL` and
`DISTANCE_UNIT` in `src/lib/constants.ts`. The home page is in Polish and English.

## What's inside

**Stack:** Next.js 15 (App Router) · TypeScript · Tailwind CSS · Prisma + PostgreSQL · Zod ·
JWT (`jose`) in an httpOnly cookie · `bcryptjs`.

```
prisma/
  schema.prisma        multi-tenant schema (Station → User/Client → Vehicle → Inspection → Item, Reminder)
  seed.ts              first real shop account (from env variables)
public/demo/           placeholder defect photos for the demo
src/
  middleware.ts        protects /dashboard (redirects to /login)
  lib/
    jwt.ts, auth.ts    session: sign/verify JWT, read the cookie
    api.ts             HttpError, requireApiSession, uniform error format
    validation.ts      Zod schemas for all incoming data
    constants.ts       checklist template (27 items, 6 categories), statuses, colors, locale
    storage.ts         StorageDriver (photos in PostgreSQL) + image signature check
    reminders.ts       scheduling on inspection completion + cron delivery
    messaging.ts       simulated email/SMS: console log + OutboundMessage table
    report.ts          loads data for the public portal by token
    search.ts          search by plate / VIN / name / phone within one shop
  app/
    login/                         shop sign-in
    dashboard/                     dashboard: search, drafts, recent inspections
    dashboard/inspections/new      new inspection (pick a vehicle or create a customer)
    dashboard/inspections/[id]     mobile traffic-light checklist + Magic Link sharing
    dashboard/vehicles/[id]        vehicle card, history, service history link
    dashboard/reminders            reminders + "Check & send now" + message log
    report/[token]                 customer portal (read-only)
    api/…                          REST API (below)
```

### API

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/auth/login` | sign in, sets the httpOnly cookie |
| POST | `/api/auth/demo` | create a demo shop and sign in |
| POST | `/api/auth/logout` | sign out |
| POST | `/api/clients` | customer + first vehicle |
| GET | `/api/vehicles?q=` | search the shop's vehicles |
| POST | `/api/vehicles` | add a vehicle to an existing customer |
| POST | `/api/inspections` | new draft inspection from the template (or the existing draft) |
| GET / PATCH / DELETE | `/api/inspections/:id` | read; mileage, next service, summary, "mark the rest OK"; delete a draft |
| PATCH | `/api/inspections/:id/items/:itemId` | color, comment, price, photo removal |
| POST | `/api/inspections/:id/complete` | complete → reminders → Magic Link |
| POST | `/api/inspections/:id/share-email` | email the link (dev: console + DB) |
| POST | `/api/uploads` | photo (multipart: `file`, `itemId`), ≤ 5 MB, JPEG/PNG/WebP |
| GET | `/api/files/*` | serves uploaded photos |
| POST | `/api/cron/reminders` | sends reminders that are due |

## Security and access

- Every API route checks the session itself and filters data by the `stationId` from the JWT:
  staff can only see and change their own shop's data (middleware is not relied upon).
- A completed inspection can't be changed (409); double completion is blocked by a condition
  inside the transaction.
- The customer portal needs no sign-in and is read-only: a token gives access only to completed
  inspections of one vehicle; the customer's phone and email are never sent to the page. Tokens
  are 192-bit (`crypto.randomBytes`). `/report/*` responses carry `Referrer-Policy: no-referrer`,
  `noindex` and `no-store`.
- Passwords are hashed with bcrypt; for an unknown email a comparison still runs, so the response
  doesn't reveal whether the address exists.
- Upload types are detected by file signature, not by the declared MIME type; SVG/HTML are
  rejected and file keys are protected against path traversal.

## Reminders

When an inspection is completed (`COMPLETED`):
1. **Scheduled service** — 14 days before `nextServiceDate` (if that's already close, it's due immediately).
2. **Postponed repair** — if there are yellow/red items, 30 days later; the text lists the work and total cost.

The channel is email if the customer has one, otherwise SMS. Unsent reminders for the same vehicle
from earlier inspections are deleted: the newest inspection is treated as current.

`POST /api/cron/reminders` finds `PENDING` reminders that are due, prints the text to the server
console, writes it to `OutboundMessage` and marks it `SENT`. The dashboard button processes only the
user's own shop; an external scheduler processes all shops:

```bash
curl -X POST http://localhost:3000/api/cron/reminders -H "Authorization: Bearer $CRON_SECRET"
```

## Moving to production

- **S3 / Supabase Storage:** implement the `StorageDriver` interface in `src/lib/storage.ts`
  (`put` returns a URL) and swap the `storage` export.
- **Email/SMS:** replace the body of `sendMessage` in `src/lib/messaging.ts` with a provider call.
- Set strong `JWT_SECRET` and `CRON_SECRET` values and configure cron (e.g. hourly).
