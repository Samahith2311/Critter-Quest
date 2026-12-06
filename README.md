# Samahith

A monster-catching adventure in the style of old handheld RPGs. It runs in desktop and mobile browsers. The game screen is 160x144 pixels, scaled up by whole numbers so it stays sharp.

Pick a starter, explore Mosswick and Fernway Route, catch creatures, beat the Keepers and win the Gale Badge at the Trial Hall.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move / pick | Arrow keys or WASD | On-screen d-pad |
| Confirm, talk | Z or Enter | A |
| Cancel, open the menu | X or Esc | B |
| Mute / fullscreen | M / F (or the buttons at the top right) | Buttons at the top right |

The menu (X) has your team, bag, storage, the Field Guide and SAVE. The game keeps one save in your browser (`localStorage`); the title screen offers CONTINUE when it finds one.

## Run it

You need Node.js 22 or newer.

```
npm install
npm run dev        # play at the address Vite prints
npm test           # unit tests
npm run build      # type-check and build into dist/
npm run preview    # serve the production build
```

The page can be added to a phone's home screen. The icons in `public/` are made from the first starter's drawing; see `scripts/make-icons.test.ts`.

## Your own creature art

Drop `<id>-front.png` and `<id>-back.png` files into `public/art/creatures/` and the game uses them instead of the drawn art; any missing file falls back to the drawn one. See `public/art/README.md` for the names and sizes.

## Built with

Phaser 4, TypeScript, Vite and Vitest. Game rules live in `src/logic/` (no Phaser, unit-tested); scenes are in `src/scenes/`; creatures, moves, types, items and maps are JSON in `src/data/`. See `PLAN.md` for the design.

## Originality

All creatures, names, pixel art, music, sound effects, maps and text in this game are original. The art is drawn by code and the sound is generated with Web Audio, so there are no borrowed image or audio files.
