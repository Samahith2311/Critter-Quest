import { describe, expect, it } from 'vitest';
import { FONT_CHARS } from '../art/font';
import { SPECIES } from './creature';
import { canWalk, MAPS, paginate, START, startsEncounter, STEP, tileAt, warpAt, type GameMap } from './world';

const maps = Object.entries(MAPS);
const directions = Object.keys(STEP);

/** Every tile a player can walk to from (x, y), as "x,y". */
function reachable(map: GameMap, x: number, y: number): Set<string> {
  const seen = new Set([`${x},${y}`]);
  const queue = [{ x, y }];
  for (const from of queue) {
    if (warpAt(map, from.x, from.y) && (from.x !== x || from.y !== y)) continue; // a warp leaves the map
    for (const step of Object.values(STEP)) {
      const to = { x: from.x + step.x, y: from.y + step.y };
      if (!canWalk(map, to.x, to.y) || seen.has(`${to.x},${to.y}`)) continue;
      seen.add(`${to.x},${to.y}`);
      queue.push(to);
    }
  }
  return seen;
}

/** Where a player can appear on a map: the start and every warp target. */
function arrivals(id: string): { x: number; y: number }[] {
  const targets = maps.flatMap(([, m]) => m.warps.filter((w) => w.to === id).map((w) => ({ x: w.tx, y: w.ty })));
  return id === START.map ? [START, ...targets] : targets;
}

describe('map data', () => {
  it('has a town, a route, a hall, a Rest House and a shop', () => {
    expect(Object.keys(MAPS).sort()).toEqual(['hall', 'rest', 'route', 'shop', 'town']);
  });

  it('has Keepers with real teams, unique ids and one badge', () => {
    const keepers = maps.flatMap(([, map]) => map.npcs.flatMap((npc) => (npc.keeper ? [npc.keeper] : [])));
    expect(new Set(keepers.map((k) => k.id)).size).toBe(keepers.length);
    expect(keepers.filter((k) => k.badge)).toHaveLength(1);
    for (const { name, team, prize, after } of keepers) {
      expect(team.length, name).toBeGreaterThan(0);
      expect(team.length, name).toBeLessThanOrEqual(6);
      for (const [species, level] of team) {
        expect(SPECIES[species], name).toBeDefined();
        expect(level, name).toBeGreaterThanOrEqual(1);
      }
      expect(prize, name).toBeGreaterThan(0);
      for (const ch of `${name} ${after}`.toUpperCase()) expect(FONT_CHARS, name).toContain(ch);
      for (const line of paginate(after.toUpperCase()).flat()) expect(line.length, line).toBeLessThanOrEqual(24);
    }
  });

  it('has a nurse, a clerk and a door to each', () => {
    const roles = maps.flatMap(([id, map]) => map.npcs.filter((n) => n.role).map((n) => `${id}:${n.role}`));
    expect(roles.sort()).toEqual(['rest:nurse', 'shop:clerk']);
    for (const id of ['rest', 'shop']) expect(MAPS.town.warps.some((w) => w.to === id)).toBe(true);
  });

  it.each(maps)('%s is a rectangle of known tiles that fills the screen', (_, map) => {
    expect(map.rows.length).toBeGreaterThanOrEqual(9);
    expect(map.rows[0].length).toBeGreaterThanOrEqual(10);
    for (const row of map.rows) {
      expect(row).toHaveLength(map.rows[0].length);
      expect(row).toMatch(/^[.,;TWRHDSFBPM]+$/);
    }
  });

  it.each(maps)('%s has warps that land on a free tile', (_, map) => {
    for (const warp of map.warps) {
      expect(canWalk(map, warp.x, warp.y), `warp ${warp.x},${warp.y}`).toBe(true);
      const target = MAPS[warp.to];
      expect(canWalk(target, warp.tx, warp.ty), `target of ${warp.x},${warp.y}`).toBe(true);
      expect(warpAt(target, warp.tx, warp.ty)).toBeUndefined();
      expect(directions).toContain(warp.facing);
    }
  });

  it.each(maps)('%s lets every arrival reach each warp, sign and person', (id, map) => {
    for (const from of arrivals(id)) {
      const seen = reachable(map, from.x, from.y);
      for (const warp of map.warps) expect(seen.has(`${warp.x},${warp.y}`), `warp ${warp.x},${warp.y}`).toBe(true);
      for (const thing of [...map.signs, ...map.npcs]) {
        const beside = Object.values(STEP).some((s) => seen.has(`${thing.x + s.x},${thing.y + s.y}`));
        expect(beside, `thing ${thing.x},${thing.y}`).toBe(true);
      }
    }
  });

  it.each(maps)('%s puts people on open ground and gives every door a use', (_, map) => {
    for (const npc of map.npcs) expect('.,;F').toContain(tileAt(map, npc.x, npc.y));
    map.rows.forEach((row, y) => {
      [...row].forEach((tile, x) => {
        if (tile === 'S') expect(map.signs.some((s) => s.x === x && s.y === y), `sign ${x},${y}`).toBe(true);
        if (tile === 'D') expect([...map.warps, ...map.signs].some((t) => t.x === x && t.y === y), `door ${x},${y}`).toBe(true);
      });
    });
  });

  it.each(maps)('%s has text the font can show', (_, map) => {
    for (const { text } of [...map.signs, ...map.npcs]) {
      for (const ch of text.toUpperCase()) expect(FONT_CHARS, text).toContain(ch);
      for (const line of paginate(text).flat()) expect(line.length, line).toBeLessThanOrEqual(24);
    }
  });
});

const sample: GameMap = {
  rows: ['TTTT', 'T.;T', 'T..T', 'TTTT'],
  encounterRate: 0.5,
  warps: [],
  signs: [{ x: 1, y: 2, text: 'HI' }],
  npcs: [{ x: 2, y: 2, facing: 'down', text: 'HO' }],
};

describe('movement', () => {
  it('blocks trees, signs, people and the edge of the map', () => {
    expect(canWalk(sample, 1, 1)).toBe(true);
    expect(canWalk(sample, 0, 1)).toBe(false);
    expect(canWalk(sample, 1, 2)).toBe(false);
    expect(canWalk(sample, 2, 2)).toBe(false);
    expect(canWalk(sample, -1, 9)).toBe(false);
  });

  it('starts encounters only in tall grass, at the map rate', () => {
    expect(startsEncounter(sample, 2, 1, () => 0.49)).toBe(true);
    expect(startsEncounter(sample, 2, 1, () => 0.5)).toBe(false);
    expect(startsEncounter(sample, 1, 1, () => 0)).toBe(false);
  });
});

describe('paginate', () => {
  it('wraps words into pages of two lines', () => {
    expect(paginate('one two three four five', 9)).toEqual([['one two', 'three'], ['four five']]);
  });
});
