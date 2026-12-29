import { describe, expect, it } from 'vitest';
import { createCreature, ITEMS, player, resetPlayer, SPECIES, typeMultiplier, type Player } from './creature';
import { QUESTS } from './quests';
import {
  BADGES, canWalk, loseBattle, mapFor, MAPS, npcAt, restAt, signAt, START, startsEncounter, STEP, tileAt, warpAt,
  isOutdoors, TOWNS, travelSpot, visit, type GameMap,
} from './world';

const maps = Object.entries(MAPS);
/** Every map as a player holding every badge finds it, with no road still guarded. */
const open = maps.map(([id]) => [id, mapFor(id, Object.keys(BADGES))] as const);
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
  it('has three towns and three routes, and a Rest House, a shop and a Trial Hall in each town', () => {
    expect(Object.keys(MAPS).sort()).toEqual([
      'climb', 'driftquay', 'driftquayHall', 'driftquayRest', 'driftquayShop', 'hall', 'kilnscar', 'kilnscarHall', 'kilnscarRest',
      'kilnscarShop', 'marram', 'rest', 'route', 'shop', 'town',
    ]);
    for (const [town, hall] of [['town', 'hall'], ['driftquay', 'driftquayHall'], ['kilnscar', 'kilnscarHall']]) {
      expect(MAPS[town].warps.some((w) => w.to === hall), hall).toBe(true);
      expect(TOWNS.find((t) => t.id === town)!.maps, hall).toContain(hall);
    }
  });

  it('has a way back for every way through', () => {
    for (const [id, map] of maps) {
      for (const warp of map.warps) expect(MAPS[warp.to].warps.some((w) => w.to === id), `${id} to ${warp.to}`).toBe(true);
    }
  });

  it('has Keepers with real teams, unique ids and one leader for each badge', () => {
    const keepers = maps.flatMap(([, map]) => map.npcs.flatMap((npc) => (npc.keeper ? [npc.keeper] : [])));
    expect(new Set(keepers.map((k) => k.id)).size).toBe(keepers.length);
    expect(keepers.flatMap((k) => (k.badge ? [k.badge] : [])).sort()).toEqual(['anchor', 'anvil', 'gale']);
    expect(Object.entries(BADGES)).toEqual([['gale', 'Gale'], ['anchor', 'Anchor'], ['anvil', 'Anvil']]);
    for (const { name, team, prize, after } of keepers) {
      expect(team.length, name).toBeGreaterThan(0);
      expect(team.length, name).toBeLessThanOrEqual(6);
      for (const [species, level] of team) {
        expect(SPECIES[species], name).toBeDefined();
        expect(level, name).toBeGreaterThanOrEqual(1);
      }
      expect(prize, name).toBeGreaterThan(0);
      expect(after.length, name).toBeGreaterThan(0);
    }
  });

  it('has a nurse, a clerk and a door to each', () => {
    const roles = maps.flatMap(([id, map]) => map.npcs.filter((n) => n.role).map((n) => `${id}:${n.role}`));
    expect(roles.sort()).toEqual([
      'driftquayRest:nurse', 'driftquayShop:clerk', 'kilnscarRest:nurse', 'kilnscarShop:clerk', 'rest:nurse', 'shop:clerk',
    ]);
    for (const id of ['rest', 'shop']) expect(MAPS.town.warps.some((w) => w.to === id)).toBe(true);
    for (const id of ['driftquayRest', 'driftquayShop']) expect(MAPS.driftquay.warps.some((w) => w.to === id)).toBe(true);
    for (const id of ['kilnscarRest', 'kilnscarShop']) expect(MAPS.kilnscar.warps.some((w) => w.to === id)).toBe(true);
  });

  it('gives every clerk a stock of real items, and the Mosswick shop its first three', () => {
    const clerks = maps.flatMap(([, map]) => map.npcs.filter((n) => n.role === 'clerk'));
    for (const { stock } of clerks) {
      expect(stock!.length).toBeGreaterThan(0);
      expect(new Set(stock).size).toBe(stock!.length);
      for (const id of stock!) expect(ITEMS[id], id).toBeDefined();
    }
    expect(MAPS.shop.npcs.find((n) => n.role === 'clerk')!.stock).toEqual(['snare', 'tonic', 'bigTonic']);
    expect(MAPS.driftquayShop.npcs.find((n) => n.role === 'clerk')!.stock)
      .toEqual(['snare', 'tonic', 'bigTonic', 'braidSnare', 'wakeSalts']);
  });

  it('sells all seven items in Kilnscar, snares first, then tonics, at the prices agreed', () => {
    const { stock } = MAPS.kilnscarShop.npcs.find((n) => n.role === 'clerk')!;
    expect(stock!.map((id) => [ITEMS[id].name, ITEMS[id].price])).toEqual([
      ['Snare', 15], ['Braid Snare', 40], ['Riveted Snare', 90], ['Tonic', 20], ['Big Tonic', 50], ['Kettle Tonic', 100], ['Wake Salts', 120],
    ]);
    expect([...stock!].sort()).toEqual(Object.keys(ITEMS).sort());
  });

  it.each(['rivetedSnare', 'kettleTonic'])('has %s in Kilnscar, from the shop or for a side quest, and nowhere else', (item) => {
    expect(maps.filter(([, map]) => map.npcs.some((n) => n.stock?.includes(item))).map(([id]) => id)).toEqual(['kilnscarShop']);
    for (const { reward, town } of Object.values(QUESTS)) if (item in reward.items) expect(town).toBe('Kilnscar');
    resetPlayer();
    expect(player.bag).not.toHaveProperty(item);
  });

  it.each(maps)('%s is a rectangle of known tiles that fills the screen', (_, map) => {
    expect(map.rows.length).toBeGreaterThanOrEqual(9);
    expect(map.rows[0].length).toBeGreaterThanOrEqual(10);
    for (const row of map.rows) {
      expect(row).toHaveLength(map.rows[0].length);
      expect(row).toMatch(/^[.,;TWRHDSFBPMKG]+$/);
    }
  });

  it.each(open)('%s has warps that land on a free tile', (_, map) => {
    for (const warp of map.warps) {
      expect(canWalk(map, warp.x, warp.y), `warp ${warp.x},${warp.y}`).toBe(true);
      const target = mapFor(warp.to, Object.keys(BADGES));
      expect(canWalk(target, warp.tx, warp.ty), `target of ${warp.x},${warp.y}`).toBe(true);
      expect(warpAt(target, warp.tx, warp.ty)).toBeUndefined();
      expect(directions).toContain(warp.facing);
    }
  });

  it.each(open)('%s lets every arrival reach each warp, sign and person', (id, map) => {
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
    for (const npc of map.npcs) {
      for (const spot of [npc, ...(npc.gate ? [npc.gate] : [])]) expect('.,;F').toContain(tileAt(map, spot.x, spot.y));
    }
    map.rows.forEach((row, y) => {
      [...row].forEach((tile, x) => {
        if (tile === 'S') expect(map.signs.some((s) => s.x === x && s.y === y), `sign ${x},${y}`).toBe(true);
        if (tile === 'G') expect(warpAt(map, x, y), `gate ${x},${y}`).toBeDefined();
        if (tile === 'D') expect([...map.warps, ...map.signs].some((t) => t.x === x && t.y === y), `door ${x},${y}`).toBe(true);
      });
    });
  });

  it.each(maps)('%s has something to say on every sign and person', (_, map) => {
    for (const { text } of [...map.signs, ...map.npcs]) expect(text.length, text).toBeGreaterThan(0);
  });
});

describe('fast travel', () => {
  it('works from the open sky only', () => {
    expect(Object.keys(MAPS).filter(isOutdoors).sort()).toEqual(['climb', 'driftquay', 'kilnscar', 'marram', 'route', 'town']);
  });

  it('has the three towns in the order the road meets them', () => {
    expect(TOWNS.map((t) => t.name)).toEqual(['Mosswick', 'Driftquay', 'Kilnscar']);
  });

  it.each(TOWNS)('sets the player down on a free tile outside the $name Rest House door', ({ id, restHouse }) => {
    const spot = travelSpot(id);
    expect(spot.map).toBe(id);
    for (const badges of [[], Object.keys(BADGES)]) {
      const map = mapFor(id, badges);
      expect(canWalk(map, spot.x, spot.y), `badges ${badges}`).toBe(true);
      expect(warpAt(map, spot.x, spot.y)).toBeUndefined();
    }
    expect(warpAt(MAPS[id], spot.x, spot.y - 1)!.to, 'the door is right behind').toBe(restHouse);
  });
});

describe('first visits', () => {
  it('puts a town on the Way Chart the first time the player is in it, and once only', () => {
    resetPlayer();
    const who = structuredClone(player);
    for (const map of ['route', 'marram', 'climb']) visit(who, map);
    expect(who.visited).toEqual(['town']);
    for (const map of ['driftquay', 'driftquayRest', 'driftquay', 'rest', 'climb']) visit(who, map);
    expect(who.visited, 'the climb alone does not count as Kilnscar').toEqual(['town', 'driftquay']);
    for (const map of ['kilnscar', 'kilnscarShop', 'kilnscar']) visit(who, map);
    expect(who.visited).toEqual(['town', 'driftquay', 'kilnscar']);
  });
});

describe('side quest places', () => {
  it('puts each cork float on open ground, out of the tall grass, where it can be walked to', () => {
    const floats = MAPS.marram.floats!;
    expect(new Set(floats.map((f) => f.id)).size).toBe(3);
    const seen = reachable(MAPS.marram, 7, 20);
    for (const { id, x, y } of floats) {
      expect('.,', id).toContain(tileAt(MAPS.marram, x, y));
      expect(seen.has(`${x},${y}`), id).toBe(true);
    }
  });

  it('puts the three quest people where no roof hides them', () => {
    const people = MAPS.driftquay.npcs.filter((n) => n.quest);
    expect(people.map((n) => n.quest).sort()).toEqual(['floats', 'ledger', 'note']);
    for (const { x, y, quest } of people) {
      for (const below of [1, 2]) expect(tileAt(MAPS.driftquay, x, y + below), quest).not.toBe('R');
    }
  });

  it('puts each flock bell on open ground on Heather Climb, off the road, in plain view, one to each stretch of the climb', () => {
    const bells = MAPS.climb.floats!;
    expect(new Set(bells.map((b) => b.id)).size).toBe(3);
    const seen = reachable(MAPS.climb, 1, 19);
    for (const { id, x, y } of bells) {
      expect(tileAt(MAPS.climb, x, y), id).toBe('.');
      expect(seen.has(`${x},${y}`), id).toBe(true);
      expect('KT', `${id}: nothing tall in front of it`).not.toContain(tileAt(MAPS.climb, x, y + 1));
      expect([npcAt(MAPS.climb, x, y), signAt(MAPS.climb, x, y), warpAt(MAPS.climb, x, y)], id).toEqual([undefined, undefined, undefined]);
    }
    const streams = [6, 15];
    expect(bells.map(({ y }) => streams.filter((stream) => y > stream).length).sort()).toEqual([0, 1, 2]);
  });

  it('puts Senara, Old Marl and Tibb in Kilnscar, where they can be talked to and cut nothing off', () => {
    const town = MAPS.kilnscar;
    const people = town.npcs.filter((n) => n.quest);
    expect(people.map((n) => n.quest).sort()).toEqual(['bells', 'hook', 'pages']);
    const without = { ...town, npcs: town.npcs.filter((n) => !n.quest) };
    const now = reachable(town, 7, 15);
    const before = reachable(without, 7, 15);
    for (const { x, y } of people) before.delete(`${x},${y}`);
    expect([...now].sort()).toEqual([...before].sort());
    for (const { x, y, quest } of people) {
      const beside = Object.values(STEP).filter((s) => now.has(`${x + s.x},${y + s.y}`));
      expect(beside.length, quest).toBeGreaterThan(0);
    }
    expect(MAPS.driftquay.npcs.filter((n) => n.recipient).map((n) => [n.quest, n.recipient])).toEqual([['floats', 'hook']]);
  });
});

describe('the road north of Fernway', () => {
  const south = { x: 7, y: 18 };
  const through = (badges: string[]) => reachable(mapFor('route', badges), south.x, south.y).has('7,0');

  it('is closed without the Gale Badge and open with it', () => {
    expect(warpAt(MAPS.route, 7, 0)!.to).toBe('marram');
    expect(through([])).toBe(false);
    expect(through(['gale'])).toBe(true);
  });

  it('has Woodcutter Osk say why before, and wave the player on after', () => {
    expect(npcAt(mapFor('route', []), 7, 1)!.text).toContain('WITHOUT THE GALE BADGE');
    expect(npcAt(mapFor('route', ['gale']), 7, 1)).toBeUndefined();
    expect(npcAt(mapFor('route', ['gale']), 8, 2)!.text).toContain('MARRAM PATH NORTH TO DRIFTQUAY');
    expect(npcAt(MAPS.route, 7, 1), 'the stored map is untouched').toBeDefined();
  });
});

describe('the road east of Driftquay', () => {
  const through = (badges: string[]) => reachable(mapFor('driftquay', badges), 7, 15).has('15,7');

  it('is closed without the Anchor Badge and open with it', () => {
    expect(warpAt(MAPS.driftquay, 15, 7)!.to).toBe('climb');
    for (const badges of [[], ['gale']]) expect(through(badges), `badges ${badges}`).toBe(false);
    for (const badges of [['anchor'], ['gale', 'anchor']]) expect(through(badges), `badges ${badges}`).toBe(true);
  });

  it('is buried under a rockfall until then', () => {
    expect(tileAt(mapFor('driftquay', ['gale']), 15, 7)).toBe('K');
    expect(tileAt(mapFor('driftquay', ['gale', 'anchor']), 15, 7)).toBe(',');
    expect(tileAt(MAPS.driftquay, 15, 7), 'the stored map is untouched').toBe(',');
  });

  it('has Roadmender Hask say why before, and wave the player on after', () => {
    const before = npcAt(mapFor('driftquay', ['gale']), 14, 7)!;
    for (const part of ['ROCKFALL', 'ANCHOR BADGE', 'LEADER ORIEL', 'TRIAL HALL']) expect(before.text).toContain(part);
    const map = mapFor('driftquay', ['gale', 'anchor']);
    expect(npcAt(map, 14, 7)).toBeUndefined();
    const { x, y, text } = map.npcs.find((n) => n.gate)!;
    expect(text).toContain('HEATHER CLIMB');
    expect(text).toContain('KILNSCAR');
    expect(text, 'the gate at the top is open now').not.toMatch(/SHUT/);
    for (const below of [1, 2]) expect(tileAt(map, x, y + below), 'no roof hides them').not.toBe('R');
  });
});

/** The lowest level in the second Trial Hall. */
const SECOND_HALL_LEVEL = 17;

describe('Marram Path', () => {
  const { wild, npcs, encounterRate } = MAPS.marram ?? { wild: [], npcs: [], encounterRate: 0 };
  const fernwayTop = Math.max(...MAPS.route.wild!.map((w) => w.max));

  it('has the five creatures of its Field Guide hints, with Glimbuoy rare', () => {
    expect(Object.fromEntries(wild!.map((w) => [w.species, w.weight])))
      .toEqual({ tidecap: 27, sedgit: 28, whiffet: 24, flintling: 18, glimbuoy: 3 });
    expect(encounterRate).toBeGreaterThan(0);
  });

  it('has Keepers Ebba, Isla and Corm', () => {
    expect(npcs.flatMap((n) => (n.keeper ? [n.keeper.name] : []))).toEqual(['Keeper Ebba', 'Keeper Isla', 'Keeper Corm']);
  });

  it('is tougher than Fernway and easier than the second Trial Hall', () => {
    const levels = [...wild!.flatMap((w) => [w.min, w.max]), ...npcs.flatMap((n) => n.keeper?.team.map(([, at]) => at) ?? [])];
    expect(Math.min(...levels)).toBeGreaterThan(fernwayTop);
    expect(Math.max(...levels)).toBeLessThan(SECOND_HALL_LEVEL);
  });
});

describe('Heather Climb', () => {
  const { wild, npcs, signs, warps, rows, encounterRate } = MAPS.climb
    ?? { wild: [], npcs: [], signs: [], warps: [], rows: [], encounterRate: 0 };
  const keepers = npcs.flatMap((n) => (n.keeper ? [n.keeper] : []));

  it('has the five creatures of its Field Guide hints, adding up to 100, with Crooklume rare', () => {
    expect(Object.fromEntries(wild!.map((w) => [w.species, w.weight])))
      .toEqual({ beckling: 28, cairnip: 25, swivane: 24, huffkin: 20, crooklume: 3 });
    expect(wild!.reduce((sum, w) => sum + w.weight, 0)).toBe(100);
    expect(encounterRate).toBe(MAPS.marram.encounterRate);
  });

  it('keeps every wild creature and every Keeper between levels 20 and 23', () => {
    const levels = [...wild!.flatMap((w) => [w.min, w.max]), ...keepers.flatMap((k) => k.team.map(([, at]) => at))];
    expect([Math.min(...levels), Math.max(...levels)]).toEqual([20, 23]);
  });

  it('has Keepers Brindle, Fallow and Heddle, for more than the Marram Path Keepers and less than their rematches', () => {
    expect(keepers.map((k) => k.name)).toEqual(['Keeper Brindle', 'Keeper Fallow', 'Keeper Heddle']);
    const marram = MAPS.marram.npcs.flatMap((n) => (n.keeper ? [n.keeper] : []));
    keepers.forEach(({ prize, team }, i) => {
      expect(prize).toBeGreaterThan(marram[i].prize);
      expect(prize).toBeLessThan(marram[i].rematch!.prize);
      expect(team).toHaveLength(marram[i].team.length);
    });
  });

  it('has a road from Driftquay to the gate that stays out of the heather', () => {
    const [way] = MAPS.driftquay.warps.filter((w) => w.to === 'climb');
    const noHeather = { ...MAPS.climb, rows: rows.map((row) => row.replaceAll(';', 'T')) };
    const seen = reachable(noHeather, way.tx, way.ty);
    for (const x of [7, 8]) expect(seen.has(`${x},1`), `below the gate at ${x}`).toBe(true);
  });

  it("ends at Kilnscar's gate: open, both tiles of it, with a way back out of town", () => {
    expect(rows[0].slice(7, 9)).toBe('GG');
    for (const x of [7, 8]) {
      expect(canWalk(MAPS.climb, x, 0)).toBe(true);
      expect(signAt(MAPS.climb, x, 0), 'the notice is gone').toBeUndefined();
      expect(warpAt(MAPS.climb, x, 0)).toMatchObject({ to: 'kilnscar', tx: x, facing: 'up' });
      expect(MAPS.kilnscar.warps).toContainEqual({ x, y: MAPS.kilnscar.rows.length - 1, to: 'climb', tx: x, ty: 1, facing: 'down' });
    }
    expect(new Set(warps.map((w) => w.to))).toEqual(new Set(['driftquay', 'kilnscar']));
  });

  it('has a new notice by the gate, and nobody left who calls it shut', () => {
    expect(signAt(MAPS.climb, 9, 1)!.text).toMatch(/KILNSCAR.*GATE IS OPEN/);
    expect(npcs.some((n) => !n.keeper && /GATE IS OPEN/.test(n.text)), 'someone beside it says so too').toBe(true);
    for (const { text } of [...signs, ...npcs]) expect(text).not.toMatch(/SHUT/);
  });
});

describe('Kilnscar', () => {
  const town: GameMap = MAPS.kilnscar ?? { rows: [], encounterRate: 0, warps: [], signs: [], npcs: [] };
  const door = { x: 7, y: 3 };

  it('has its Trial Hall open, with nobody left waiting outside it and no word of it being shut', () => {
    expect(tileAt(town, door.x, door.y)).toBe('D');
    expect(signAt(town, door.x, door.y), 'the notice on the door is gone').toBeUndefined();
    expect(warpAt(town, door.x, door.y)).toMatchObject({ to: 'kilnscarHall', facing: 'up' });
    const words = [...town.signs, ...town.npcs].map((t) => t.text).join(' ');
    expect(words).not.toMatch(/SHUT|CLINKER|TANSY/);
    expect(town.signs.some((s) => /KILNSCAR TRIAL HALL.*OPEN.*INGLE/.test(s.text))).toBe(true);
    for (const x of [door.x - 1, door.x, door.x + 1]) expect(canWalk(town, x, door.y + 1), `before the door at ${x}`).toBe(true);
  });

  it('has someone by the hall say that a Brine critter makes it easier, which is true', () => {
    const [hint, ...more] = town.npcs.filter((n) => /BRINE CRITTER/.test(n.text));
    expect(more).toEqual([]);
    expect(Math.abs(hint.x - door.x) + Math.abs(hint.y - door.y - 1), 'steps from the doorstep').toBeLessThanOrEqual(2);
    for (const { keeper } of MAPS.kilnscarHall.npcs) {
      for (const [species] of keeper!.team) {
        expect(typeMultiplier('brine', SPECIES[species].type), species).toBe(2);
        expect(typeMultiplier(SPECIES[species].type, 'brine'), species).toBe(0.5);
      }
    }
    expect(hint.text).toContain('BECKLING'); // the one it names, and where
    expect(MAPS.climb.wild!.some((w) => w.species === 'beckling')).toBe(true);
    expect(SPECIES.beckling.type).toBe('brine');
  });

  it('has nobody to battle, no wild creatures and no badge to win', () => {
    expect(town.encounterRate).toBe(0);
    expect(town.rows.join('')).not.toContain(';');
    for (const npc of town.npcs) expect([npc.keeper, npc.gate, npc.recipient]).toEqual([undefined, undefined, undefined]);
  });

  it('stands everyone where no roof hides them', () => {
    expect(town.npcs.length).toBeGreaterThan(2);
    for (const { x, y } of town.npcs) {
      // Nor beside one: from the far side of the road, the eaves would cut them in half.
      for (const [dx, dy] of [[0, 1], [0, 2], [-1, 0], [1, 0]]) expect(tileAt(town, x + dx, y + dy), `${x},${y}`).not.toBe('R');
    }
  });
});

describe('Driftquay', () => {
  it('leaves a row of open ground between its cross street and the south houses', () => {
    const { rows } = MAPS.driftquay;
    const street = rows.findIndex((row) => row.startsWith('W,,,,'));
    expect(street).toBeGreaterThan(0);
    expect(rows[street + 1]).not.toContain('R');
    expect(rows[street + 2]).toContain('R'); // the houses start one row further down
  });

  it('has its Trial Hall open, with nobody left waiting outside it', () => {
    const town = MAPS.driftquay;
    expect(tileAt(town, 6, 5)).toBe('D');
    expect(warpAt(town, 6, 5)!.to).toBe('driftquayHall');
    expect(signAt(town, 6, 5)).toBeUndefined();
    const words = [...town.signs, ...town.npcs].map((t) => t.text).join(' ');
    expect(words).not.toMatch(/SHUT|SKERRY|NELL/);
    expect(town.signs.some((s) => s.text.includes('DRIFTQUAY TRIAL HALL'))).toBe(true);
  });

  it('has someone by the hall say that a Moss critter makes it easier, which is true', () => {
    const [hint, ...more] = MAPS.driftquay.npcs.filter((n) => /MOSS CRITTER/.test(n.text));
    expect(more).toEqual([]);
    expect(Math.abs(hint.x - 6) + Math.abs(hint.y - 6), 'steps from the doorstep').toBeLessThanOrEqual(2);
    for (const { keeper } of MAPS.driftquayHall.npcs) {
      for (const [species] of keeper!.team) expect(typeMultiplier('moss', SPECIES[species].type), species).toBe(2);
    }
    expect(MAPS.marram.wild!.some((w) => w.species === 'sedgit')).toBe(true); // the one it names, and where
    expect(SPECIES.sedgit.type).toBe('moss');
  });
});

describe('the Driftquay Trial Hall', () => {
  const keepers = (MAPS.driftquayHall?.npcs ?? []).flatMap((npc) => (npc.keeper ? [npc.keeper] : []));
  const named = (name: string) => keepers.find((k) => k.name === name)!;

  it('is led by Oriel, who gives the Anchor Badge and fields a team of levels 20 to 22', () => {
    const oriel = named('Leader Oriel');
    expect(oriel.badge).toBe('anchor');
    const levels = oriel.team.map(([, level]) => level);
    expect([Math.min(...levels), Math.max(...levels)]).toEqual([20, 22]);
  });

  it('has Skerry and Nell as battle Keepers at levels 17 and 18, who give no badge', () => {
    for (const name of ['Keeper Skerry', 'Keeper Nell']) {
      expect(named(name).badge, name).toBeUndefined();
      for (const [, level] of named(name).team) expect([17, 18], name).toContain(level);
    }
  });

  it('fields only Brine critters', () => {
    expect(keepers).toHaveLength(3);
    for (const { name, team } of keepers) for (const [species] of team) expect(SPECIES[species].type, name).toBe('brine');
  });
});

describe('the Kilnscar Trial Hall', () => {
  const { npcs, rows, warps }: GameMap = MAPS.kilnscarHall ?? { rows: [], encounterRate: 0, warps: [], signs: [], npcs: [] };
  const keepers = npcs.flatMap((npc) => (npc.keeper ? [npc.keeper] : []));

  it('has the team and prize proposed for each of its three Keepers', () => {
    expect(Object.fromEntries(keepers.map(({ name, team, prize }) => [name, `${team.map(([s, l]) => `${s} ${l}`).join(', ')} = ${prize}`]))).toEqual({
      'Keeper Clinker': 'huffkin 25, flintmail 26 = 380',
      'Keeper Tansy': 'lanterlo 26, huffurnace 27 = 420',
      'Leader Ingle': 'bonfang 28, flintmail 29, huffurnace 30 = 900',
    });
  });

  it('is led by Ingle alone, who gives the Anvil Badge, and pays more than any first battle before it', () => {
    expect(keepers.flatMap(({ name, badge }) => (badge ? [[name, badge]] : []))).toEqual([['Leader Ingle', 'anvil']]);
    const elsewhere = maps.flatMap(([id, map]) => (id === 'kilnscarHall' ? [] : map.npcs.flatMap((n) => (n.keeper ? [n.keeper.prize] : []))));
    expect(keepers.find((k) => k.badge)!.prize).toBeGreaterThan(Math.max(...elsewhere));
  });

  it('fields only Ember critters, each as grown as its level says', () => {
    for (const { name, team, rematch } of keepers) {
      for (const [species, level] of [...team, ...rematch!.team]) {
        expect(SPECIES[species].type, name).toBe('ember');
        expect(SPECIES[species].evolves?.level ?? 99, `${name}: ${species} ${level}`).toBeGreaterThan(level);
        const from = Object.values(SPECIES).find((s) => s.evolves?.into === species);
        expect(from?.evolves?.level ?? 0, `${name}: ${species} ${level}`).toBeLessThanOrEqual(level);
      }
    }
  });

  it('is a foundry with molten channels, and its door leads back to the doorstep in town', () => {
    expect(rows.join('')).toContain('W');
    expect(rows.join('')).toContain('P');
    for (const { to, tx, ty, facing } of warps) expect([to, tx, ty, facing]).toEqual(['kilnscar', 7, 4, 'down']);
    expect(warps).toHaveLength(2);
  });
});

describe('Rest Houses', () => {
  const MOSSWICK = { map: 'rest', x: 4, y: 3, facing: 'up' };

  /** A new game whose whole team has just fainted. */
  const loser = (): Player => {
    resetPlayer();
    const mine = createCreature('kindlet', 5);
    mine.hp = 0;
    return Object.assign(structuredClone(player), { party: [mine] });
  };

  it('wakes a beaten player at the Mosswick nurse, healed, when no other Rest House has been used', () => {
    const who = loser();
    expect(loseBattle(who)).toEqual(MOSSWICK);
    expect(who.party[0].hp).toBe(who.party[0].maxHp);
  });

  it('wakes them at the last Rest House used, not always Mosswick', () => {
    const who = loser();
    restAt(who, 'driftquayRest');
    expect(who.party[0].hp, 'resting heals').toBe(who.party[0].maxHp);
    expect(loseBattle(who)).toEqual({ ...MOSSWICK, map: 'driftquayRest' });
    restAt(who, 'kilnscarRest');
    expect(loseBattle(who)).toEqual({ ...MOSSWICK, map: 'kilnscarRest' });
    restAt(who, 'rest');
    expect(loseBattle(who)).toEqual(MOSSWICK);
  });

  it('does not move the waking place to Kilnscar for walking in, only for resting there', () => {
    const who = loser();
    restAt(who, 'driftquayRest');
    for (const map of ['kilnscar', 'kilnscarRest']) visit(who, map);
    expect(loseBattle(who).map).toBe('driftquayRest');
  });

  it.each(['rest', 'driftquayRest', 'kilnscarRest'])('stands the player on a free tile facing the nurse in %s', (id) => {
    const who = loser();
    restAt(who, id);
    const { x, y, facing } = loseBattle(who);
    expect(canWalk(MAPS[id], x, y)).toBe(true);
    expect(npcAt(MAPS[id], x + STEP[facing].x, y + STEP[facing].y)!.role).toBe('nurse');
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
