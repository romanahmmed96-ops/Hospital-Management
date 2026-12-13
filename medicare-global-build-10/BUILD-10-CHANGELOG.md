# MEDICARE Global — Build 10

## Smart Appointment Scheduling & Telemedicine Foundation

### Added
- Appointment requests now accept an explicit consultation mode: `IN_PERSON` or `ONLINE`.
- Appointment booking uses a selected date and time instead of silently assigning 09:00.
- Verified doctor availability endpoint: `GET /api/community/appointments/availability?providerId=<id>&date=YYYY-MM-DD`.
- Prevents overlapping pending/confirmed appointments for a verified provider (30-minute slot policy).
- Patient-owned appointment rescheduling endpoint: `PATCH /api/community/appointments/:id/reschedule`.
- Patient-owned appointment cancellation endpoint: `PATCH /api/community/appointments/:id/cancel`.
- Rescheduling resets status to `REQUESTED` and clears any prior meeting link, requiring provider reconfirmation.
- Verified provider decision endpoint accepts an optional HTTPS meeting URL when confirming an appointment.
- Added Prisma `ConsultationMode` and optional `meetingUrl` fields with a database migration.
- Fixed the Build 09 `AmbulancePage` prop destructuring defect (`onRequest` was typed but not destructured).

### Important limitations
- Online consultation is a booking workflow foundation only. No video SDK, WebRTC media relay, recording, chat, payment, or identity-verified telehealth room is bundled.
- Meeting URLs are supplied by the provider and must point to a trusted, access-controlled meeting service. This app does not create or validate the meeting room itself.
- Availability endpoint currently returns busy appointment timestamps for verified doctors. A configurable clinic calendar, opening hours, holidays, and per-provider slot duration are not implemented.
- Provider conflict protection is based on a 30-minute slot policy and should be reviewed against each clinic's real scheduling rules before production.
- Appointment requests remain requests until the verified provider confirms them.

### Database update
Back up the database first, then run:

```bash
npm --prefix server run db:migrate -- --name build10_appointments_telemedicine
npm --prefix server run db:generate
```
