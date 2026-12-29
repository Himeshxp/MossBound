# Stompwood

Stompwood is a pixel-art side-scrolling adventure platformer built with Phaser and vanilla JavaScript.

## Run locally

Install the free development dependency and start the local server.

```powershell
npm install
npm start
```

Open `http://127.0.0.1:5500` in a browser.

Development uses the individual scripts. Run `npm run build` to generate the
production site in `dist`. Web and Android builds wrap the game in a private
scope and minify the scripts without source maps. This discourages casual
console edits. Guest saves still belong to the local device and are editable.
Never grant cloud progress based on a guest save.

## Local files

Browser checks save screenshots in `test-results/screenshots/`. Archived screenshots and downloaded asset packs stay in `local-archive/`. Both folders are ignored by Git.

## Controls

- Move with A/D or the arrow keys
- Jump with Space, W, or Up
- Run with Shift
- Use doors and treasure with E
- Fire with the left mouse button or the touch fire control
- Pause with P or Escape
- Toggle fullscreen with F

The Options screen includes sound and music volume, auto-fire, Lite rendering, FPS display, fullscreen, and control help.

## Test

```powershell
npm test
```

The test suite covers gameplay simulation, stage traversal, shop persistence, weapons, revival, desktop browser flows, and mobile touch input.

## Project layout

- `index.html` is the browser entry point
- `game.js` contains the Phaser runtime and core physics
- `adventure.js` contains stage interactions and menus
- `run.js` contains progression, shop, difficulty, and result screens
- `weapons.js` contains weapon combat and upgrades
- `levels.js` contains the handcrafted stage routes
- `art.js`, `scenery.js`, and `realms.js` contain original pixel-art rendering
- `sound_effects/` contains the game audio assets
- `art/` contains the licensed pixel-art reference and source assets

## Optional Google cloud saves

Android uses Credential Manager with the existing web client as the ID token
audience. The Android OAuth registration
`89421679257-t5pro426okaeef69p7fmi6ncp7us2k10.apps.googleusercontent.com`
is selected by Google using package `app.stompwood.game` and the release
certificate. Keep the original signing key private. Build from the game root
with `./android-shell/build.ps1` using JDK 17, Gradle 8.9, Android SDK 35 and
the original local signing files. Deploy the API supporting the Android origin
before distributing the APK.

Import the game repository into Vercel as Other. vercel.json builds dist and
/api/account runs on the server. Connect Neon Postgres with DATABASE_URL in the
production environment. The first connection creates the save table.
Register the exact production origin with the existing Google web client,
plus http://127.0.0.1:5500 for local testing. No Google secret is needed.
The host defaults to stompwood.vercel.app. Vercel's VERCEL_PROJECT_PRODUCTION_URL
overrides it at build time and in the function. If different, also change the
local fallback in account-config.js and the offline help in android-shell/assets.cjs.

Verify existing cloud profiles before retiring any earlier deployment.
Guest browser saves stay at the original website address.

Production accounts start fresh and keep guest progress separate. Returning accounts
load their saved progress. Local tests use a separate database namespace
so the debug grant stays out of live saves. Device controls and audio stay
on the device. Sign out to return to the guest, or sign in again after a
reload or token expiration. Check Profile for SAVED before switching devices.
The cloud stores progress under the verified Google subject. Google credentials
stay in memory. The server isolates accounts and rejects stale writes. It replays
transactions at server prices, derives hero XP from accepted events and validates
outfits, badges, and campaign progression. Coin and XP awards have server-time
limits. The server still relies on client observations of gameplay.

Run npm run test:account for the simulated two-browser check. For the live
check, use the same Google account on two browsers at the same origin.
