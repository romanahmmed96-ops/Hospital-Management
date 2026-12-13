# Feature Preservation Checklist

Source: user-provided `পেস্ট করা টেক্সট(4).txt` (907 lines in the mounted copy).

| Original behavior / UI | Build 02 status |
|---|---|
| Emergency notification bar | Preserved as global alert strip |
| Dashboard with map/hospital/doctor/blood cards | Preserved and expanded |
| Live location permission | Implemented with browser Geolocation |
| Satellite map | Map foundation uses OSM tiles; satellite layer toggle is a follow-up item |
| Nearby hospitals via Overpass | Implemented using Overpass API around permitted location |
| Reverse geocoding | Implemented with Nominatim reverse endpoint |
| Nearest hospital distance | Distance shown for returned OSM facilities |
| Traffic jam toggle | Preserved as explicitly-labelled demo only |
| Hospital details panel | Preserved; bed/ICU/seat figures intentionally marked unverified |
| Emergency seat reservation | UI/workflow deferred until hospital-backed API exists |
| Ambulance request | Local prototype request list; no dispatch |
| Doctor list + department filter | Preserved with sample doctors clearly marked |
| Appointment form | Preserved as local request only; no provider booking |
| Blood donor form | Preserved as local prototype |
| Blood seeker form | Preserved as local prototype |
| 90-day donor eligibility label | Not used as a clinical eligibility decision; requires validated local policy |
| Ambulance driver dashboard | Preserved as local operator portal foundation |
| Emergency chat | Local-only chat interface; no real-time transport |
| Notification rendering | Global alert + local notification UI |
| New: AI assistant | UI foundation; no AI provider call until backend exists |
| New: My Health | UI foundation; no real health-data storage |
| New: Admin Control | UI foundation; server-enforced RBAC; account management API added |

No production service, clinical claim, dispatch, booking, availability or secure medical storage is represented as live in this build.


## Build 03 additions
- Appointment request persistence and status lifecycle.
- Blood donor profiles and blood request persistence.
- Ambulance request persistence and operator/admin status lifecycle.
- Authenticated shared chat with five-second client polling.
- Existing dashboard, map, hospital lookup, doctor sample directory, AI placeholder, My Health placeholder, authentication and admin controls remain in the project.
- These services are database-backed request workflows only; they do not imply clinic confirmation, verified blood supply, ambulance dispatch or emergency monitoring.


## Build 04 additions
The Build 03 dashboard, map, hospital directory, sample doctor cards, blood bank, ambulance request workflow, community chat, AI placeholder, health placeholder, login, and admin user management are retained. Build 04 adds provider verification, an approved-provider directory, and provider-scoped appointment decisions.

## Build 05 preservation
Build 05 is layered on Build 04. Existing authentication, provider verification, appointment workflow, blood bank, chat, operator verification, request assignment, and admin controls remain in the source tree. It adds opt-in operator GPS updates and requester-scoped tracking; it does not replace existing pages or workflows.


## Build 07 preservation
Build 07 adds a separate Patient Care Records page and `/api/clinical` router. It does not replace existing Build 01–06 UI pages or backend routers. Patient records are access-scoped to the patient account and approved provider appointment relationship. See `BUILD-07-CHANGELOG.md` for limitations.


## Build 08
Build 08 retains Build 01–07 source modules and database schema. It adds Google Maps Embed to the existing location page and consent-based watchPosition updates using the existing tracking API; no prior page or route is removed.

## Build 09 preservation
Build 09 is layered on the complete Build 08 source archive. It retains the existing React pages, API routers, Prisma schema/migrations, Google Maps embed, consent-based operator GPS workflow, and clinical-record modules. It adds a country/language settings page, header selectors, browser-local preference persistence, regional currency/date/time previews, and country-specific emergency-number references. No backend schema migration is required for this browser-local preference implementation.
