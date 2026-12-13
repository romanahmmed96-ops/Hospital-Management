# MEDICARE Global — Build 06 Changelog

## AI Health Education Assistant
- Added authenticated `POST /api/ai/chat` endpoint.
- Added server-side OpenAI Chat Completions integration. API credentials remain in `server/.env`; no frontend secret is used.
- Added request validation (1–1600 character user prompt; up to 8 bounded context messages), 10 requests/minute rate limit, and 30-second provider timeout.
- Replaced the offline AI placeholder with a React chat flow, loading state, and localized Bangla/English interface text.
- AI instructions restrict the feature to general health education: no diagnosis, prescribing, or claims of emergency dispatch.
- Prompts and responses are not persisted by this application and are not logged by the AI route. The external AI provider processes requests to generate answers; review its current data-use terms before production use.

## Configuration
1. Copy `server/.env.example` to `server/.env` if not already done.
2. Set `OPENAI_API_KEY` in `server/.env` and optionally `OPENAI_MODEL` (default `gpt-4o-mini`).
3. Never put the key in root `.env`, `VITE_*`, source code, or a public repository.
4. Restart the backend after changing environment variables.

## Important limitations
- AI answers are informational and may be incomplete or wrong. They are not clinical advice.
- AI is not an emergency service and cannot contact providers, hospitals, or ambulance operators.
- This build does not store AI chat history in the database. The current UI keeps conversation messages only in browser memory for the active session.
- Before real-world healthcare use, complete clinical safety review, privacy/legal review, security testing, and provider/regulatory approvals.
