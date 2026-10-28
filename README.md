# GeoBeats – backend

FastAPI + MongoDB server used by the Android, iOS and Wear OS apps. Deployed on Render at
`https://geobeats-api-0zag.onrender.com` from this branch (`backend`).

Other branches: `android`, `ios`, `wearos`. `main` only has the project overview.

## Run locally (Python 3.11+, MongoDB running locally)

```bash
cd backend
python3 -m venv ../.venv && ../.venv/bin/pip install -r requirements.txt
cp .env.example .env     # add Spotify + Google Maps keys
../.venv/bin/python -m uvicorn server:app --host 127.0.0.1 --port 8001
```

## Notes

- It also serves the map WebView pages (`/api/mapbox.html`, `/api/map.html`) used by the Android app.
- Location data (`/api/users/active`, `/api/location/update`, `/api/ws/{user_id}`) requires a Spotify bearer token
  that matches the user id. `/api/debug/state` is closed unless `DEBUG_TOKEN` is set.
- Never commit secrets (`scripts/security-secret-scan.py` and the `pr-safety` workflow check for this).
