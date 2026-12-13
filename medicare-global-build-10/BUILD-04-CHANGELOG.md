# MEDICARE Global — Build 04

## Added
- Doctor and hospital provider applications with credential metadata and HTTPS document references.
- Provider profile verification states: PENDING, APPROVED, REJECTED.
- Admin review queue with approve/reject actions, reviewer, timestamp, and audit-log entry.
- DOCTOR/HOSPITAL roles are assigned by the review workflow; manual admin role assignment to these roles is blocked unless a matching provider profile is approved.
- Authenticated directory endpoint exposes approved doctors and hospitals only.
- Appointment requests can be linked to an approved doctor profile.
- Ambulance operator/company onboarding with operating license, vehicle registration, and HTTPS document references.
- Admin operator verification and in-app assignment of unassigned ambulance requests to approved operators.
- Verified operators can view only their assigned requests and update their own request status.
- Verified providers can view only appointments assigned to their profile and confirm/decline pending requests.
- Patient appointment history remains limited to the patient's own records; admin can view all.

## Important limitations
- Document upload/storage is not implemented: this build accepts HTTPS document references only. Admins must independently verify each credential with the relevant licensing authority before approval.
- The sample doctor cards from earlier builds remain clearly marked as sample data. The new verified directory is a separate, server-backed list.
- Hospital profiles are verifiable/listable, but hospital-wide appointment routing and staff sub-accounts are not implemented.
- Ambulance assignment is an internal workflow record only. It does not notify drivers, verify vehicle availability, transmit GPS, or dispatch a vehicle.
- No medical diagnosis, clinical triage, or emergency dispatch is provided.
- Provider appointment confirmation is a workflow status, not proof that a real-world clinic slot is reserved unless the provider's real scheduling process is connected.
