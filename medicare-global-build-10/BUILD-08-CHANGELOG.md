# MEDICARE Global — Build 08 Changelog

## Advanced GPS + Google Maps
- Preserves all Build 01–07 pages, API modules, clinical records, and existing data models.
- Adds a Google Maps Embed panel to Live Location & Map. It centers on the user's location only after the existing location-permission flow grants coordinates; otherwise it uses the existing neutral Dhaka map fallback.
- Adds an external Google Maps search link for the current map center.
- Upgrades verified ambulance operator GPS sharing from one-time manual points to explicit, consent-based browser `watchPosition` updates. The operator can stop sharing; sharing stops when the component is unmounted.
- Reuses the existing authenticated `/api/tracking/requests/:id/location` endpoint and its requester/operator/admin authorization checks.
- Adds `VITE_GOOGLE_MAPS_API_KEY` to `.env.example`.

## Google Maps setup
1. Create a Google Cloud project and enable Maps Embed API.
2. Create a browser API key. Restrict it by HTTP referrers (localhost during development and your production domain) and restrict the key to Maps Embed API.
3. Put the key in the root `.env` as `VITE_GOOGLE_MAPS_API_KEY=...`; restart Vite. Vite variables are visible in browser bundles, so this key MUST be referrer- and API-restricted. Never put server secrets in `VITE_` variables.
4. Google Maps usage may incur charges and is subject to Google Maps Platform billing, quotas, and terms.

## Important limitations
- Continuous GPS requires HTTPS (or localhost), explicit browser permission, an active operator session, and the page remaining open. Browsers/OS may throttle or suspend background location. It is not a guaranteed tracking service.
- Location sharing is only available to an authenticated, approved ambulance operator with an active assigned request; requester access remains enforced by the existing API.
- This build does not yet provide automatic nearest-ambulance dispatch, live traffic-aware route optimization, guaranteed ETA, driver push notifications, or a 24/7 emergency response service. Those require verified fleet availability, a dispatch workflow, Google Routes API backend integration, operational staffing, and production monitoring.
- Do not use this prototype as a substitute for local emergency services. Complete privacy, consent, security, reliability, and clinical governance reviews before real patient use.
