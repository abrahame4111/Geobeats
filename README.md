# GeoBeats

See friends on a live map and what each is listening to on Spotify. Package / bundle id: `live.geobeats.app`.

This branch (`main`) only holds the overview and project notes. The code lives on one branch per part:

| Branch | What it is |
| --- | --- |
| [`android`](../../tree/android) | Phone app: React Native 0.81 (no Expo), Android only |
| [`ios`](../../tree/ios) | Placeholder for a future iOS app (no code yet) |
| [`wearos`](../../tree/wearos) | Native Kotlin Wear OS (Pixel Watch) companion |
| [`backend`](../../tree/backend) | FastAPI + MongoDB server, deployed on Render from this branch |

Backend: `https://geobeats-api-0zag.onrender.com`

## Notes

- `docs/` has project notes (the old Expo iOS/TestFlight handoff is kept there for reference).
- Never commit secrets (tokens, keys, `.env`); each code branch runs a secret scan on pushes and pull requests.
