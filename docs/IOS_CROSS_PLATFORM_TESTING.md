# iOS cross-platform MVP

This branch restores the prior Expo client as the iOS starting point. It is a
separate client from the Android branch, but both clients must use the same
production backend and WebSocket protocol.

## Current baseline

- Spotify OAuth opens through `/api/auth/login` and returns to
  `geobeats://auth-success`.
- The API, active-user poll, REST location fallback, and WebSocket all target
  `EXPO_PUBLIC_BACKEND_URL` (production defaults to the Render backend).
- Presence requests and sockets send the Spotify bearer token expected by the
  backend.
- Map, friends, session join/leave, and host-sync state are restored from the
  prior mobile client.

## Remaining native playback work

The iOS client uses an Expo-native bridge to Spotify App Remote. On its first
listen-along action, the user approves native playback control in Spotify; the
bridge then starts, pauses, and seeks the installed Spotify app directly.

Before a device test, add this exact redirect URI to the existing Spotify
Developer Dashboard application and enable its iOS SDK integration:

```text
geobeats://spotify-remote
```

The iPhone must have the Spotify app installed and signed in. Spotify Premium
is required for reliable on-demand track playback.

## Test order

1. Create an iOS development/TestFlight build with the production backend URL.
2. Sign in on one Android device and one iPhone with two Spotify Premium test
   accounts.
3. Confirm both devices appear on the map and update location/track state.
4. From each device, join the other user's session and confirm session state
   changes on both devices.
5. With Spotify open on the iPhone, confirm host play/pause/track changes
   reach the listener. Record failures separately as discovery, session, or
   native playback failures.

Run the lightweight source guardrails before a native build:

```bash
cd frontend
npm run test:ios-contract
```

## TestFlight workflow

The **TestFlight build** GitHub Action is manual-only. Run it from the branch
you want to build, choose the `production` profile, and it will validate the
client before queuing EAS and TestFlight submission. It requires the existing
repository `EXPO_TOKEN` secret. `IOSBUNDLEID` is optional; when present, it is
applied only to the CI build and never written back to the repository.
