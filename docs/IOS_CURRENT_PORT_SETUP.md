# Current iOS port: release configuration

The current iOS port is based on the Android build-127 React Native source. It
uses the same public build-time values as Android. Copy
`frontend/.env.ios.example` to `frontend/.env` for local development; never
commit the resulting file.

For a TestFlight build, set these GitHub repository values or the matching EAS
environment values before running the release workflow:

- `BACKEND_URL`: the production `https://...onrender.com` origin, no `/api`
  suffix.
- `GOOGLE_MAPS_API_KEY`: restricted to the iOS bundle id.
- `MAPBOX_TOKEN`: the public `pk.` token.
- `SPOTIFY_CLIENT_ID`: the public client id from the same Spotify Developer app
  whose client secret is configured on the production backend.

In that Spotify Developer app, register:

- iOS bundle id: `com.leounib.geobeats`
- App Remote redirect URI: `geobeats://spotify-remote`
- the backend OAuth callback URL used by the live service

If the Spotify app is in Development Mode, add every person testing GeoBeats
as a dashboard user. The Spotify client secret remains backend-only.
