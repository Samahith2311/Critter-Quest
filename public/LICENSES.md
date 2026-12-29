# Licences and credits

## Our own work

Everything you see and hear in this game was made for it:

- **Creatures, people, maps and every 3D model:** built from simple shapes in code (`src/three/`). No model files are downloaded. `public/models/` is empty apart from its README.
- **Pictures:** the favicon, the home-screen icons (`favicon-32.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-192.png`, `icon-maskable-512.png`, `apple-touch-icon.png`), the three starter pictures on the landing page (`starters/`) and the link-preview picture (`og-image.png`) are renders of our own 3D models. `scripts/render-icons.mjs` makes the icons again from the models.
- **Music, creature cries and sound effects:** generated while you play with the Web Audio API (`src/audio/`). There are no audio files.
- **Fonts:** none are downloaded; the game uses the fonts already on your device.
- **Names and text:** all creature, move, item, place, badge, quest and character names and all dialogue are original: 27 creatures, 40 moves, 7 items, 3 towns, 3 routes, 3 Trial Halls, 3 badges and 6 side quests.

## Third-party assets

None. If you add a `.glb` model to `public/models/`, record its source and licence here. Only CC0 or a similarly permissive licence is allowed.

## Software in the built game

The built site contains one library:

### three.js 0.187.0 (MIT)

```
The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

## Tools used to build and test (not part of the built site)

| Tool | Version | Licence |
| --- | --- | --- |
| Vite | 8.4.1 | MIT |
| TypeScript | 7.0.2 | Apache-2.0 |
| Vitest | 5.1.2 | MIT |
| happy-dom | 21.0.4 | MIT |
| Playwright Test | 1.65.2 | Apache-2.0 |
| @types/three | 0.187.0 | MIT |
