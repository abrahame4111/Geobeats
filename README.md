# GeoBeats – Android

Android app (React Native 0.81, no Expo): friends on a live map and what each is listening to on Spotify.
Package: `live.geobeats.app`.

Other branches: `backend` (server), `wearos` (watch app), `ios` (placeholder). `main` only has the project overview.

## Build and run

Requirements: Node 20+, JDK 17, Android SDK (platform 36, build-tools 36.0.0), a device with USB debugging or an
emulator. The app talks to the backend at `https://geobeats-api-0zag.onrender.com` by default.

```bash
cd frontend
npm install --legacy-peer-deps
cp .env.example .env     # set BACKEND_URL, MAPBOX_TOKEN, GOOGLE_MAPS_API_KEY
npm start                # Metro
npm run android          # build + install a debug build on the connected device
```

To run against a local backend (see the `backend` branch) on a USB device or emulator:

```bash
adb reverse tcp:8081 tcp:8081   # Metro
adb reverse tcp:8001 tcp:8001   # backend
```

## Layout

```
frontend/App.tsx   navigation (Login, AuthSuccess, Map)
frontend/src/      screens, components and API client
frontend/android/  native Android project
frontend/assets/   icons and store assets
```
