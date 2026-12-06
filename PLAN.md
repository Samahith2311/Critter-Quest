# Plan

Each phase ends with: `npm test`, `npm run build`, play-test steps, and a wait for the user's OK.

## Layout

- `src/logic/`: pure TypeScript with no Phaser imports (battle, catch, XP, party, save). Unit-tested.
- `src/scenes/`: Phaser scenes.
- `src/title.ts`: the game title, written nowhere else in the game (it will be renamed before launch).
- `src/data/*.json`: creatures, moves, types, items, maps.
- `src/art/`, `src/audio/`: pixel art as character grids turned into textures at runtime; sound made with Web Audio oscillators. No binary assets.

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
