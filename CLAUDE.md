# GeoBeats Wear OS – agent instructions

This branch (`wearos`) is only the watch app in `wear/`. Read `wear/CLAUDE.md` first.

- Other branches: `android` (React Native phone app), `backend` (FastAPI, deployed on Render), `ios` (placeholder),
  `main` (overview only).
- The watch talks to the backend at `https://geobeats-api-0zag.onrender.com`; `GET /api/users/active` and the
  WebSocket need the user's Spotify bearer token (the watch sends it after "Sign in with Spotify").
- Config names are `MAPBOX_TOKEN` and `BACKEND_URL` (env or `wear/local.properties`). Never commit tokens.
- Do not recreate the old `MusicNavigator*` / `MinimalRN` / `MusicNavSimple` projects.

## Builds
Ask the user before starting any build, and number every build (next watch build: **38**; `versionCode` in `wear/app/build.gradle.kts`). Full rules: `CLAUDE.md` on the `main` branch.

## Watch facts (Pixel Watch 2)
- **No WebView on the watch.** Anything drawn with a WebView crashes the app on launch; use Compose (see `PixelBlast.kt`, `AsciiGlitchText.kt`, `SongCard.kt`).
- It is 32-bit ARM only (`armeabi-v7a`). The release build keeps just that ABI and uses R8, so the APK is ~14 MB; a debug build with every ABI is 136 MB and takes forever over Wi-Fi. Install `assembleRelease` output (debug-signed).
- Install over wireless adb. If the installed copy was signed with another key, `adb uninstall live.geobeats.app` first (this drops the watch's Spotify sign-in).
