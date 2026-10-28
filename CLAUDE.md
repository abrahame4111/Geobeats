# GeoBeats – agent instructions

## What this repo is
- `frontend/` – the **only** phone app: plain React Native 0.81 (RN CLI, **no Expo**), Android only.
  Package: `live.geobeats.app`. Purple theme (`#B026FF` on `#05050A`). Entry: `index.js` -> `App.tsx`
  (react-navigation stack: Login, AuthSuccess, Map); screens in `src/screens`. Native project in `frontend/android`.
- `backend/` – FastAPI + MongoDB, deployed on Render at `https://geobeats-api-0zag.onrender.com`.
  It also serves the map WebView pages (`/api/mapbox.html`, `/api/map.html`).
- `wear/` – native Kotlin Wear OS (Pixel Watch) companion: globe connecting screen + map. Separate Gradle
  project. See `wear/README.md`.
- Do not look for or recreate any other app folder. The old `MusicNavigator*` / `MinimalRN` /
  `MusicNavSimple` React Native projects were deleted on purpose and must not be restored.
- Expo was removed on purpose; do not add `expo*` packages back.

## Configuration (never commit secrets)
- Copy `frontend/.env.example` to `frontend/.env` (git-ignored). `babel.config.js` inlines these into the bundle
  as `process.env.<NAME>`:
  - `BACKEND_URL=https://geobeats-api-0zag.onrender.com`
  - `GOOGLE_MAPS_API_KEY` – also returned by `GET /api/maps/key`
  - `MAPBOX_TOKEN` – public `pk.` token; without it the app falls back to the flat Google map
    instead of the 3D Mapbox globe.
- Spotify redirect URI registered with Spotify: `https://geobeats-api-0zag.onrender.com/api/spotify/callback`;
  the app's own deep link back from login is `geobeats://auth-success`.
- Never put tokens, keys or `.env` contents in commits, docs or chat. Ask the user for a token; do not invent one.
  `scripts/security-secret-scan.py` and the `pr-safety` workflow check for this.

## Building Android locally (Windows)
1. `cd frontend && npm install --legacy-peer-deps`.
2. Write `android/local.properties` with `sdk.dir=C\:\\Users\\<you>\\AppData\\Local\\Android\\Sdk` (git-ignored).
3. Build from a **short path** (e.g. `subst G: <repo>\frontend`, or a clone at `C:\gb`, never deep inside OneDrive):
   Windows' 260-char limit breaks the native CMake build otherwise.
4. From `android/`: `.\gradlew.bat assembleRelease -PreactNativeArchitectures=arm64-v8a`
   Output: `android/app/build/outputs/apk/release/app-release.apk` (debug-signed, for testing).
   Install with `adb install -r` and read logs with `adb logcat -s ReactNativeJS:*`.
5. After changing `.env`, clear the cached bundle (`android/app/build/generated/assets`,
   `android/app/build/intermediates/assets`, `.metro-cache`) before rebuilding.
- `newArchEnabled=false` (old architecture). Song Radar records through our own `GeoBeatsRecorder` module
  (`android/app/src/main/java/live/geobeats/app/AudioRecorderModule.kt`); `react-native-audio-recorder-player`
  does not compile against RN 0.81.

## Known issues
- `GET /api/friends…` returned HTTP 500 from Render during the last device test.
- There is no iOS project any more (it went through Expo/EAS and was removed with Expo).
