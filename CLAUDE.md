# GeoBeats – agent instructions

`main` only holds the overview (`README.md`), project notes (`docs/`) and these rules. The code lives on one branch
per part:

| Branch | What it is |
| --- | --- |
| `android` | Phone app: React Native 0.81 (no Expo), Android only |
| `wearos` | Native Kotlin Wear OS (Pixel Watch) companion |
| `backend` | FastAPI + MongoDB server, deployed on Render from this branch |
| `ios` | Placeholder, no code yet |

## Builds (rules for every branch)

1. **Ask before starting any build.** Never run a build (Gradle `assemble*`, `npm run android`, `expo`/`eas`, an
   APK/AAB build, a Render deploy of new code, etc.) until the user has said yes in chat. Say which branch and which
   build number it would be, and wait. Installing an APK that is already built is not a build.
2. **Number every build.** Each build gets the next whole number, counted per app, and the number is shown in the app:
   - Phone app (`android`): `versionCode` and the `(build N)` in `versionName` in
     `frontend/android/app/build.gradle`. Last numbered build: **107** (version 1.0.1), so the next one is **108**.
   - Watch app (`wearos`): `versionCode` and `versionName = "build N"` in `wear/app/build.gradle.kts`.
     Last numbered build: **30**, so the next one is **31**.
3. Bump the number in the same step as the build the user approved, never for a build that was not approved, and tell
   the user the number when you report the result ("build 106 installed on the phone").
4. If a build fails, keep the number for the retry. Only a build that produced an installable artifact uses it up.
5. Windows path limits: build from a short real folder (a copy of `frontend` at `C:\ga`, of `wear` at `C:\gw`), not a
   `subst` drive and not deep inside the repo. Details are in each branch's `CLAUDE.md`.

## Secrets

Never put tokens, keys or `.env` contents in commits, docs or chat. Ask the user for a token; do not invent one.
