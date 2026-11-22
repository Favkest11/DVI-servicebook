# DVI — Digital Vehicle Inspection & Digital Service History(BUILD WITH AI-AGENT)

A B2B SaaS MVP for auto repair shops: a technician fills in a traffic-light checklist with photos
on a phone, the customer receives a Magic Link to a branded report and the vehicle's service
history (read-only), and the system schedules reminders for upcoming service and postponed repairs.

## Quick start

```bash
npm install            # postinstall generates the Prisma Client
npm run setup          # SQLite migration + test data (the Magic Link is printed to the console)
npm run dev            # http://localhost:3000
```

Build check: `npm run build` (includes TypeScript checking), then `npm start`.

**Technician login:** `master@autocare.com` / `admin123`

**Customer Magic Link** is printed at the end of `npm run setup` (and on every `npm run db:seed`):

```
🔗 Customer Magic Link (latest Toyota Camry inspection):
   http://localhost:3000/report/<shareToken>
📘 Toyota Camry digital service history (all visits):
   http://localhost:3000/report/<accessToken>
```

Tokens are random and change every time the seed runs. You can also copy the link in the
dashboard: Inspections → Toyota Camry → "Digital service history", or open a completed
inspection → "Customer link".

### Testing from a phone on your local network

```bash
npm run dev -- -H 0.0.0.0
# on the phone, open http://<computer-IP>:3000
```

"Add photo" opens the camera (`capture="environment"`); the photo is downscaled to 1600 px
in the browser and then uploaded. If you run `npm start` (production) over plain http on the
local network, add `COOKIE_SECURE="false"` to `.env`, otherwise the browser won't keep the
session cookie.

### Locale

The UI is in English with US defaults: dollars, miles, `November 19, 2026` dates and
+1 phone numbers. Change `CURRENCY_SYMBOL` and `DISTANCE_UNIT` in `src/lib/constants.ts`
to switch currency and distance units; date and phone formatting lives in `src/lib/format.ts`.

## What's inside

**Stack:** Next.js 15 (App Router) · TypeScript · Tailwind CSS · Prisma + SQLite · Zod ·
JWT (`jose`) in an httpOnly cookie · `bcryptjs`.

```
prisma/
  schema.prisma        multi-tenant schema (Station → User/Client → Vehicle → Inspection → Item, Reminder)
  seed.ts              test data
public/demo/           placeholder defect photos for the seed
uploads/               uploaded photos (local storage)
src/
  middleware.ts        protects /dashboard (redirects to /login)
  lib/
    jwt.ts, auth.ts    session: sign/verify JWT, read the cookie
    api.ts             HttpError, requireApiSession, uniform error format
    validation.ts      Zod schemas for all incoming data
    constants.ts       checklist template (27 items, 6 categories), statuses, colors, locale
    storage.ts         StorageDriver (local disk) + image signature check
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

- **PostgreSQL:** set `provider = "postgresql"` in `schema.prisma`, set `DATABASE_URL`, run
  `prisma migrate dev`. String "enum" fields (`role`, `status`, `severity`…) can become native
  `enum`s: allowed values are listed in schema comments and are already typed and validated in code.
- **S3 / Supabase Storage:** implement the `StorageDriver` interface in `src/lib/storage.ts`
  (`put` returns a URL) and swap the `storage` export.
- **Email/SMS:** replace the body of `sendMessage` in `src/lib/messaging.ts` with a provider call.
- Set strong `JWT_SECRET` and `CRON_SECRET` values and configure cron (e.g. hourly).
