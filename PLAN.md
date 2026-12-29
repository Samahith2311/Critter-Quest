# Plan

Each phase ends with: `npm test`, `npm run build`, play-test steps, and a wait for the user's OK.

## Layout

- `src/logic/`: pure TypeScript with no browser or 3D imports (battle, catch, XP, party, save). Unit-tested.
- `src/three/`: the 3D world, battle, evolution and showcase stage; `src/three/screens/`: the HTML screens (title, starter, menus, shop, settings, ending).
- `src/title.ts`: the game title, written nowhere else in the game.
- `src/data/*.json`: creatures, moves, types, items, maps.
- `src/palette.ts`, `src/audio/`: shared colours (type colours, UI colours) and sound made with Web Audio oscillators. Models are built in code and can be replaced by `.glb` files in `public/models/`; the only binary files are the home-screen icons and the three starter pictures on the landing page (`public/starters/`).

## Design

- **Types:** Ember, Brine, Moss, Gale. Ember beats Moss, Moss beats Brine, Brine beats Ember and Gale, Gale beats Moss.
- **Creatures (27):** three starters (Ember, Brine, Moss) that each evolve once (6), nine more two-stage lines, two of each type plus a third Gale line (18), and three rare single-stage creatures, Lanterlo, Glimbuoy and Crooklume (3).
- **Moves:** 40, ten per type, each with an accuracy and a limited number of uses. Stronger moves miss more often or run out sooner. Every creature learns the light move of its type (or, for the nine of Expansion 2, the steady one) at level 5, the heavy one at 24, the sure one at 27, the finisher at 30 and the mighty one at 36. A creature with no uses left on any move gets Tired Swat, a weak untyped fallback (not one of the 40).
- **Stats:** HP, Attack, Defense, Speed.
- **In-game terms:** Keeper (opposing tamer), Field Guide (encyclopedia), Rest House (healing), Trial Hall (gym), Snare (catching item).
- **Choices the spec leaves open:** same-type bonus 1.5, critical chance 1/16, damage rounded down with a minimum of 1, level evolution, XP needed = level³.
- **Battle choices:** a missed move still spends a use. Full healing (Rest House, or after a lost battle) restores HP and uses; tonics restore HP only, and Wake Salts wake a fainted creature with half its HP. An item that would not help is not used up and costs no turn. Switching, items and running happen before the foe's move. Escape chance is 0.75 × your Speed / foe Speed, kept between 0.25 and 1. The foe picks its strongest move against you 80% of the time and a random one otherwise.
- **Collection choices:** the starter begins at level 5; the route has levels 3-5 (the rare creature 6-7). XP for a win is the foe's `xpYield` × level / 4, split equally (rounded down, at least 1) between your creatures that took part in the fight and are still standing; catching gives none. Starters evolve at 12, the Gale line at 11. A creature with four moves that can learn a fifth asks the player which move to forget, or to skip the new one (after the battle messages). The player starts with 5 Snares, 3 Tonics, 1 Big Tonic and 100 coins. A full party of 6 sends catches to storage. X/B in the overworld opens Team (reorder the lead), Deposit, Withdraw and the Field Guide.
- **Save:** one slot in `localStorage`, versioned and validated on load. It keeps the team, storage, move uses, bag, coins, Field Guide, position, badges, beaten Keepers, the last Rest House used, visited towns, rematches won, side quests and floats found. Stats are rebuilt from the species data; a save that fails any check is ignored, except that Keepers, items, creatures, moves and badges that no longer exist are dropped one by one so the rest still loads, HP and move uses above today's maximum are lowered to it, and a position that is now blocked moves to the nearest way into that map. The save has a version number; a newer version than the game knows is refused. Saved from the menu (SAVE); the title screen offers CONTINUE when a valid save exists.
- **World loop choices:** talk to a Keeper to battle (no sight lines); a Keeper has a team, a prize in coins and, for a Trial Hall leader, that hall's badge (Gale in Mosswick, Anchor in Driftquay, Anvil in Kilnscar). No running from or catching in a Keeper battle. A beaten Keeper stays beaten. Keepers send out their next creature without attacking that turn. Beating a leader gets a short celebration in the world, with words of its own for each badge; beating Leader Ingle (the Anvil Badge) shows the ending once first. The Rest House nurse heals for free; each shop has its own stock (the clerk's `stock` in `maps.json`). The Mosswick shop sells Snares (15), Tonics (20) and Big Tonics (50), up to 99 of each. The Driftquay shop sells those and also Braid Snares (40) and Wake Salts (120). A lost battle heals the team and puts the player in front of the nurse of the last Rest House used (Mosswick's if no other has been used). A road guard (`gate` on a person in `maps.json`) steps aside once the player holds the badge.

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

## Expansion 1 (approved 2026-12-08)

Targets: 2 towns, 2 routes, 2 Trial Halls, 18 creatures (3 starters), 4 types, 28 moves, 2 new items. Every rule in `CLAUDE.md` still applies: original content only, pixel ratio capped at 2, the quality option, dispose on map change, 60 fps, and no downloaded models, textures, sounds or fonts.

Each phase ends with `npm test`, `npm run build`, `npm run test:e2e`, play-test steps and a wait for the user's OK. Work on `main` and commit after every change. Only the user pushes.

### What the current code forces

- **A new creature needs a model and a cry at once.** The model tests build every species, the song tests require a cry for each, and the Field Guide builds a model even for creatures not yet met. A new move needs its own effect, or the effect tests fail. So Phase A cannot be data only.
- **A revive item needs code.** Battle items refuse a fainted target today.
- **The shop sells every item in `items.json`.** Each shop needs its own stock list.
- **A lost battle always returns the player to Mosswick.** This needs to be the last Rest House used.
- **Some old saves would be thrown away by later changes.** The loader rejects the whole save if HP or move uses exceed today's maximum, or if the saved tile is no longer walkable. Balance or map changes could trigger either.

### Decisions (approved 2026-12-08)

1. **Phase A scope:** it includes the minimum models, cries, move effects and revive code, split into A1-A3.
2. **Gating:** the road north of Fernway stays closed until the Gale Badge. The gate is built in Phase B, when the road opens, so no build has an ungated Route 2. There is no level cap.
3. **Ending:** the ending and credits move from the Gale Badge to the Anchor Badge. Beating Leader Fenn gets a short celebration. A test pins this change so it stays deliberate.
4. **Second Trial Hall type:** Brine. Moss counters it, and Route 2 has a Moss creature so every starter has an answer.
5. **Names:** approved subject to an online check of every new name. A clash or near-clash gets a proposed replacement, approved before the name goes into code.

### Saves

Version 2 arrives first, in Phase A1, before any content changes.

- `badge: boolean` becomes `badges: string[]`; a version 1 `badge: true` becomes `["gale"]`.
- HP and move uses above the current maximum are lowered to it instead of rejecting the save.
- A saved spot that is no longer walkable moves the player to the nearest free way into that map (a door or road end), or to the start of the game if every way in is blocked too.
- Later fields (last Rest House, visited towns, quest progress) are optional with defaults, so they need no further version bump.
- Tests: two saves written by the version 1 game before any change (`src/logic/fixtures/`, never regenerate them), the existing first-release fixture, each repair rule, and refusal of version 3.

### Phases

**A1. Save version 2 (done).** Captured the version 1 fixtures, then made the changes under Saves and updated the badge reads. No new content.
Play-test: load a version 1 save and press CONTINUE; the team, badge, position and beaten Keepers are unchanged.

**A2. Moves and items (done).** 12 moves, three per type, each with its own effect:

| Tier | Power | Accuracy | Uses |
| --- | --- | --- | --- |
| Light | 40 | 100 | 28 |
| Heavy | 75 | 85 | 10 |
| Finisher | 100 | 70 | 5 |

Existing creatures learn the heavy and finisher moves of their type above level 20. The better Snare has `catchBonus` 1.5 and costs 40. The revive item restores a fainted creature to half HP in battle and costs 120. Add per-shop stock lists; Mosswick keeps selling its three items. Tests: data counts and references, damage with the new powers, catch chance with the new bonus (capped at 1), revive.
Play-test: with `npm run dev`, use the existing dev-only hooks (`player`, `createCreature`, `openScreen`) in the console to add the items and moves, then try each in a battle. The new items are not sold until Phase B.

**A3. Creatures (done).** 9 species, their models and cries, Field Guide habitat hints (`habitat` in `creatures.json`), and a gallery that reaches all 18. The four new lines evolve at 18. All 18 creatures learn their type's light move at level 5; creatures already past level 5 in a save do not get it. Tests: 18 species, 8 evolution pairs, distinct silhouettes, learnsets, stats and XP.
Play-test: check each model at `/?gallery` and scroll the whole Field Guide. The new creatures cannot be caught yet.
For Phase B: the habitat hints place Tidecap, Sedgit, Whiffet, Flintling and Glimbuoy (rare) on Marram Path, so its wild table must hold them.

**B. Marram Path and Driftquay (done).** Open the north end of Fernway behind the Gale Badge gate (Woodcutter Osk). Add Route 2 (wild levels 12-15, Glimbuoy 15-16; Tidecap 27%, Sedgit 28%, Whiffet 24%, Flintling 18%, Glimbuoy 3%; Keepers Ebba, Isla and Corm at 13-16), the coastal town, its Rest House and its shop (all five items). Add the coastal colour theme and the rock tile `K`, reuse existing songs for now, and return a defeated player to the last Rest House used. The second Trial Hall door stays shut; Skerry and Nell stand beside it and only talk until Phase C moves them inside as Keepers. Tests: warps both ways, reachability, the gate, wild tables, save round trip on the new maps, that a lost battle returns the player to the last Rest House used (Mosswick only when no other has been used), and that a saved position on every tile the map changes is repaired.
Play-test: without the badge the road is closed; with it, walk to Driftquay, battle, catch, shop, rest, lose once, and check frame rate in both quality settings after several map changes.

**C. Second Trial Hall (done).** Leader Oriel (team levels 20-22), Keepers Skerry and Nell inside the hall (17-18), the Anchor Badge, the Badges screen on the menu, and the ending change. Driftquay gained one row of open ground between the cross street and the south houses. Tests: badge awards, the Badges screen, and that the Anchor Badge starts the ending while the Gale Badge does not.
Play-test: win the hall, see the badge and the ending, reload and check both badges remain.

**D. Way Chart, rematches, side quests (done).** The Way Chart (on the menu from the start) travels from outdoors to just outside the Rest House door of any visited town. After the second badge, each beaten Keeper and Leader offers one rematch, asked as Yes or No, with the team and prize in `maps.json`; it gives no badge, adds nothing to the beaten list, and stays on offer after a loss. Three side quests (`quests.json`), listed on a Tasks screen, with rewards that stop at 99 of an item:
- Hollis: find three cork floats on Marram Path (they lie there only while wanted);
- Old Pennock: catch three kinds of creature from Marram Path (earlier catches count);
- Mab: carry a sealed note from Driftquay to the greeter in Mosswick.

The save stays at version 2: `visited`, `rematched`, `quests` and `floats` are optional, and a missing or damaged one takes its default.

Tests: travel rules, rematch, quest states, the new save fields.
Play-test: travel both ways, rematch one Keeper, finish all three quests, save and reload midway through one.

**E. Balance, music, look, smoke test (done).**
- **Balance, data only:** every `xpYield` is 1.5 times what it was; the Mossop line learns Foam Slap at level 7 instead of Frond Lash; Keeper Wren's Mossop and Keeper Tarn's Kindlet are one level lower. Prizes, prices, catch rates, stats and the formulas are unchanged. `src/logic/balance.test.ts` keeps the pacing: at most 15 wild wins on Fernway to reach level 12, at most 14 on Marram Path to reach level 22, and each lone starter at level 13 beats Leader Fenn more often than not.
- **Known and left:** a lone Ember or Brine starter struggles against Leader Oriel without a caught partner (by type design: the Moss creature is on Marram Path); several rematches need a team; wild battles pay no coins, so coins are finite and pile up only after the rematches.
- **Music:** Marram Path, Driftquay and the second hall have their own songs, variations of the route, town and hall tunes.
- **Look:** Marram Path and Driftquay battles use a coastal arena with fewer draw calls than the meadow.
- **Text:** tagline, landing page, meta text, ending credits, README and licences describe the finished game.
- **Tests:** the smoke test plays a new game through the first battle, a save and Continue, then opens the Way Chart and Tasks and takes a rematch from a prepared save.

Play-test: a full run from New Game to the ending on a laptop and a phone.

After the play-test (2026-12-28):
- **PLAY on a slow connection:** a press counts from the moment the button is on the page. It says LOADING… at once, the landing page stays up until the game has arrived, and a failed load offers another try. Enter presses the button too.
- **First battle without a stall:** as a map with fights loads, its arena is built, its shaders are compiled in the background and it is drawn once underneath the world (`Battle3D.prepare`, `Gfx.warm`). The battle panels are painted once, too faint to see (`BattleUI.prepaint`). The arena then stays up between fights and is freed when a map needs another one.
- **Hint:** a villager beside the Driftquay Trial Hall says that a Moss critter makes it easier, and where Sedgits live.

### Names (approved)

#### Online check (2026-12-08)

Every name was searched as bare words. Bare words mostly return dictionary results, so a clean search does not prove that no game uses a name.

Clashes and near-clashes. The replacements were searched the same way and approved on 2026-12-08; the lists below show the approved names. Tidecap and Whiffet are kept.

| Dropped name | Clash | Replacement |
| --- | --- | --- |
| Tempest Ring | a Dungeons & Dragons magic item has this name | Roaring Gyre |
| Spring Tide | close to the Pokémon move "Springtide Storm" (known, not from the search) | Flood Crest |
| Old Quill | close to Marvel's "Old Man Quill" (known, not from the search) | Old Pennock |
| Woodcutter Hobb | characters called Hobb in RuneScape and A Song of Ice and Fire | Woodcutter Osk |
| Keeper Rook | characters called Rook in several franchises | Keeper Corm |
| Keeper Pim | Pim is the lead of the cartoon Smiling Friends | Keeper Ebba |

No franchise clash found for the rest. Minor overlaps that are kept: Tidecap (a finance firm's domain), Whiffet (an old word for a small dog or an insignificant person), Flintmail (a mail software package), Pod Pop (a podcast app), and ordinary words or given names such as Isla, Nell, Hollis, Mab, Oriel and Skerry.

#### Lists

| Creature | Type | Evolves into | Look |
| --- | --- | --- | --- |
| Tidecap | Brine | Bulwhelk | a stub-footed limpet under a ridged cone shell |
| Sedgit | Moss | Rushstilt | a stilt-legged walker made of bundled reeds |
| Whiffet | Gale | Billowyrm | a living windsock with a ring mouth and ribbon tail |
| Flintling | Ember | Flintmail | a plated digger whose back stones strike sparks |
| Glimbuoy (rare) | Brine | none | a glass float in a knotted net with paddle fins |

| Type | Light | Heavy | Finisher |
| --- | --- | --- | --- |
| Ember | Cinder Flick | Slag Hurl | Forge Burst |
| Brine | Spray Jab | Reef Grind | Flood Crest |
| Moss | Pod Pop | Briar Coil | Canopy Fall |
| Gale | Dust Whirl | Updraft Ram | Roaring Gyre |

- **Items:** Braid Snare (better catching), Wake Salts (revive).
- **Places:** Marram Path (Route 2), Driftquay (Town 2), Driftquay Trial Hall, Driftquay Rest House, Driftquay Shop.
- **Badge:** Anchor Badge.
- **Leader:** Leader Oriel.
- **Keepers:** Ebba, Isla and Corm (Marram Path); Skerry and Nell (second hall).
- **Other people:** Woodcutter Osk (the road gate), Hollis (floats), Old Pennock (creature kinds), Mab (sealed note).
- **Screens:** Badges, Way Chart, Tasks.

## Expansion 2 (approved 2026-12-28, done 2026-12-29)

Targets: 3 towns, 3 routes, 3 Trial Halls, 27 creatures (3 starters, 9 new), 4 types, 40 moves (12 new), 7 items (2 new). Every rule in `CLAUDE.md` still applies.

Each phase ends with `npm test`, `npm run build`, `npm run test:e2e`, play-test steps and a wait for the user's OK. Work on `main` and commit after every change. Only the user pushes. If the site deploys on every push, pushing between phases puts a half-built expansion live, so push after phase E3.

Baseline before any change (commit `6c6c1d0`): 442 tests pass. In the build now in `dist`, the game script is 147 kB and three.js 570 kB, before compression.

### Setting

East of Driftquay the road leaves the sea and climbs. **Heather Climb** is a purple moor of heather, scree and cold streams. At the top, in an old quarry, stands **Kilnscar**, a forge town of dark stone, warm windows and smoking chimneys. Its Trial Hall is a foundry with channels of glowing metal in the floor. **Leader Ingle**, the town's smith, leads it and awards the **Anvil Badge**.

### What the current code forces

- **Moss does not help against Ember.** In `types.json` Moss does half damage to Ember, and Ember does double to Moss. Only Brine does double to Ember. The Driftquay hint cannot simply be repeated; see decision 1.
- **New creatures and moves are not data only.** `models.ts` throws for a creature without a model, and the tests want a cry, a silhouette and a look of its own for each. A move without a look silently gets the plain one.
- **New maps fail silently.** A map without a theme looks like Mosswick, one without a song plays Mosswick's, and an outdoor map not listed in `arena.ts` fights on the meadow. A badge without an emblem breaks the Badges screen. Tests must require every one of these.
- **One constant does two jobs.** `FINAL_BADGE` starts the ending and also opens the rematches. Moving the ending would take rematches away from saves that have them, so the two must be split.
- **Every badge but the last says "The road north of Fernway will open for you."** The Anchor Badge needs its own words.
- **Every road guard is dressed as a woodcutter,** because the outfit is chosen by the gate.
- **Side quests are written around three ids and Marram Path.** Pick-ups, counted kinds, deliveries and their hints need a map and a kind in the data. Also, a person who gives a quest is never asked about a delivery, so nothing can be delivered to Hollis today.
- **New creatures must grow later than level 18.** The new grass holds levels 20-23, where a creature that grows at 18 would never be met in its first form.
- **The glow under water is a fixed blue,** so channels of molten metal need a colour in the theme.

### Decisions (approved)

1. **Third hall type:** Ember, with Brine as the answer. Heather Climb's most common creature is Brine, and Marram Path already has Tidecap, so every starter can bring an answer. A villager by the hall says so. The type chart does not change. The other choice is a Moss hall, which Ember and Gale answer: then each starter has one easy hall (Brine at Gale, Moss at Brine, Ember at Moss), but the forge theme goes.
2. **Ending:** it moves to the Anvil Badge. Leader Oriel then gets a short celebration in the world, as Fenn does, with the words "The road east of Driftquay will open for you."
3. **Road gate:** Roadmender Hask stands on the road at the east edge of Driftquay, clearing a rockfall, and steps aside for the Anchor Badge. It is the gate Osk uses, with a new outfit.
4. **Old saves that finished the game:** they keep the Anchor Badge, every rematch still on offer and all their progress. Hask has already stepped aside. The ending they saw is not undone; the new one plays when they win the Anvil Badge. The first time such a save is loaded, one message says that the road east of Driftquay is open.
5. **Rematches:** the first ten stay tied to the Anchor Badge, which also gives players a way to train for the new road. The six new ones open with the Anvil Badge.
6. **Growth:** the four new lines grow at level 26.
7. **Items:** Riveted Snare (`catchBonus` 2, 90 coins) and Kettle Tonic (heals 100 HP, 100 coins), sold only in Kilnscar. Both fit the item rules that exist.

### Saves

Version 3 arrives first, in phase A1, before any content changes.

- **Why a new version:** the fields already fit, since `badges`, `visited`, `rematched` and `quests` are lists. But a version 2 game that opens a newer save would drop the creatures, moves and badges it does not know without a word, for example in a tab left open during an update. With version 3 it refuses the save and leaves it alone.
- **Migration:** a version 2 save loads as it is. Version 1 still loads. One field is new: `told`, the ids of the one-time messages already shown (`news.ts`), empty when missing or damaged. A save with the Anchor Badge that has not been told brings the one message of decision 4; saving again keeps the mark. The first plan went by the version number alone, but then a game saved between A1 and B1 would already be version 3 and never get the message.
- **`floats` keeps its name** and holds the ids of all things picked up, so old quest progress stays.
- **Fixtures first:** before any code changes, play the current game to two states with the dev hooks, save from its own menu, and keep the files in `src/logic/fixtures/`. Never regenerate them.
  - `save-v2-finished.json`: both badges, a grown team above level 30 with some uses spent, creatures in storage, some rematches won and some open, one quest done, one half done, one not begun. It stands in Driftquay at (14, 8), where Hask was first meant to stand after the Anchor Badge (B1 chose (14, 6)).
  - `save-v2-before-oriel.json`: the Gale Badge only, a quest under way, in Driftquay at (14, 7), where Hask will block the road.
- **Tests:** both fixtures and the four older ones keep everything they had; a save standing on a tile that Hask takes moves to the nearest way in; the message comes once; version 4 is refused.

### Phases

**A1. Save version 3 (done).** Captured the two fixtures and committed them alone. Then added version 3, the message, and the split of `FINAL_BADGE` into `ENDING_BADGE` and `REMATCH_BADGE`, both still the Anchor Badge. No new content. The message is written but off until B1, when the road exists.
Tests: those under Saves, except the tiles Hask takes (B1). The ending and the rematches behave as before.
Play-test: CONTINUE with your own save; team, badges, tasks and rematches are unchanged. Save, reload and check again.

**A2. Moves and items (done).** 12 moves, three per type, each with its own shot, trail and landing, and a short description (`about`) for all 41 moves, shown under the numbers in the move menu:

| Tier | Power | Accuracy | Uses | Learned |
| --- | --- | --- | --- | --- |
| Steady | 55 | 100 | 18 | by the nine new creatures, at 5, in place of the light move |
| Sure | 70 | 100 | 6 | by every creature, at 27 |
| Mighty | 120 | 70 | 3 | by every creature, at 36 |

A creature already past the level in a save does not get the move, as in Expansion 1. Rematch teams of level 27 and up will carry the Sure moves; phase E1 measures that. The Steady moves have no learner until A3, so their "every move can be learned" test arrives there. The Mighty moves miss 30% of the time, like the older finishers (the first plan said 40%). A stronger move of a type is no longer always less accurate; instead it must cost accuracy or uses. The two items are in the game, but no shop or quest gives them until B2.
Tests: 40 typed moves, ten per type; every look differs; damage with the new powers; catch chance with the new bonus, capped at 1.
Play-test: with `npm run dev`, use the console hooks to add the items and moves, and try each in a battle.

**A3. Creatures, first half (done).** The Ember and Brine lines (4 species), not in the wild yet: stats, learnsets, models, cries, Field Guide text and habitat hints. First forms total about 200 to 210 in base stats and grown forms 280 to 290, level with the Marram Path lines, so older teams stay useful.
Tests: 22 species, 10 lines, growth at 26, different silhouettes and cries, every model freed.
Play-test: see each at `/?gallery`, in both quality settings.

**A4. Creatures, second half (done).** The Moss and Gale lines and the rare Moss creature (5 species), not in the wild yet. The gallery's Left and Right keys reach all 27.
Tests: 27 species, 12 lines, the rare one as hard to catch as the other two rare ones, and as strong as the evolved creatures without leading them in total or in any one stat.
Play-test: the gallery again, then scroll the whole Field Guide on a laptop and a phone.

**B1. Heather Climb (done).** Open the east end of Driftquay's cross street behind Hask, and give Hask an outfit. Hask steps aside to (14, 6), north of the street, because the shop roof would hide them at (14, 8). Rock lies on the road's last tile until then. Add the route: it enters at the west edge, low, and climbs north. Wild levels 20-23, the rare one 22-23: Beckling 28%, Cairnip 25%, Swivane 24%, Huffkin 20%, Crooklume 3%. Keepers Brindle, Fallow and Heddle, levels 20-23. Moorland theme: heather for tall grass, dark pines, grey scree. The top of the road is closed by Kilnscar's gate (tile `G`, at (7, 0) and (8, 0)) until B2. Existing songs and the meadow arena for now. Switch on the message for old saves (`on` in `news.ts`), and mark it as told for a player who wins the Anchor Badge from then on, who hears of the road at once. The Way Chart gets the road.
Tests: the gate before and after the Anchor Badge, ways both ways, everything reachable, the wild table and habitat hints, Hask's two tiles in old saves, and that every map has its own entry for theme, song and arena.
Play-test: without the Anchor Badge the road is closed; with it, walk up, battle, catch, and lose once. Check the frame rate after several map changes in both quality settings.

**B2. Kilnscar (done).** Opened the gate: its two `G` tiles are now an open gate to walk through, and the words that called it shut have changed (the signposts, the person beside it, and Hask). Added the town in an old quarry of cut stone, with a flooded pit, its Rest House, and its shop with all seven items: Snare 15, Braid Snare 40, Riveted Snare 90, Tonic 20, Big Tonic 50, Kettle Tonic 100, Wake Salts 120. Dark stone houses, warm windows and chimney smoke (one draw call for all of it), in no more parts than Driftquay. The hall door stays shut, with Clinker and Tansy beside it, who only talk; `look` in the data dresses them as Keepers until they get battles in C. The Way Chart shows six places at every size, closer together on any screen under 600 pixels high. With seven items the shop's last line fell out of sight, so now only its list scrolls. Existing song (Driftquay's) until E2. The ending is still the Anchor Badge's and names the first two towns, until C moves it.
Tests: ways, reachability, shop stock, visiting and travelling to the third town, waking in the Kilnscar Rest House after a loss, a save and load on each new map.
Play-test: walk there, shop, rest, lose a battle, travel between all three towns, and open the Way Chart on a phone both ways round.

**C. Third Trial Hall (done).** The foundry hall, with molten channels made from the water tile and a new theme colour (`glow`), and anvils for pillars. Keepers Clinker (Huffkin 25, Flintmail 26, 380 coins) and Tansy (Lanterlo 26, Huffurnace 27, 420 coins) moved inside. Leader Ingle fields Bonfang 28, Flintmail 29 and Huffurnace 30, for 900 coins. Added the Anvil Badge with its emblem, the third card on the Badges screen (which now fits phones either way round), the ending on the Anvil Badge with its celebration after the credits, the Oriel celebration, and a villager's hint by the hall. The walls and windows of a town's houses are now drawn in four calls instead of about ninety, which a slow processor notices (about a third more frames). A pair of level 28 (a starter's grown form and a Cataroar) beats Ingle in 78% to 99% of simulated battles. Existing song (Driftquay's hall) until E2.
Tests: the Anvil Badge starts the ending and the other two do not; each badge has its own words; the finished fixture keeps its rematches; the hint is true; the hall fields only Ember.
Play-test: beat Oriel in one save and see the celebration; beat Ingle and see the ending; reload and check three badges.

**D1. Rematches (done).** One rematch each, open with the Anvil Badge (`rematch.badge` in `maps.json`; without it, the Anchor Badge). The first ten do not change.

| Rematch | Team | Coins |
| --- | --- | --- |
| Keeper Brindle | Huffurnace 32, Cataroar 32 | 520 |
| Keeper Fallow | Cairngrove 32, Vanemast 33 | 560 |
| Keeper Heddle | Vanemast 33, Crooklume 34 (Cataroar 33 too, until E1) | 620 |
| Keeper Clinker | Huffurnace 34, Flintmail 34 | 680 |
| Keeper Tansy | Lanterlo 35, Bonfang 35 | 720 |
| Leader Ingle | Bonfang 36, Flintmail 37, Huffurnace 38 | 1200 |

Every creature has its 70 power move, and Ingle's also have the 120 power one. Ingle's is the hardest of the sixteen for a mixed team. On a small phone held sideways the Yes button was cut off in every rematch offer, old and new; the dialogue box is now more compact on screens up to 470 pixels high.
Tests: which rematches open with which badge; the finished fixture still has its own open and gets the new six only after the Anvil Badge.
Play-test: take one old and one new rematch; lose one and check that it stays on offer.

**D2. Tasks (done).** Each quest now has a kind (find, catch, deliver), a map and a town in `quests.json`, with the three old quests unchanged in play. Three more, all from people in Kilnscar:
- Senara, "The Strayed Bells", by the quarry pit: find three flock bells on Heather Climb, one on each stretch of it, with a bell model of their own (250 coins, 3 Riveted Snares);
- Old Marl, "The Upland Pages", at the corner of the shop: catch three kinds of creature from Heather Climb, earlier catches included (400 coins, 2 Kettle Tonics);
- Tibb, "A Hook for Hollis", beside the Trial Hall: carry a forged boat hook to Hollis in Driftquay (350 coins, 2 Wake Salts). Hollis takes the hook first, then talks about the floats as usual.

No new save field: the bells found are kept in the same list as the cork floats, and the save stays at version 3. On the Tasks screen only the cards scroll, so Back stays in sight under all six.

Tests: the old quest tests pass without a change to what they expect; each new quest from start to finish; Hollis in every mix of the two quests; the half-done quest in the finished fixture.
Play-test: finish all three; save and reload in the middle of one; read the Tasks screen with six cards on a phone.

**E1. Balance (done).** Whole games were simulated with the game's own battle rules, 300 for each starter, with 18 wild battles on each route: catching, shared XP, items, losses and retries. One number changed: Keeper Heddle's rematch lost its Cataroar 33 (three creatures to two, same 620 coins), because it was far harder than the next two up the road. No level, stat, prize, price, catch rate or XP yield changed.

First-try wins, for a Kindlet / Brinny / Mossop team of three that catches what the hall hints name:

| Step | First try |
| --- | --- |
| Leader Fenn | 39 / 76 / 44% |
| Leader Oriel | 94 / 87 / 93% |
| Keepers Clinker and Tansy | 93% or more |
| Leader Ingle | 78 / 94 / 80% |
| Keeper Heddle's rematch | 77 / 58 / 61% before, 90 / 75 / 70% after |
| Leader Ingle's rematch | 97% or more |

Known and left:
- Leader Fenn is the hardest first try, at about 1.3 to 1.8 tries. A loss costs nothing, and no small change helped without making the battle trivial.
- A team that ignores the hints struggles: Kindlet without a Moss creature against Oriel, or without a Brine one against Ingle. A person in each town names the creature and where it lives.
- Heather Climb's wild creatures are a little above Oriel's team in level, but they are mostly first forms; about 1 to 7% of wild battles there are lost.
- Coins: 15,080 in all (first wins 4,720, side quests 1,650, rematches 8,710), and a careful player spends about 600 to 700 before the ending. No price fixes that; only something new to spend them on would.

Tests: at most 14 wild wins on Heather Climb to bring one creature from level 22 to 29; a lone Brine starter of level 30 beats Leader Ingle; a Rushstilt beside a Kindlet's or Brinny's grown form beats Oriel at level 22; Heddle's rematch stays about as hard as Clinker's. The older limits did not move.
Play-test: from the Anchor Badge to the Anvil Badge with each starter, then Heddle's rematch.

**E2. Music and battle look (done).** Three new tunes, each unlike the others we have:

| Song | Where | Key and tempo | Character |
|---|---|---|---|
| `climb` | Heather Climb | D Mixolydian, six eighths to the bar, 138 | A lilting pipe tune over open fifths, with light drums; 21 seconds to the loop |
| `kilnscar` | Kilnscar, its Rest House and shop | B flat major, 100 | A sturdy work song with doubled notes like hammer strokes; 19 seconds |
| `foundry` | Kilnscar Trial Hall | C minor with a D flat, 126 | A pumping bass under short, stabbing notes; 15 seconds |

Two new arenas, built from instanced copies. Draw calls in high quality, with the same two creatures in each:

| Arena | Draw calls |
|---|---|
| Meadow | 131 |
| Coast | 78 |
| Moor (Heather Climb): heather, scree, a stream, a cairn, pines and fells | 83 |
| Older hall | 185 |
| Foundry (Kilnscar Trial Hall): a ring of molten metal, furnaces and anvils | 83 |

Kilnscar uses the moor as well, so nothing is rebuilt between it and Heather Climb; nobody fights there. Both arenas are warmed while the map loads, like the others.
Tests: song data, a song per map, no bar shared with another song, the arena table, clear platforms, fewer parts than the older arenas, everything freed.
Play-test: listen on each map and through each crossfade; compare frame rates in both quality settings.

**E3. Words, picture and smoke test (done).** Update the tagline, landing page, meta text, credits, README, licences and model list, and take counts from the data where the text is on screen. Render a new link-preview picture from our own models. Extend the smoke test: a finished three-badge save shows three towns on the Way Chart, and the new road is walked from Driftquay. Fix the overlap on the smallest phones: at 320x568, with a battle menu open, the message box covers part of the player's HP panel.
- **Words:** the tagline and the description are written once, in `src/title.ts`; the page's meta tags and the manifest take the description from there. The credits count the rematches and side quests from the data. The README had said three side quests; it is six.
- **Phones:** the battle message and menus now start below the HP panels at every phone size from 320x480 up, and moving through a long menu with the pad scrolls it.
- **Picture:** `public/og-image.png` shows the three towns side by side, each with a starter and its badge, all rendered from our own models.
- **Smoke test:** also continues a version 2 save exactly as the two-town game wrote it, and opens every battle menu at eight phone sizes. It passed five times in a row.
- **Speed and size:** 143 to 144 fps on nearly every map and battle in both qualities on the development laptop, with memory flat; the built site is 1.37 MB before compression.
- **Known and left:** on a laptop, a battle list of six or seven rows (a full team, or every item) covers your own HP panel while it is open.

Tests: the full suite; `src/words.test.ts` holds the README, licence list, model list, landing page and link preview to the data.
Play-test: a full run from New Game to the ending on a laptop and a phone, then your old save.

### Risks

- **Mossop is the hardest start.** Two halls of three resist Moss. The answers are Tidecap and Beckling; E1 measures it, and a Moss hall (decision 1) would remove it.
- **The Field Guide and the gallery** grow from 18 creatures to 27. A4 checks how fast both open on a phone.
- **Six places on the Way Chart** might not have fitted a short, wide phone. Settled in B2: they fit from 320x568 and 568x320 up, and the smoke test checks it.

### Names (approved)

#### Online check (2026-12-28)

Every name below was searched as bare words. As in Expansion 1, a clean search does not prove that no game uses a name.

Dropped, with the replacement now in the lists:

| Dropped name | Clash | Replacement |
| --- | --- | --- |
| Hearthcombe (town) | one letter group away from Heathercombe, a real valley in Devon | Kilnscar |
| Bellows Badge | the Fellowship of the Bellows gave out real lapel badges in the 1940s | Anvil Badge |
| Keeper Linnet | characters in Ultima Underworld, The Lord of the Rings Online and Fields of Mistria | Keeper Brindle |
| Keeper Dunstan | the smith of Burthorpe in RuneScape | Keeper Fallow |
| Keeper Rill | a character in Magic: The Gathering | Keeper Heddle |
| Keeper Garrow, Keeper Hesper, Keeper Lorne, Keeper Thrift (tried as replacements) | Hearthstone and Atomfall; Harry Potter; Guild Wars 2 and others; reads as a thrift shop | not used |
| Roadmender Jory | Jory Cassel in A Song of Ice and Fire (known, not from the search) | Roadmender Hask |
| Wenna | a vendor in World of Warcraft | Senara |
| Heather Swipe | reads as a person's name | Thistle Rake |
| Lichen Grip | the results are all about a skin disease | Bracken Clutch |
| Bellowick and Bellowarden | no clash online, but too close to our own Billowyrm | Huffkin and Huffurnace |

Minor overlaps that are kept: Huffkin (a Kentish bread roll; near the Puffkins toys), Vanemast (seems to be a form of an Estonian word for "parent"), Anvil Badge (a part of a software kit called Anvil), Kilnscar (near Kilmond Scar, a hill in County Durham), Hask (a hair care brand), Senara (a Cornish saint and a West African language), Tibb (an Arabic word for medicine), Ingle (a surname; also an old word for a hearth fire, which suits a smith), Brindle (a minor character in The Green Ember), Fallow (part of a monster's name in Abiotic Factor), Vane Spin (near "spin vanes", an archery part), and ordinary words such as Clinker, Tansy, Heddle and Crucible Pour.

#### Lists

| Creature | Type | Grows into | Look |
| --- | --- | --- | --- |
| Huffkin | Ember | Huffurnace | a squat walking bellows: pleated leather sides, a brass nozzle for a nose, embers in its breath |
| Beckling | Brine | Cataroar | a pebble-backed stream pup with water always running down its back; grown, its mane is a falling sheet of water |
| Cairnip | Moss | Cairngrove | three mossy stones stacked on stubby legs; grown, a tall cairn with a small tree on top and root arms |
| Swivane | Gale | Vanemast | a one-legged weathervane bird with an arrow for a tail; grown, a tall mast of turning vanes |
| Crooklume (rare) | Moss | none | a fern curled like a shepherd's crook, in a cloak of leaves, with a light hanging from the curl |

| Type | Steady | Sure | Mighty |
| --- | --- | --- | --- |
| Ember | Tong Pinch | Rivet Volley | Crucible Pour |
| Brine | Pebble Skim | Sluice Surge | Weir Break |
| Moss | Thistle Rake | Bracken Clutch | Cairn Topple |
| Gale | Vane Spin | Crag Whistle | Summit Shear |

- **Items:** Riveted Snare (better catching than the Braid Snare), Kettle Tonic (heals 100 HP).
- **Places:** Heather Climb (Route 3), Kilnscar (Town 3), Kilnscar Trial Hall, Kilnscar Rest House, Kilnscar Shop.
- **Badge:** Anvil Badge.
- **Leader:** Leader Ingle.
- **Keepers:** Brindle, Fallow and Heddle (Heather Climb); Clinker and Tansy (third hall).
- **Other people:** Roadmender Hask (the road gate), Senara (flock bells), Old Marl (creature kinds), Tibb (boat hook).
- **Tasks:** The Strayed Bells, The Upland Pages, A Hook for Hollis.
