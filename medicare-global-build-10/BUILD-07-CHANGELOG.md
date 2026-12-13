# MEDICARE Global — Build 07 Changelog

## Patient Care Records
- Added a patient-owned `ClinicalRecord` data model for visit notes, lab-result summaries, discharge summaries, and follow-up notes.
- Added authenticated `GET /api/clinical/mine` for patients to retrieve only their own records.
- Added verified-doctor routes to read and create records only for patients with a confirmed/completed appointment assigned to that doctor's approved provider profile.
- Added server-side role checks, input validation, bounded text fields, record indexes, and audit logging on record creation.
- Added React Patient Care Records workspace with patient record viewing and provider record creation/retrieval.
- Existing Build 01–06 pages, API routes, AI assistant, ambulance GPS tracking, provider verification, chat, blood request workflows, and appointment workflows are retained.

## Migration
Back up the PostgreSQL database, then run:
```bash
npm --prefix server run db:migrate -- --name build07_clinical_records
npm --prefix server run db:generate
```
A matching SQL migration is included in `server/prisma/migrations/202612070001_build07_clinical_records/`.

## Security and limitations
- Patients can only read records linked to their own account.
- Providers must be approved doctors and must have a confirmed/completed appointment assigned to their provider profile before accessing or creating a patient's records.
- Hospital-role accounts and admins cannot author clinical records in this build.
- This is a foundational record workflow, not a certified electronic health-record system. It does not yet implement explicit consent/revocation workflows, encryption-at-rest configuration, file uploads, clinical coding, e-signatures, or regulatory certification. Do not use real patient data until privacy, consent, security, backup, and clinical governance reviews are complete.
- The records contain provider-entered summaries; the platform does not validate medical correctness.
