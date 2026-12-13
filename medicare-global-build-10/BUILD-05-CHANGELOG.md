# Build 05 — Ambulance GPS Updates & Request Tracking

## Added
- `AmbulanceLocation` PostgreSQL model stores time-stamped operator location points with optional GPS accuracy.
- `POST /api/tracking/requests/:id/location`: only an authenticated, approved ambulance operator can submit coordinates for an active request assigned to that operator.
- `GET /api/tracking/requests/:id/tracking`: requester, assigned approved operator, or admin can read the request status and last 100 location points. Other users receive `403`.
- API rate limit on tracking endpoints.
- Operator dashboard adds an explicit **Share GPS** action. Browser geolocation is requested only after the operator clicks it; there is no background tracking.
- Requester tracking panel accepts a request ID, refreshes status/location every 15 seconds, and links the latest coordinate to OpenStreetMap.

## Migration from Build 04

```bash
npm --prefix server run db:migrate -- --name ambulance_location_tracking
npm --prefix server run db:generate
```

Back up PostgreSQL before migration.

## Limitations / operational safety
- This is opt-in, manual, intermittent GPS sharing—not continuous or guaranteed live tracking.
- It does not notify a driver, dispatch a vehicle, estimate arrival time, integrate with a call center, or verify that a vehicle is physically present.
- GPS may be unavailable, stale, spoofed, or inaccurate. The accuracy value is stored when supplied, but no anti-spoofing verification is performed.
- Location history is retained until the associated ambulance request is deleted. A production deployment needs a retention policy, consent notice, privacy review, encrypted transport/storage, and deletion workflow.
- Never rely on this prototype for emergency response. Use official local emergency services.
