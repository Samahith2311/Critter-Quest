# Plan

Each phase ends with: `npm test`, `npm run build`, play-test steps, and a wait for the user's OK.

## Layout

- `src/logic/`: pure TypeScript with no browser or 3D imports (battle, catch, XP, party, save). Unit-tested.
- `src/three/`: the 3D world, battle, evolution and showcase stage; `src/three/screens/`: the HTML screens (title, starter, menus, shop, settings, ending).
- `src/title.ts`: the game title, written nowhere else in the game (it will be renamed before launch).
- `src/data/*.json`: creatures, moves, types, items, maps.
- `src/palette.ts`, `src/audio/`: shared colours (type colours, UI colours) and sound made with Web Audio oscillators. Models are built in code and can be replaced by `.glb` files in `public/models/`; the only binary files are the home-screen icons and the three starter pictures on the landing page (`public/starters/`).

## Design

- **Types:** Ember, Brine, Moss, Gale. Ember beats Moss, Moss beats Brine, Brine beats Ember and Gale, Gale beats Moss.
- **Creatures (9):** three starters (Ember, Brine, Moss) that each evolve once (6), one two-stage Gale line (2), and one rare single-stage creature (1).
- **Moves:** 16, four per type, each with an accuracy and a limited number of uses. Stronger moves miss more often and run out sooner. A creature with no uses left on any move gets Tired Swat, a weak untyped fallback (not one of the 16).
- **Stats:** HP, Attack, Defense, Speed.
- **In-game terms:** Keeper (opposing tamer), Field Guide (encyclopedia), Rest House (healing), Trial Hall (gym), Snare (catching item).
- **Choices the spec leaves open:** same-type bonus 1.5, critical chance 1/16, damage rounded down with a minimum of 1, level evolution, XP needed = level³.
- **Battle choices:** a missed move still spends a use. Full healing (Rest House, or after a lost battle) restores HP and uses; tonics restore HP only. Switching, items and running happen before the foe's move. Escape chance is 0.75 × your Speed / foe Speed, kept between 0.25 and 1. The foe picks its strongest move against you 80% of the time and a random one otherwise.
- **Collection choices:** the starter begins at level 5; the route has levels 3-5 (the rare creature 6-7). XP for a win is the foe's `xpYield` × level / 4, split equally (rounded down, at least 1) between your creatures that took part in the fight and are still standing; catching gives none. Starters evolve at 12, the Gale line at 11. A creature with four moves that can learn a fifth asks the player which move to forget, or to skip the new one (after the battle messages). The player starts with 5 Snares, 3 Tonics, 1 Big Tonic and 100 coins. A full party of 6 sends catches to storage. X/B in the overworld opens Team (reorder the lead), Deposit, Withdraw and the Field Guide.
- **Save:** one slot in `localStorage`, versioned and validated on load. It keeps the team, storage, move uses, bag, coins, Field Guide, position, badge and beaten Keepers. Stats are rebuilt from the species data; a save that fails any check is ignored, except that Keepers, items, creatures and moves that no longer exist are dropped one by one so the rest still loads. The save has a version number; a newer version than the game knows is refused. Saved from the menu (SAVE); the title screen offers CONTINUE when a valid save exists.
- **World loop choices:** talk to a Keeper to battle (no sight lines); a Keeper has a team, a prize in coins and, for the Trial Hall leader, the Gale Badge. No running from or catching in a Keeper battle. A beaten Keeper stays beaten. Keepers send out their next creature without attacking that turn. Beating the leader shows the ending once, then play continues. The Rest House nurse heals for free; the shop sells Snares (15), Tonics (20) and Big Tonics (50), up to 99 of each.

## Phases

1. **Setup and title screen:** Vite + TypeScript + Phaser 4 + Vitest, 160x144 canvas with integer scaling, palette, pixel font, input mapping (keys and touch buttons), title screen with a jingle.
2. **Overworld:** JSON maps for town, route and gym; 16px grid movement, collisions, camera, doors, signs, NPC dialogue, tall-grass encounter trigger.
3. **Battles:** turn-based, max 4 moves, speed order, HP bars, type chart, enemy AI, switch, items, run. Tests for damage, turn order and type chart.
4. **Collection (done):** starter choice, catching, party of 6, storage, XP, levels, new moves, evolution, Field Guide. Tests for catching and XP.
5. **World loop (done):** Keepers, Trial Hall leader and badge, shop, Rest House, pause menu, save/load, ending screen. Tests for save.
6. **Finish (done):** rename to Samahith, smooth HP bars, phone support (no scroll or zoom, manifest, icons, sound pauses when hidden), text-fit check, originality check, README, Phaser in its own chunk. Launch is deploying `dist` (see `CLAUDE.md`).

## Colour upgrade (branch `color-upgrade`)

- **Look:** full colour instead of four shades. The logical screen stays 160x144 with integer scaling. UI colours are `PALETTE`; art uses the named colours and per-type ramps in `src/art/palette.ts`. Each area has a colour theme (town, route, hall, Rest House, shop) with its own tiles and battle backdrop.
- **Creatures:** drawn at 48x48 with a front and a back view, shown at 48x48 on screen. Each has its own colour scheme and silhouette plus a type-coloured accent. `public/art/creatures/<id>-front.png` and `-back.png` replace the drawn art when present.
- **Site:** a landing page (name, Play, controls) in `index.html`; the game loads when Play is pressed and fills the window at the largest whole-number zoom. Volume, mute (M) and fullscreen (F) buttons. Touch controls show only on touch devices.
- **Animation:** battle intro, attack effects in the move's type colour, faint, smooth HP bars and an evolution scene after the battle. Battle messages carry an `fx` field so the logic stays free of Phaser.
- **Unchanged:** battle, catching, XP, shop and save logic, the data files and the save format.

## 3D upgrade (branch `3d-upgrade`, from `color-upgrade`)

Goal: a colourful low-poly 3D browser game with HTML/CSS screens. Rules, data, saves and their tests do not change; only drawing and screens do. The landing page, volume/mute/fullscreen controls, type colours, area themes, the hero look (teal cap, orange jacket) and the battle-message `fx` hints stay.

- **Tech:** Three.js (WebGL), loaded only when Play is pressed. One 3D unit is one map tile; tile (x, y) is at world (x, 0, y). `src/three/` holds the layout (pure, tested), map builder, people, world controller, overlay and quality setting.
- **Stage 1 (done):** Three.js foundation and the 3D overworld: town, route, Rest House, shop and hall as 3D maps (extruded from `maps.json`), movement, 45 degree follow camera, doors, signs, NPC dialogue in an HTML overlay, grass encounters, Keepers, the nurse and the clerk. Battles, menus, the shop and the title still use the old Phaser screens, which show on top of the 3D canvas and hand back to it (`src/bridge.ts`).
- **Stage 2 (done):** nine low-poly creature models with idle, attack, hit, faint, evolve, emerge and send-out animations and `.glb` loading from `public/models/` (dev-only gallery at `/?gallery`); then the 3D battle (`src/three/battle3d.ts`): meadow and Trial Hall arenas, two platforms, camera shots, type-coloured effects driven by the `fx` hints, damage numbers, HP and XP bars, Snare throw, Keeper figure, forget-a-move choice, and an evolution scene. All battle menus are HTML (`src/three/battleui.ts`). The Phaser battle and evolution scenes are removed.
- **Stage 3 (done):** title (New Game / Continue over a 3D meadow with the starters), starter choice (the three models rotating), pause menu, Team (3D model, level, HP, XP, moves and uses), Storage, Field Guide (3D model when caught, silhouette otherwise), Bag, Save, Settings (volume, sound, graphics, animation speed), Shop and the ending (credits over the party and the hero) are HTML screens (`src/three/screens/`) over a `Showcase` 3D stage (`src/three/showcase.ts`) or the frozen 3D world. Phaser, `src/bridge.ts` and all 2D art code are removed.
- **Stage 4a (done):** look and feel. Overworld life (`src/three/ambient.ts`: rippling water, swaying grass and tree crowns, drifting cloud shade, floating motes; footstep dust, idle people who look around and wave, doors that swing open). A short glow (bloom) on the Snare, catch, level-up and evolution moments in high quality only (`Gfx.glow`). Each of the 16 moves has its own shot, trail and landing (`LOOKS` in `src/three/fx.ts`; the battle `fx` hint now carries the move id), and Keepers throw out their critters. Audio: a synthesised cry per creature and looping songs for the title, town, route, Trial Hall, battle and victory with crossfades (`src/audio/songs.ts` holds the data, `sound.ts` plays it). Performance: low quality has no antialiasing or shadows and draws at three quarters resolution; if the game stays under 30 fps for 5 seconds in high quality it switches to low once and says so.
- **Stage 4b (done):** phones: the HTML screens and the battle screen size themselves by the game area (container queries), so they fit at 390x800 portrait and 800x390 landscape between the touch pads; a stacked battle layout on small areas; a turn-sideways hint in portrait; no text selection or long-press menu over the game. Robustness: a message when WebGL 2 is missing, a note while a lost WebGL context comes back, a warning when saving is blocked and a clear message when storage is full; key presses are queued (one per frame, in order); no audio exists before the first click, tap or key. Saves are unchanged (version 1), with a hand-written first-release save in the tests. Tests: DOM tests with happy-dom for the shop, storage, save and settings screens, and a Playwright smoke test (`npm run test:e2e`) that plays the production build. Production: dev hooks are dev-only and absent from `dist`, link-preview meta tags with a picture of our starters (`SITE_URL` makes its address absolute), licences in `public/LICENSES.md`.
