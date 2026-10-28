# Geobeats

Android app (React Native 0.81, no Expo): friends on a live map and what each is listening to on Spotify.

Package: `live.geobeats.app`. `backend/` is the previous FastAPI + MongoDB backend, included temporarily for local testing while the backend is rebuilt.

## Local testing

### 1. Backend (Python 3.11+, MongoDB running locally)

```bash
cd backend
python3 -m venv ../.venv && ../.venv/bin/pip install -r requirements.txt
cp .env.example .env     # add Spotify + Google Maps keys
../.venv/bin/python -m uvicorn server:app --host 127.0.0.1 --port 8001
```

### 2. App

Requirements: Node 20+, JDK 17, Android SDK (platform 36, build-tools 36.0.0), a device with USB debugging or an emulator.

```bash
cd frontend
npm install --legacy-peer-deps
cp .env.example .env     # set BACKEND_URL, MAPBOX_TOKEN, GOOGLE_MAPS_API_KEY
npm start                # Metro
npm run android          # build + install a debug build on the connected device
```

USB device or emulator against a local backend:

```bash
adb reverse tcp:8081 tcp:8081   # Metro
adb reverse tcp:8001 tcp:8001   # backend
```

## Layout

```
backend/           FastAPI API + WebSocket (temporary)
frontend/App.tsx   navigation (Login, AuthSuccess, Map)
frontend/src/      screens, components and API client
frontend/android/  native Android project
frontend/assets/   icons and store assets
wear/              native Kotlin Wear OS companion
```
