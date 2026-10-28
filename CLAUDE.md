# GeoBeats backend – agent instructions

## What this branch is
- `backend/` – FastAPI + MongoDB, deployed on Render at `https://geobeats-api-0zag.onrender.com` (deploys from this
  branch, `backend`). It also serves the map WebView pages (`/api/mapbox.html`, `/api/map.html`).
- The apps live on other branches: `android` (React Native, no Expo), `ios` (placeholder), `wearos` (Kotlin Wear OS).
  `main` only has the overview README and docs.
- Do not recreate the old `MusicNavigator*` / `MinimalRN` / `MusicNavSimple` projects.

## Rules
- Never put tokens, keys or `.env` contents in commits, docs or chat. `scripts/security-secret-scan.py` and the
  `pr-safety` workflow check for this.
- Spotify redirect URI registered with Spotify: `https://geobeats-api-0zag.onrender.com/api/spotify/callback`.
- Location endpoints require a Spotify bearer token matching the user id; keep it that way.

## Known issues
- `GET /api/friends…` returned HTTP 500 from Render during the last device test.
