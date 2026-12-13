# MEDICARE Global — Build 03

## Scope
Build 03 extends Build 02 without replacing its React/Vite frontend or Express/Prisma authentication foundation.

## Added PostgreSQL models
- Appointment: patient request, doctor/department, date, request status.
- BloodDonor: one donor profile per account, blood group, area, availability and verification flag.
- BloodRequest: blood group, area, contact, units, required date and status.
- AmbulanceRequest: requester, phone, pickup/destination, optional coordinates, admin status.
- ChatMessage: authenticated shared chat messages.

## Added API routes
All `/api/community/*` routes require a valid access token.
- `POST/GET /api/community/appointments`; admin-only status update.
- `POST/GET /api/community/blood/donors`.
- `POST/GET /api/community/blood/requests`; request owner/admin can close a request.
- `POST/GET /api/community/ambulance/requests`; admin-only status update.
- `POST/GET /api/community/chat/messages`.

## Frontend integration
Appointment requests, donor profiles, blood requests, ambulance requests and shared chat now call the API. Community lists load from the server after login. Chat refreshes every five seconds while its page is open.

## Safety and operational limits
- Appointment status starts as REQUESTED; this is not a confirmed clinic booking.
- Ambulance status starts as RECEIVED; this is not a dispatch. No driver assignment, GPS tracking, payment or emergency call center is connected.
- Donor identity, availability, contact details and clinical eligibility are not verified. Phone-number sharing is disclosed in the UI and requires explicit consent; contact information is visible only to authenticated members. Do not use this directory as a guarantee of blood supply.
- Chat is authenticated shared text messaging with polling, not end-to-end encrypted and not monitored for emergencies.
- Appointment and ambulance status changes are admin-only until verified provider/operator assignment and organization-level access controls exist.
- The public emergency number and local emergency services remain the correct route for urgent help.
- Doctor directory is still sample data; provider onboarding/verification is not included.

## Database upgrade
From the project root:
1. `docker compose up -d postgres`
2. Copy `server/.env.example` to `server/.env` and set strong unique secrets.
3. `npm install`
4. `npm --prefix server install`
5. `npm --prefix server run db:generate`
6. `npm --prefix server run db:migrate -- --name community_services`
7. `npm run dev` and in another terminal `npm run api:dev`

If upgrading an existing Build 02 database, take a backup before applying the new migration.
