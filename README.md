# Samahith

A colourful low-poly 3D monster-catching adventure. It runs in desktop and mobile browsers, fills the window, and is built for a laptop first. The menus, dialogue and battle screens are HTML over the 3D canvas, so they work with the keyboard, the mouse and a finger.

Pick a starter, explore Mosswick and Fernway Route, catch creatures, beat the Keepers and win the Gale Badge at the Trial Hall.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move / pick | Arrow keys or WASD | On-screen d-pad |
| Confirm, talk | Z or Enter | A |
| Cancel, open the menu | X or Esc | B |
| Mute / fullscreen / frame rate | M / F / P (or the buttons at the top right) | Buttons at the top right |

The menu (X) has your team, bag, storage, the Field Guide, Save and Settings. The game keeps one save in your browser (`localStorage`); the title screen offers Continue when it finds one. The buttons at the top right set the volume, graphics quality (HQ has shadows, LQ does not) and animation speed (1x or 2x); Settings in the menu sets the same things.

## Run it

You need Node.js 22 or newer.

```
npm install
npm run dev        # play at the address Vite prints
npm test           # unit and DOM tests (Vitest, happy-dom)
npm run test:e2e   # builds the game and plays it once in Chrome (Playwright; needs Google Chrome installed)
npm run build      # type-check and build into dist/
npm run preview    # serve the production build
```

For link previews on social sites, build with the site's address so the preview picture has a full URL, for example `SITE_URL=https://your-game.vercel.app npm run build` (on Vercel, add `SITE_URL` as an environment variable).

The page can be added to a phone's home screen. It plays in portrait and landscape (landscape gives a bigger view), with on-screen buttons on touch screens. Graphics quality drops to Low by itself if the game runs slowly, and you can switch it back in Settings. If the browser blocks storage (some private modes do), the game says so and you can still play; only saving is off. The creature pictures on the landing page are in `public/starters/`; they are renders of our own 3D models. During development, open `/?gallery` to look at every creature model and animation.

## Deploying on Vercel

1. In Vercel, choose **Add New → Project** and import the GitHub repository.
2. Use these settings:
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Under **Environment Variables**, add `SITE_URL` with the site's final https address, without a slash at the end (for example `https://your-game.vercel.app`, or your own domain). The link-preview picture needs it to have a full address.
4. Deploy. If the address changes later (a custom domain, say), update `SITE_URL` and redeploy so link previews point to the right place.

The game is a static site: no server code or other environment variables are needed.

## Your own creature models

Drop `<id>.glb` files into `public/models/` and the game uses them instead of the models built in code; any missing file falls back to the built one. See `public/models/README.md`.

## Built with

Three.js, TypeScript, Vite and Vitest. Game rules live in `src/logic/` (pure, unit-tested); the 3D world, battle, evolution and showcase stage are in `src/three/`; the HTML screens are in `src/three/screens/`; creatures, moves, types, items and maps are JSON in `src/data/`. See `PLAN.md` for the design.

## Credits

Design, code, creatures, models, music, sound and text: made for this game. Built with [three.js](https://threejs.org) (MIT). See [`public/LICENSES.md`](public/LICENSES.md) for every licence.

## Originality

All creatures, names, models, music, sound effects, maps and text in this game are original. The models are built from simple shapes in code and the sound is generated with Web Audio, so there are no borrowed model, image or audio files.
