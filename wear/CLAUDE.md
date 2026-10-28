# GeoBeats Wear OS (Pixel Watch) – agent guide

## Goal
Native Kotlin + Jetpack Compose watch app that mirrors the phone app's look:
1. **Connecting screen**: purple spinning Mapbox globe, GeoBeats gradient wordmark, pulsing "Connecting to phone…".
2. **Map**, opened automatically once the paired phone is reachable. The watch is standalone: a "Sign in with Spotify" button on the map runs Wear OS Remote Auth (login opens in the phone browser, no GeoBeats phone app needed), then `Publisher.kt` sends location + now-playing to the backend over the same WebSocket the phone uses.
   - one-finger scroll, pinch zoom, double-tap zoom, digital-crown zoom, rotation/pitch off
   - online people: heatmap while zoomed out, avatar bubbles at zoom >= 3.5 (same rule as the phone)
   - tap a person's icon: a song card (Reflective Card style) with their Spotify track, artist and cover; no pill under the icons

Do not add friends, search, listen-along or any other phone feature unless asked.

## Status (read this first)
- The code was written **without an Android SDK and has never been compiled or run.** Job one is getting a green build.
- Likeliest first-sync failures: Mapbox 11.33.0 API names (style DSL, `MapInitOptions` params, `CameraChangedCallback`, annotation imports), AGP 8.9.1 / Kotlin 2.1.21 / Compose BOM 2025.05.01 compatibility, and the `com.mapbox.maps:android-ndk27` artifact name. Fix errors against the real Mapbox docs (https://docs.mapbox.com/android/maps/) rather than guessing.
- The phone app does **not** yet publish anything to the watch (see "Phone side").

## Layout
```
wear/
  settings.gradle.kts, build.gradle.kts, gradle.properties
  app/build.gradle.kts            applicationId live.geobeats.app (must equal the phone app's id)
  app/src/main/AndroidManifest.xml
  app/src/main/res/values/styles.xml   windowSwipeToDismiss=false (map needs every drag)
  app/src/main/kotlin/live/geobeats/wear/
    MainActivity.kt     phases (Connecting -> Map), phone detection, polling, overlays, song card
    GeoBeatsGlobe.kt    the single MapView: globe, spin, gestures, crown zoom, heatmap + avatar annotations
    MapStyle.kt         dark-v11 + globe + purple atmosphere + neon repaint + heatmap (port of backend/server.py /api/mapbox.html)
    PhoneLink.kt        Wearable Data Layer: connected-node check + /geobeats/state reader
    UsersApi.kt         GET {BACKEND_URL}/api/users/active (public, no auth)
    AvatarCache.kt      draws avatar bubbles (photo + purple neon ring) from profile images
    Neon.kt             palette
```
The phone app lives on the `android` branch (`frontend/`, React Native 0.81, no Expo). Its design is the source of truth:
`../frontend/app/index.tsx` (login/hero), `../frontend/app/map.tsx`, `../backend/server.py` (`/api/mapbox.html`, palette ~line 3009, fog ~3147, heatmap ~3158).

## Design rules
- Palette: void `#05050A`, purple `#B026FF`, cyan `#00E5FF`, magenta `#FF00AA`, pink `#FF66E0`. Wordmark gradient magenta -> blue -> cyan.
- Globe atmosphere is purple on the watch (phone is blue `rgb(36, 92, 223)`); one value in `MapStyle.kt` (`highColor`).
- Round screen: keep text inside the inner circle; sizes are small (10-22 sp).
- Spin: -6 deg longitude every 1.5 s, only while idle and zoom <= 3; first touch stops it for good (matches the phone).

## Config (never commit secrets)
`wear/local.properties` (git-ignored) or environment variables, same names as `frontend/.env`:
```
sdk.dir=C\:\\Users\\<you>\\AppData\\Local\\Android\\Sdk
MAPBOX_TOKEN=pk.xxxxx        # public token only; ask the user, never invent one
BACKEND_URL=https://geobeats-api-0zag.onrender.com
```
Both values are read in `app/build.gradle.kts` into `BuildConfig`. Never put tokens in commits, docs or chat.
Windows: clone to a short path (e.g. `C:\gb`).

## Build and run
- Open `wear/` in Android Studio (creates the Gradle wrapper), or from `wear/`: `gradlew assembleDebug`.
- Test on a **Wear OS emulator** (Pixel Watch, API 34+), then a real Pixel Watch (Wireless debugging).
- Logs: `adb logcat | findstr /i geobeats` (or filter by package `live.geobeats.app`).
- Backend is on Render and may take 30-60 s to wake; `UsersApi` already uses long timeouts and retries every 10 s.

## Phone -> watch contract
The watch reads one Wearable Data Layer item:

| | |
|---|---|
| path | `/geobeats/state` |
| strings | `user_id`, `display_name`, `track_name`, `artist`, `album_cover` (URL) |
| bool | `is_playing` |
| doubles | `lat`, `lng` (optional) |

"Connected" on the watch means `NodeClient.connectedNodes` is non-empty; it does not require the phone app to be running.

## Next tasks (in order)
1. **Green build + emulator run.** Fix compile errors, confirm: globe shows and spins, overlay fades after >= 2.5 s, map scrolls/pinches, heatmap and avatars appear when users exist (can fake a user list temporarily, remove afterwards).
2. **Phone side bridge** (so music data actually arrives). In `../frontend`:
   - add a small local Expo native module (Kotlin) or config plugin that adds `com.google.android.gms:play-services-wearable` and exposes `publishState({...})` calling `Wearable.getDataClient(ctx).putDataItem(PutDataMapRequest.create("/geobeats/state")...asPutDataRequest().setUrgent())`
   - call it from the map screen when the current track / play state / location changes (and on app foreground)
   - requires a development build (`expo prebuild` + local Gradle build, **not Expo Go**); follow the Android steps in `../CLAUDE.md`
   - the phone and watch must share `applicationId` `live.geobeats.app` and be signed with the same key for release builds
3. Test on a real Pixel Watch paired to the phone: auto-connect, song card on icon tap, crown zoom, pinch.
4. Polish only after the above works: battery (stop polling when screen is off is already handled by lifecycle), tile/complication, tapping an avatar to show name and track.

## Rules
- Keep changes inside `wear/` unless the task is the phone bridge (task 2).
- Do not touch the phone app's visual design.
- No secrets in git; `scripts/security-secret-scan.py` and the `pr-safety` workflow check for this.
- Do not recreate the old `MusicNavigator*` / `MinimalRN` / `MusicNavSimple` projects.
- Work on branch `wearos` (feature branches off it are fine); `main` only holds the overview.
