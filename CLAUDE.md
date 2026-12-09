# GeoBeats Android – agent instructions

## What this branch is
- `frontend/` – the phone app: plain React Native 0.81 (RN CLI, **no Expo**), Android only.
  Package: `live.geobeats.app`. Purple theme (`#B026FF` on `#05050A`). Entry: `index.js` -> `App.tsx`
  (react-navigation stack: Login, AuthSuccess, Map); screens in `src/screens`. Native project in `frontend/android`.
- Other branches: `backend` (FastAPI on Render, deploys from that branch), `wearos` (Kotlin Wear OS), `ios`
  (placeholder), `main` (overview only).
- Do not recreate the old `MusicNavigator*` / `MinimalRN` / `MusicNavSimple` projects. Do not add `expo*` packages back.

## Features
- Live map: friends and listeners as pins with their current song (Mapbox 3D globe, flat Google map fallback).
- Listen along: start someone's song on your Spotify in sync (App Remote SDK, Web API fallback), with emoji reactions.
- Search songs and people; friends and requests.
- Song Radar: record a few seconds of audio to identify a song (`GeoBeatsRecorder` module).
- Group grid: watch-style honeycomb grid of a cluster of listeners.
- Private mode: the ghost toggle in the top bar hides your location and song.
- **Radio stations**: create a station (`CreateStation`: name, description, genre, colour; up to 5 per user), then
  run it from the live `Studio` (stream title, song queue with auto-advance, now playing, skip or talk break, live
  chat, end stream). Others browse `Radio` (live now, all stations) and tune in on `Station`: the host's track starts
  on their Spotify at the matching position and they can chat. The map's mic button is the Go live button: solid
  red while your station streams, tap opens the studio (or station creation), long-press opens the Radio list.
  Audio is each listener's own Spotify synced by the backend, not an audio stream (`src/api.ts` `radio.*`; backend
  `radio.py` on the `backend` branch, endpoints under `/api/radio`).

## Configuration (never commit secrets)
- Copy `frontend/.env.example` to `frontend/.env` (git-ignored). `babel.config.js` inlines these into the bundle
  as `process.env.<NAME>`:
  - `BACKEND_URL=https://geobeats-api-0zag.onrender.com`
  - `GOOGLE_MAPS_API_KEY` – also returned by `GET /api/maps/key`
  - `MAPBOX_TOKEN` – public `pk.` token; without it the app falls back to the flat Google map
    instead of the 3D Mapbox globe.
  - `SPOTIFY_CLIENT_ID` – public Spotify app id for the App Remote SDK (`SpotifyRemoteModule.kt`, libs in
    `frontend/android/app/libs`). The Spotify dashboard needs package `live.geobeats.app`, the signing SHA-1 and the
    redirect URI `geobeats://spotify-remote`; the one-time "allow GeoBeats" step must start from GeoBeats on screen.
- Spotify login returns to the app through the deep link `geobeats://auth-success`.
- Backend location endpoints need the user's Spotify bearer token; the app sends it (see `src/api.ts`, `MapScreen`).
- Never put tokens, keys or `.env` contents in commits, docs or chat. Ask the user for a token; do not invent one.
  `scripts/security-secret-scan.py` and the `pr-safety` workflow check for this.

## Building Android locally (Windows)
1. `cd frontend && npm install --legacy-peer-deps`.
2. Write `android/local.properties` with `sdk.dir=C\:\\Users\\<you>\\AppData\\Local\\Android\\Sdk` (git-ignored).
3. Build from a **real short path** (e.g. copy `frontend` to `C:\ga`; a `subst` drive breaks Metro, and deep paths
   break the native CMake build via Windows' 260-char limit).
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
- There is no iOS project (it went through Expo/EAS and was removed with Expo).

## Builds
Ask the user before starting any build, and number every build (next phone build: **130**; `versionCode` in `frontend/android/app/build.gradle`). Full rules: `CLAUDE.md` on the `main` branch.
- The release APK keeps only `arm64-v8a` and stores native libs compressed (13 MB instead of 48 MB), so it fits under the 30 MB file-send limit and installs on any current phone (e.g. Pixel 6).
