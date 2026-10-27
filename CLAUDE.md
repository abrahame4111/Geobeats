# GeoBeats – agent instructions

## What this repo is
- `frontend/` – the **only** mobile app: Expo (SDK 54) + expo-router, React Native 0.81.
  Android package / iOS bundle id: `live.geobeats.app`. Purple theme (`#B026FF` on `#05050A`).
- `backend/` – FastAPI + MongoDB, deployed on Render at `https://geobeats-api-0zag.onrender.com`.
  It also serves the map WebView pages (`/api/mapbox.html`, `/api/map.html`).
- `wear/` – native Kotlin Wear OS (Pixel Watch) companion: globe connecting screen + map. Separate Gradle
  project, not Expo. See `wear/README.md`.
- Do not look for or recreate any other app folder. The old `MusicNavigator*` / `MinimalRN` /
  `MusicNavSimple` React Native projects were deleted on purpose and must not be restored.

## Configuration (never commit secrets)
- Copy `frontend/.env.example` to `frontend/.env` (git-ignored). Expo inlines `EXPO_PUBLIC_*` at bundle time.
  - `EXPO_PUBLIC_BACKEND_URL=https://geobeats-api-0zag.onrender.com`
  - `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` – also returned by `GET /api/maps/key`
  - `EXPO_PUBLIC_MAPBOX_TOKEN` – public `pk.` token; without it the app falls back to the flat Google map
    instead of the 3D Mapbox globe.
- Spotify redirect URI registered with Spotify: `https://geobeats-api-0zag.onrender.com/api/spotify/callback`
- Never put tokens, keys or `.env` contents in commits, docs or chat. Ask the user for a token; do not invent one.
  `scripts/security-secret-scan.py` and the `pr-safety` workflow check for this.

## Building Android locally (Windows)
1. `cd frontend && npm install --legacy-peer-deps` (the lockfile is not in sync with package.json; `npm ci` fails).
2. `npx expo prebuild --platform android --no-install` (the `android/` folder is generated and git-ignored).
3. Write `android/local.properties` with `sdk.dir=C\:\\Users\\<you>\\AppData\\Local\\Android\\Sdk`.
4. Build from a **short path** (e.g. a clone at `C:\gb` or `C:\Projects\Geobeats`, never deep inside OneDrive):
   Windows' 260-char limit breaks the native CMake build otherwise.
5. With the `EXPO_PUBLIC_*` variables set in the environment, run from `android/`:
   `.\gradlew.bat assembleRelease -PreactNativeArchitectures=arm64-v8a`
   Output: `android/app/build/outputs/apk/release/app-release.apk` (debug-signed, for testing).
   Install with `adb install -r` and read logs with `adb logcat -s ReactNativeJS:*`.
6. After changing any `EXPO_PUBLIC_*` value, clear the cached bundle (`android/app/build/generated/assets`,
   `android/app/build/intermediates/assets`, `.metro-cache`) before rebuilding.

## Known issues
- `GET /api/friends…` returned HTTP 500 from Render during the last device test.
- iOS builds go through EAS / the TestFlight workflow (`.github/workflows/testflight.yml`, `frontend/eas.json`).
