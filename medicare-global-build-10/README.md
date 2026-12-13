# MEDICARE Global — Build 05

Build 04 extends the existing Build 03 React + TypeScript + Vite frontend and Express + Prisma + PostgreSQL backend. It adds persistent appointment requests, blood donor profiles, blood requests, ambulance requests and authenticated shared chat.

## Requirements
- Node.js 20 or newer
- Docker Desktop (or a compatible PostgreSQL 16 server)
- PostgreSQL 16

## Setup

```bash
docker compose up -d postgres
cp server/.env.example server/.env
cp .env.example .env
npm install
npm --prefix server install
npm --prefix server run db:generate
npm --prefix server run db:migrate -- --name build04_initial
```

Set strong random values for `JWT_ACCESS_SECRET` and `REFRESH_TOKEN_SECRET` in `server/.env`. Keep the file private. Do not commit it.

## Run locally
Terminal 1:

```bash
npm run api:dev
```

Terminal 2:

```bash
npm run dev
```

Frontend: `http://localhost:5173`  
API health: `http://localhost:4000/api/health`

## First admin
1. Temporarily set `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` in `server/.env`.
2. Run `npm --prefix server run admin:create`.
3. Remove those two bootstrap values from `server/.env` after the account is created.
4. Never allow public registration to accept an ADMIN role.

## Important
The community services are server-persisted but not equivalent to real-world service fulfilment. Appointment and ambulance status changes are admin-only until provider/operator assignment and organization-level access controls are implemented. Appointment requests need clinic confirmation. Ambulance requests are recorded but are not dispatched to drivers. Blood donor details are user-submitted and unverified. Chat is not an emergency channel and is not end-to-end encrypted. The doctor directory remains sample content. Use official local emergency services for urgent situations.

See `BUILD-02-CHANGELOG.md`, `BUILD-03-CHANGELOG.md`, `BUILD-04-CHANGELOG.md`, and `FEATURE-PRESERVATION.md` for scope and limitations.


## Build 04 — Provider verification
- Apply from Doctor Platform after signing in. Submit provider type, professional/facility details, registration number, and an HTTPS document reference.
- Admin opens Admin Control → Pending provider applications, reviews the submitted document with the official issuing authority, then approves/rejects.
- Only approved provider profiles can appear in the verified directory. Doctor appointment requests can be assigned to approved profiles; the provider can confirm/decline only their own assigned requests.
- This is not a document upload system. Do not submit public links to sensitive identity/medical documents; use a secure, access-controlled document service in a production deployment.

### Database migration after updating from Build 03
Run `npm --prefix server run db:migrate -- --name provider_verification` and then `npm --prefix server run db:generate`. Back up the database before applying migrations.


### Ambulance operator workflow (Build 04)
- Sign in and open Ambulance Portal to submit an operator/company application with operating-license and vehicle details plus a secure HTTPS document reference.
- Admin reviews the application and verifies the credentials with the issuing authority before approval.
- Admin can assign an unassigned request to an approved operator. The assigned operator can view only its own assigned requests and update the workflow status.
- This is internal assignment/status tracking only; no driver notification, call center, GPS, vehicle availability check, or real-world dispatch is connected.

## Build 05 — Opt-in ambulance location updates
- An approved operator can press **Share GPS** on an accepted/en-route assigned request. The browser asks for location permission; the operator must explicitly allow it.
- The requester can enter their own ambulance request ID in the tracking panel. The API enforces requester/assigned-operator/admin access before returning coordinates.
- The requester panel refreshes every 15 seconds while the panel is open. GPS updates are manual and intermittent, not continuous.
- Migration from Build 04: `npm --prefix server run db:migrate -- --name ambulance_location_tracking` then `npm --prefix server run db:generate`.
- No automatic dispatch, driver notification, ETA, call-center integration, or guaranteed live tracking is included.


## Build 06 — AI Health Education Assistant

### Additional configuration
Set these values in `server/.env` (not the frontend `.env`):

```env
OPENAI_API_KEY=your_server_side_api_key
OPENAI_MODEL=gpt-4o-mini
```

The AI endpoint requires an authenticated account. It is limited to 10 requests per minute per client IP, validates prompt length, and applies a 30-second timeout. AI conversations are not persisted by this app. The external AI provider processes each request; review its data-use terms before production use. The assistant provides general health education only, not diagnosis, prescriptions, or emergency dispatch.

For PostgreSQL installed on a non-default port, set that port in `DATABASE_URL` (for example, `localhost:5433` if your local PostgreSQL server listens on 5433).

See `BUILD-06-CHANGELOG.md` for the complete change list and limitations.


## Build 07 — Patient Care Records
See `BUILD-07-CHANGELOG.md`. After backing up PostgreSQL, apply the Build 07 migration and regenerate Prisma Client. Patient records are limited to the patient's own account and approved doctors with a confirmed/completed appointment relationship. This is not yet a production-certified EHR.


## Build 08 — Advanced GPS + Google Maps
See `BUILD-08-CHANGELOG.md`. Configure `VITE_GOOGLE_MAPS_API_KEY` in the root `.env` after enabling and restricting Google Maps Embed API. The verified operator can explicitly start/stop continuous browser GPS updates for an active assigned request. HTTPS and user permission are required.

## Build 09 — International Support
- Select a country and interface language from the global header or the **Country & Language** page.
- Current country presets: Bangladesh, India, United States, United Kingdom, Canada, Australia, and United Arab Emirates.
- Current interface languages: Bengali and English.
- Country preference controls the regional currency/date/time preview and the emergency-number reference shown by the interface. Bangladesh remains the default launch country.
- Preferences are stored in the current browser only. Account synchronization, full translation coverage, multi-time-zone city selection, exchange-rate conversion, payment localization, and country-specific legal/clinical configuration are not included yet.

## Build 10 — Smart Appointment Scheduling & Telemedicine Foundation
See `BUILD-10-CHANGELOG.md`. Back up PostgreSQL before applying the Build 10 migration. Online consultation is request/link support only; an actual video SDK and secure meeting-room integration are not included.
