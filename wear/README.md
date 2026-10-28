# GeoBeats for Wear OS (Pixel Watch)

Native Kotlin + Jetpack Compose watch app. Not part of the Expo project: React Native can't target Wear OS.

## What it does
1. **Connecting screen** – the purple spinning Mapbox globe with the GeoBeats wordmark and a pulsing "Connecting to phone…".
2. **Map** – opens by itself once the paired phone is reachable (min 2.5 s). No login: the watch uses the phone's session.
   - one-finger scroll, pinch zoom, double-tap zoom, **digital crown zoom**
   - online people: heatmap at globe scale, avatar bubbles once zoomed in (same rule as the phone: zoom ≥ 3.5)
   - tap a person's icon: a song card with their Spotify track, artist and cover

If no phone is found for 12 s, the screen says so and a tap opens the map anyway (online people still load directly from the backend).

## Setup
1. Open the `wear/` folder in Android Studio (it creates the Gradle wrapper on first sync).
2. Create `wear/local.properties` (git-ignored):
   ```
   sdk.dir=<your Android SDK path>
   MAPBOX_TOKEN=pk.xxxxx
   BACKEND_URL=https://geobeats-api-0zag.onrender.com
   ```
   The same variable names as `frontend/.env`. Environment variables work too. Use the public `pk.` token only.
3. Create a **Wear OS emulator** (Pixel Watch, API 34+) or pair a real Pixel Watch (Developer options → Wireless debugging), then run the `app` configuration.

`applicationId` is `live.geobeats.app`, identical to the phone app, which is what lets the Wearable Data Layer connect them.

## Phone → watch contract
The watch reads one Data Layer item. The phone app must write it (not implemented yet; see below).

| | |
|---|---|
| path | `/geobeats/state` |
| strings | `user_id`, `display_name`, `track_name`, `artist`, `album_cover` (URL) |
| bool | `is_playing` |
| doubles | `lat`, `lng` (optional) |

Without this item the watch still works; it just shows no track for you.

## Not done / needs checking
- **Never compiled or run.** It was written without an Android SDK. Expect small API/version fixes on first sync (Mapbox 11.33.0, AGP 8.9.1, Kotlin 2.1.21, Compose BOM 2025.05.01).
- **Phone side:** the Expo app has no native code that writes `/geobeats/state` yet. It needs a small native Android module or Expo config plugin using `DataClient.putDataItem`.
- Atmosphere is purple; the phone's is blue. One value in `MapStyle.kt` (`highColor`).
- Crown zoom and pinch need testing on a real watch.
