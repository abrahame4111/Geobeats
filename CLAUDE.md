# GeoBeats Wear OS – agent instructions

This branch (`wearos`) is only the watch app in `wear/`. Read `wear/CLAUDE.md` first.

- Other branches: `android` (React Native phone app), `backend` (FastAPI, deployed on Render), `ios` (placeholder),
  `main` (overview only).
- The watch talks to the backend at `https://geobeats-api-0zag.onrender.com`; `GET /api/users/active` and the
  WebSocket need the user's Spotify bearer token (the watch sends it after "Sign in with Spotify").
- Config names are `MAPBOX_TOKEN` and `BACKEND_URL` (env or `wear/local.properties`). Never commit tokens.
- Do not recreate the old `MusicNavigator*` / `MinimalRN` / `MusicNavSimple` projects.

## Builds
Ask the user before starting any build, and number every build (next watch build: **28**; `versionCode` in `wear/app/build.gradle.kts`). Full rules: `CLAUDE.md` on the `main` branch.
