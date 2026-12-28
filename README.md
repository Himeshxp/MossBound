# Stompwood

Stompwood is a pixel-art side-scrolling adventure platformer built with Phaser and vanilla JavaScript.

## Run locally

Install the free development dependency and start the local server.

```powershell
npm install
npm start
```

Open `http://127.0.0.1:5500` in a browser.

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

Use Profile > Account on https://stompwood.netlify.app or http://127.0.0.1:5500.
Deploy this repository on Netlify before testing either origin. Both use the
account function on the deployed site. The public Web client ID and exact
JavaScript origins are in account-config.js. No client secret is required.
Opening index.html directly supports guest play only.

Production accounts start fresh and keep guest progress separate. Returning accounts
load their saved progress. Local tests use a separate Netlify store
so the debug grant stays out of live saves. Device controls and audio stay
on the device. Sign out to return to the guest, or sign in again after a
reload or token expiration. Check Profile for SAVED before switching devices.
The cloud stores progress under the verified Google subject. Google credentials
stay in memory. The server isolates accounts and rejects stale writes. It replays transactions at server prices and limits gameplay credits by server time. Gameplay events are client observations, not a verified simulation.

Run npm run test:account for the simulated two-browser check. For the live
check, use the same Google account on two browsers at the same origin.
