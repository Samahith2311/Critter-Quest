import { describe, expect, it } from 'vitest';
import { canSave, loadGame, readSave, SAVE_KEY, saveGame, type SaveStore } from './save';
import { afterBattle, keeperTeam, rematchOpen, startBattle, takeTurn } from './battle';
import { newsFor } from './news';
import { buy } from './shop';
import { createCreature, MOVES, player as livePlayer, resetPlayer, SPECIES, statsFor, type Player } from './creature';
import { BADGES, canWalk, loseBattle, mapFor, MAPS, START, warpAt, type Location } from './world';
import v1Badge from './fixtures/save-v1-badge.json';
import v1NewGame from './fixtures/save-v1-new-game.json';
import v2Gale from './fixtures/save-v2-gale.json';
import v2Two from './fixtures/save-v2-two-badges.json';
import v2BeforeOriel from './fixtures/save-v2-before-oriel.json';
import v2Finished from './fixtures/save-v2-finished.json';

const memory = (): SaveStore & { data: Record<string, string> } => {
  const data: Record<string, string> = {};
  return { data, getItem: (key) => data[key] ?? null, setItem: (key, value) => void (data[key] = value) };
};

const sample = (): Player => {
  const lead = createCreature('kindlet', 12);
  lead.hp = 7;
  lead.uses.cinderFlick = 3;
  return {
    party: [lead, createCreature('pipwing', 4)],
    storage: [createCreature('mossop', 6)],
    bag: { snare: 4, tonic: 0, bigTonic: 2 },
    seen: ['kindlet', 'pipwing', 'mossop'],
    caught: ['kindlet', 'pipwing'],
    money: 321,
    badges: ['gale'],
    beaten: ['route-wren', 'hall-fenn'],
    restHouse: 'rest',
    visited: ['town'],
    rematched: [],
    quests: {},
    floats: [],
    told: [],
  };
};
const where: Location = { map: 'route', x: 7, y: 10, facing: 'left' };

/** A store that already holds this save. */
const holding = (saved: unknown): SaveStore => ({ getItem: () => JSON.stringify(saved), setItem: () => undefined });

/** Saves, lets `damage` break the stored JSON, and returns what a load makes of it. */
const reload = (damage: (saved: any) => void) => {
  const store = memory();
  saveGame(store, sample(), where);
  const saved = JSON.parse(store.data[SAVE_KEY]);
  damage(saved);
  store.data[SAVE_KEY] = JSON.stringify(saved);
  return readSave(store);
};

describe('save and load', () => {
  it('keeps the team, storage, move uses, items, money, Field Guide, badge, Keepers and position', () => {
    const store = memory();
    const before = sample();
    expect(saveGame(store, before, where)).toBe('saved');

    const target: Player = { party: [], storage: [], bag: {}, seen: [], caught: [], money: 0, badges: [], beaten: [], restHouse: '', visited: [], rematched: [], quests: {}, floats: [], told: ['eastRoad'] };
    expect(loadGame(store, target)).toEqual(where);
    expect(target).toEqual(before);
    expect(target.party[0]).toMatchObject({ hp: 7, uses: { cinderFlick: 3 } });
  });

  it('loads into the player every scene shares', () => {
    const store = memory();
    saveGame(store, sample(), START);
    resetPlayer();
    expect(livePlayer.party).toEqual([]);
    loadGame(store, livePlayer);
    expect(livePlayer.money).toBe(321);
    resetPlayer();
    expect(livePlayer).toMatchObject({ money: 100, badges: [], beaten: [], bag: { snare: 5 } });
  });

  it('finds nothing when there is no save, broken JSON or another version', () => {
    expect(readSave(memory())).toBeNull();
    expect(readSave(null)).toBeNull();
    const store = memory();
    store.data[SAVE_KEY] = '{not json';
    expect(readSave(store)).toBeNull();
    expect(reload(() => {})).not.toBeNull();
  });

  it('has a version number, and will not read a save from a newer game or without one', () => {
    const store = memory();
    saveGame(store, sample(), where);
    expect(JSON.parse(store.data[SAVE_KEY]).version).toBe(3);
    for (const version of [4, 0, 1.5, '3', null]) expect(reload((s) => (s.version = version)), `${version}`).toBeNull();
    expect(reload((s) => delete s.version)).toBeNull();
  });

  it('refuses a save that fails any check, and leaves the player alone', () => {
    const bad: ((saved: any) => void)[] = [
      (s) => (s.player.party[0] = 'kindlet'),
      (s) => (s.player.party[0].species = 7),
      (s) => (s.player.party = {}),
      (s) => (s.player.party[0].level = 101),
      (s) => (s.player.party[0].moves = 'cinderFlick'),
      (s) => (s.player.party[0].moves = [7]),
      (s) => (s.player.party[0].moves = ['cinderFlick', 'cinderFlick']),
      (s) => (s.player.party[0].hp = -1),
      (s) => (s.player.party[0].hp = 6.5),
      (s) => (s.player.party[0].uses.cinderFlick = -1),
      (s) => (s.player.party[0].uses.cinderFlick = 'all'),
      (s) => delete s.player.party[0].uses.cinderFlick,
      (s) => (s.player.party = []),
      (s) => s.player.party.forEach((c: any) => (c.hp = 0)),
      (s) => (s.player.party = Array(7).fill(s.player.party[0])),
      (s) => (s.player.bag.snare = -1),
      (s) => (s.player.bag.snare = 'many'),
      (s) => (s.player.bag = []),
      (s) => (s.player.money = 'rich'),
      (s) => (s.player.badges = 'gale'),
      (s) => (s.player.badges = [1]),
      (s) => (s.player.beaten = [3]),
      (s) => (s.player.seen = [null]),
      (s) => (s.player.caught = 'kindlet'),
      (s) => (s.player.party = s.player.party.map((c: any) => ({ ...c, species: 'nobody' }))), // no creature left
      (s) => (s.where.map = 'moon'),
      (s) => (s.where.x = -1),
      (s) => (s.where.y = 'north'),
      (s) => (s.where.facing = 'sideways'),
      (s) => delete s.player,
    ];
    for (const [i, damage] of bad.entries()) expect(reload(damage), `case ${i}`).toBeNull();

    const store = memory();
    store.data[SAVE_KEY] = '{"version":1,"player":{}}';
    const target = sample();
    expect(loadGame(store, target)).toBeNull();
    expect(target).toEqual(sample());
  });

  it('drops a Keeper that no longer exists and keeps the rest', () => {
    const loaded = reload((s) => (s.player.beaten = ['route-wren', 'removed-keeper', 'hall-fenn', 'constructor']))!;
    expect(loaded.player.beaten).toEqual(['route-wren', 'hall-fenn']);
    expect(loaded.player).toEqual(sample());
    expect(loaded.where).toEqual(where);
  });

  it('drops an item that no longer exists and keeps the rest', () => {
    const loaded = reload((s) => Object.assign(s.player.bag, { oldTonic: 3, constructor: 1 }))!;
    expect(loaded.player.bag).toEqual(sample().bag);
  });

  it('drops a creature that no longer exists from the team, storage and Field Guide', () => {
    const loaded = reload((s) => {
      s.player.party.unshift({ ...s.player.party[0], species: 'removedcritter' });
      s.player.storage.push({ ...s.player.storage[0], species: 'constructor' });
      s.player.seen.push('removedcritter');
      s.player.caught.push('removedcritter');
    })!;
    expect(loaded.player).toEqual(sample());
  });

  it('drops a move that no longer exists, and a creature left with none', () => {
    const loaded = reload((s) => {
      s.player.party[0].moves[3] = 'removedMove';
      s.player.party[0].uses.removedMove = 5;
      s.player.party[1].moves = ['removedMove'];
    })!;
    const lead = sample().party[0];
    const forgotten = lead.moves.pop()!;
    delete lead.uses[forgotten];
    expect(loaded.player.party).toEqual([lead]);
    expect(loaded.player.storage).toEqual(sample().storage);
  });

  it('loads an old save that names a removed Keeper', () => {
    const store = memory();
    store.data[SAVE_KEY] = JSON.stringify({
      version: 1,
      player: { ...sample(), badges: undefined, badge: true, beaten: ['route-ash', 'route-wren', 'hall-mica'] },
      where,
    });
    const target = sample();
    target.beaten = [];
    expect(loadGame(store, target)).toEqual(where);
    expect(target.beaten).toEqual(['route-wren']);
    expect(target.money).toBe(321);
  });

  it('takes stats from the species data, not the file', () => {
    const loaded = reload((s) => (s.player.party[0].atk = 999))!;
    expect(loaded.player.party[0].atk).toBe(createCreature('kindlet', 12).atk);
  });

  it('still loads a save written by the first release (version 1)', () => {
    // Written out by hand in the format the game has saved since phase 5; later versions must keep reading it.
    const firstRelease = '{"version":1,"player":{"party":[{"species":"kindlet","level":12,"xp":1728,"hp":7,"maxHp":40,'
      + '"atk":20,"def":15,"spd":21,"moves":["coalNip","draftPeck","sootPuff","kilnRush"],'
      + '"uses":{"coalNip":3,"draftPeck":30,"sootPuff":25,"kilnRush":15}}],"storage":[],'
      + '"bag":{"snare":4,"tonic":0,"bigTonic":2},"seen":["kindlet","mossop"],"caught":["kindlet"],"money":321,'
      + '"badge":false,"beaten":["route-wren"]},"where":{"map":"route","x":7,"y":10,"facing":"left"}}';
    const loaded = readSave({ getItem: () => firstRelease, setItem: () => undefined });
    expect(loaded?.where).toEqual({ map: 'route', x: 7, y: 10, facing: 'left' });
    expect(loaded?.player.party[0]).toMatchObject({ species: 'kindlet', level: 12, hp: 7, uses: { coalNip: 3 } });
    expect(loaded?.player).toMatchObject({ money: 321, badges: [], beaten: ['route-wren'], bag: { snare: 4, bigTonic: 2 } });
  });

  // The two fixtures were written by the version 1 game itself: one from its menu, one by its saveGame after
  // beating every Keeper. Never regenerate them.
  it.each([
    ['a new game', v1NewGame, [] as string[]],
    ['every Keeper beaten', v1Badge, ['gale']],
  ])('migrates a version 1 save (%s) without losing anything', (_, fixture, badges) => {
    const loaded = readSave(holding(fixture))!;
    const { badge: _old, party, storage, ...rest } = fixture.player;
    expect(loaded.where).toEqual(fixture.where);
    expect(loaded.player).toMatchObject({ ...rest, badges });
    expect(loaded.player).not.toHaveProperty('badge');
    for (const [now, then] of [[loaded.player.party, party], [loaded.player.storage, storage]] as const) {
      expect(now.map(({ species, level, xp, moves }) => ({ species, level, xp, moves })))
        .toEqual(then.map(({ species, level, xp, moves }) => ({ species, level, xp, moves })));
      now.forEach((creature, i) => {
        expect(creature.hp).toBe(Math.min(then[i].hp, creature.maxHp));
        for (const move of creature.moves) {
          const saved = (then[i].uses as Record<string, number>)[move];
          expect(creature.uses[move], move).toBe(Math.min(saved, MOVES[move].uses!));
        }
      });
    }

    const store = memory();
    saveGame(store, loaded.player, loaded.where);
    expect(JSON.parse(store.data[SAVE_KEY]).version).toBe(3);
    expect(readSave(store)).toEqual(loaded);
  });

  it('refuses a version 1 save whose badge is not true or false', () => {
    for (const badge of [1, 'gale', undefined]) {
      expect(readSave(holding({ ...v1Badge, player: { ...v1Badge.player, badge } })), `${badge}`).toBeNull();
    }
  });

  it('lowers HP and move uses to a maximum that a balance change has reduced', () => {
    const { hp } = SPECIES.bonfang.base;
    const { uses } = MOVES.sootPuff;
    try {
      SPECIES.bonfang.base.hp = 30;
      MOVES.sootPuff.uses = 10;
      const lead = readSave(holding(v1Badge))!.player.party[0];
      expect(v1Badge.player.party[0].hp).toBeGreaterThan(statsFor('bonfang', 30).maxHp);
      expect(lead.hp).toBe(statsFor('bonfang', 30).maxHp);
      expect(lead.uses).toEqual({ draftPeck: 30, sootPuff: 10, kilnRush: 14, pyreCrash: 0 });
    } finally {
      SPECIES.bonfang.base.hp = hp;
      MOVES.sootPuff.uses = uses;
    }
  });

  /** Runs `check` while a map change has put trees on these tiles. */
  const withTrees = (map: string, tiles: [number, number][], check: () => void) => {
    const before = [...MAPS[map].rows];
    try {
      for (const [x, y] of tiles) MAPS[map].rows[y] = `${MAPS[map].rows[y].slice(0, x)}T${MAPS[map].rows[y].slice(x + 1)}`;
      check();
    } finally {
      MAPS[map].rows.splice(0, before.length, ...before);
    }
  };

  it('moves a player whose saved tile a map change has blocked to the way into that map', () => {
    // The badge save stands at the top of the Trial Hall; the hall's only way in is by its door at the bottom.
    withTrees('hall', [[4, 2]], () => {
      const loaded = readSave(holding(v1Badge))!;
      expect(loaded.where).toEqual({ map: 'hall', x: 4, y: 9, facing: 'up' });
      expect(loaded.player.money).toBe(v1Badge.player.money);
    });
    expect(readSave(holding(v1Badge))!.where).toEqual(v1Badge.where);
  });

  it('picks the nearest way in, whether a tree, a person, a sign or the map edge is in the way', () => {
    for (const [x, y, wayX, wayY] of [[0, 11, 3, 6], [5, 8, 3, 6], [13, 6, 12, 6], [500, 500, 12, 11]]) {
      expect(reload((s) => (s.where = { map: 'town', x, y, facing: 'left' }))!.where, `${x},${y}`)
        .toEqual({ map: 'town', x: wayX, y: wayY, facing: 'left' });
    }
  });

  it('starts from the first spot in the game when every way into the map is blocked too', () => {
    withTrees('hall', [[4, 2], [4, 9]], () => {
      expect(readSave(holding(v1Badge))!.where).toEqual({ ...START, facing: 'up' });
    });
  });

  it('drops a badge that no longer exists, and counts each once', () => {
    const loaded = reload((s) => (s.player.badges = ['gale', 'oldBadge', 'gale', 'constructor']))!;
    expect(loaded.player.badges).toEqual(['gale']);
  });

  it('reports a full or blocked store instead of throwing', () => {
    const full: SaveStore = { getItem: () => null, setItem: () => { throw new DOMException('no room', 'QuotaExceededError'); } };
    const denied: SaveStore = { getItem: () => null, setItem: () => { throw new DOMException('denied', 'SecurityError'); } };
    expect(saveGame(full, sample(), where)).toBe('full');
    expect(saveGame(denied, sample(), where)).toBe('blocked');
    expect(saveGame(null, sample(), where)).toBe('blocked');
  });

  it('knows when saving is unavailable', () => {
    const keys = new Map<string, string>();
    const working: SaveStore = { getItem: (k) => keys.get(k) ?? null, setItem: (k, v) => void keys.set(k, v), removeItem: (k) => void keys.delete(k) };
    const denied: SaveStore = { getItem: () => null, setItem: () => { throw new DOMException('denied', 'SecurityError'); } };
    expect(canSave(working)).toBe(true);
    expect(keys.size).toBe(0); // the probe cleans up after itself
    expect(canSave(denied)).toBe(false);
    expect(canSave(null)).toBe(false);
  });
});

describe('the last Rest House used', () => {
  it('is saved', () => {
    expect(reload((s) => (s.player.restHouse = 'driftquayRest'))!.player.restHouse).toBe('driftquayRest');
  });

  it.each([undefined, 'gone', 'town', 'constructor', 7])('is Mosswick when the save says %s', (restHouse) => {
    expect(reload((s) => (s.player.restHouse = restHouse))!.player.restHouse).toBe('rest');
  });

  it('is not carried over from the game before when an older save is loaded', () => {
    const target = { ...sample(), restHouse: 'driftquayRest' };
    loadGame(holding(v1Badge), target);
    expect(target.restHouse).toBe('rest');
  });
});

describe('positions on the Phase B maps', () => {
  it.each(['marram', 'driftquay', 'driftquayRest', 'driftquayShop', 'climb', 'kilnscar', 'kilnscarRest', 'kilnscarShop', 'kilnscarHall'])('keeps a place on %s', (map) => {
    const way = Object.values(MAPS).flatMap((from) => from.warps).find((warp) => warp.to === map)!;
    const there: Location = { map, x: way.tx, y: way.ty, facing: 'up' };
    const store = memory();
    saveGame(store, { ...sample(), beaten: ['marram-ebba'] }, there);
    const loaded = readSave(store)!;
    expect(loaded.where).toEqual(there);
    expect(loaded.player.beaten).toEqual(['marram-ebba']);
  });
});

/** Fernway Route as it was before the road north opened. */
const FERNWAY_BEFORE = [
  'TTTTTTTTTTTTTTTT', 'T....S.........T', 'T.;;;;....;;;..T', 'T.;;;;....;;;..T', 'T.....TTTTTTTTTT',
  'T.,,,,,,.......T', 'T.,....,.;;;;;.T', 'T.,....,.;;;;;.T', 'TTTTT..,.;;;;;.T', 'T......,.......T',
  'T.;;;;.,.......T', 'T.;;;;.,,,,,...T', 'T.;;;;.....,...T', 'T..........,.TTT', 'TTTTTTT;;..,...T',
  'T......;;..,...T', 'T..WWW.;;..,...T', 'T..WWW.,,,,,...T', 'T......,,......T', 'TTTTTTT,,TTTTTTT',
];

describe('saves from before the road north opened', () => {
  const load = (tile: string, badges: string[]) => {
    const [x, y] = tile.split(',').map(Number);
    return reload((s) => {
      s.where = { map: 'route', x, y, facing: 'left' };
      s.player.badges = badges;
    })!.where;
  };

  it('knows every tile that changed: the ground itself, and where Woodcutter Osk now stands', () => {
    const ground = MAPS.route.rows.flatMap((row, y) => [...row].flatMap((tile, x) => (tile === FERNWAY_BEFORE[y][x] ? [] : [`${x},${y}`])));
    expect(MAPS.route.rows).toHaveLength(FERNWAY_BEFORE.length);
    expect(ground.sort()).toEqual(['6,1', '7,0', '7,1', '8,1']);
    const osk = MAPS.route.npcs.find((n) => n.gate)!;
    expect([`${osk.x},${osk.y}`, `${osk.gate!.x},${osk.gate!.y}`]).toEqual(['7,1', '8,2']);
  });

  it.each([
    // saved tile, where it loads without the badge, where it loads with it
    ['7,0', '7,18', '7,1'],
    ['6,1', '7,18', '7,1'],
    ['7,1', '7,18', '7,1'],
    ['8,1', '8,18', '7,1'],
    ['8,2', '8,2', '7,1'],
  ])('repairs a save on %s', (tile, closed, opened) => {
    for (const [badges, expected] of [[[], closed], [['gale'], opened]] as const) {
      const where = load(tile, [...badges]);
      expect(`${where.x},${where.y}`, `badges ${badges}`).toBe(expected);
      const map = mapFor('route', [...badges]);
      expect(canWalk(map, where.x, where.y) && !warpAt(map, where.x, where.y)).toBe(true);
    }
  });

  it('repairs a version 1 save, reading its badge first', () => {
    const where = readSave(holding({ ...v1Badge, where: { map: 'route', x: 8, y: 2, facing: 'down' } }))!.where;
    expect(where).toEqual({ map: 'route', x: 7, y: 1, facing: 'down' });
  });
});

/** Driftquay as it was in Phase B: 16 rows, with the south houses against the cross street. */
const DRIFTQUAY_PHASE_B = [
  'WWWWWWWWWWWWWWWW', 'WWWWWWWWWWWWWWWW', 'WW............WW', 'W...RRRRRR.....W', 'W...RRRRRR.....W', 'W...HHDHHH.....W',
  'W.....,........W', 'W,,,,,,,,,,,,,,W', 'W.RRRR.,,.RRRRRW', 'W.RRRR.,,.RRRRRW', 'W.HDHH.,,.HHDHHW', 'W..,...,,...,..W',
  'W..,,,,,,,,,,..W', 'K......,,.....SK', 'K......,,......K', 'KKKKKKK,,KKKKKKK',
];

describe('saves from before Driftquay changed', () => {
  const load = (x: number, y: number) => reload((s) => (s.where = { map: 'driftquay', x, y, facing: 'left' }))!.where;
  const free = (x: number, y: number) => canWalk(MAPS.driftquay, x, y) && !warpAt(MAPS.driftquay, x, y);
  const ways = () => Object.values(MAPS).flatMap((from) => from.warps)
    .filter((warp) => warp.to === 'driftquay').map((warp) => `${warp.tx},${warp.ty}`);

  it('leaves a save alone on a free tile, and moves one from any other to a way into town', () => {
    const rows = Math.max(MAPS.driftquay.rows.length, DRIFTQUAY_PHASE_B.length);
    let changed = 0;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < DRIFTQUAY_PHASE_B[0].length; x++) {
        if (MAPS.driftquay.rows[y]?.[x] !== DRIFTQUAY_PHASE_B[y]?.[x]) changed++;
        const where = load(x, y);
        expect(free(where.x, where.y), `${x},${y} loads at ${where.x},${where.y}`).toBe(true);
        if (free(x, y)) expect(where, `${x},${y}`).toMatchObject({ x, y });
        else expect(ways(), `${x},${y}`).toContain(`${where.x},${where.y}`);
      }
    }
    expect(changed).toBeGreaterThan(0);
  });

  it('loads the Gale-only Phase B save, from the Rest House door step to the new door step', () => {
    const loaded = readSave(holding(v2Gale))!;
    expect(loaded.where).toEqual({ map: 'driftquay', x: 3, y: 12, facing: 'down' });
    expect(loaded.player).toMatchObject({ money: 640, badges: ['gale'], restHouse: 'driftquayRest' });
  });
});

/** Driftquay as it was before the road east opened. */
const DRIFTQUAY_BEFORE_EAST = [
  'WWWWWWWWWWWWWWWW', 'WWWWWWWWWWWWWWWW', 'WW............WW', 'W...RRRRRR.....W', 'W...RRRRRR.....W', 'W...HHDHHH.....W',
  'W.....,.S......W', 'W,,,,,,,,,,,,,,W', 'W......,,......W', 'W.RRRR.,,.RRRRRW', 'W.RRRR.,,.RRRRRW', 'W.HDHH.,,.HHDHHW',
  'W..,...,,...,..W', 'W..,,,,,,,,,,..W', 'K......,,.....SK', 'K......,,......K', 'KKKKKKK,,KKKKKKK',
];

describe('saves from before the road east opened', () => {
  const load = (map: string, x: number, y: number, badges: string[]) => reload((s) => {
    s.where = { map, x, y, facing: 'right' };
    s.player.badges = badges;
  })!.where;

  it('knows every tile that changed: the ground itself, and where Roadmender Hask now stands', () => {
    const { rows, npcs } = MAPS.driftquay;
    const ground = rows.flatMap((row, y) => [...row].flatMap((tile, x) => (tile === DRIFTQUAY_BEFORE_EAST[y][x] ? [] : [`${x},${y}`])));
    expect(rows).toHaveLength(DRIFTQUAY_BEFORE_EAST.length);
    expect(ground.sort()).toEqual(['12,6', '15,5', '15,6', '15,7', '15,8', '15,9']);
    const hask = npcs.find((n) => n.gate?.badge === 'anchor')!;
    expect([`${hask.x},${hask.y}`, `${hask.gate!.x},${hask.gate!.y}`]).toEqual(['14,7', '14,6']);
  });

  it.each([
    // saved tile, where it loads without the Anchor Badge, where it loads with it
    ['12,6', '12,12', '14,7'], // the new signpost
    ['15,7', '12,12', '14,7'], // the road itself: rock, or a way out
    ['14,7', '12,12', '14,7'], // Hask at work
    ['14,6', '14,6', '14,7'], // Hask stepped aside
    ['14,8', '14,8', '14,8'],
    ['13,7', '13,7', '13,7'],
  ])('repairs a save on %s', (tile, closed, opened) => {
    const [x, y] = tile.split(',').map(Number);
    for (const [badges, expected] of [[['gale'], closed], [['gale', 'anchor'], opened]] as const) {
      const where = load('driftquay', x, y, [...badges]);
      expect(`${where.x},${where.y}`, `badges ${badges}`).toBe(expected);
    }
  });

  /** With and without each badge: all eight ways to hold the three. */
  const BADGE_SETS = Object.keys(BADGES).reduce<string[][]>((sets, badge) => [...sets, ...sets.map((set) => [...set, badge])], [[]]);

  it.each([
    'driftquay', 'climb', 'kilnscar', 'kilnscarRest', 'kilnscarShop', 'kilnscarHall',
  ])('stands every save on %s on a free tile, moved only if its own is taken', (map) => {
    expect(BADGE_SETS).toHaveLength(8);
    for (const badges of BADGE_SETS) {
      const here = mapFor(map, badges);
      const free = (x: number, y: number) => canWalk(here, x, y) && !warpAt(here, x, y);
      here.rows.forEach((row, y) => [...row].forEach((_, x) => {
        const where = load(map, x, y, badges);
        expect(where.map, `${x},${y}`).toBe(map);
        expect(free(where.x, where.y), `${x},${y} loads at ${where.x},${where.y} with ${badges}`).toBe(true);
        if (free(x, y)) expect(where, `${x},${y}`).toMatchObject({ x, y });
      }));
    }
  });
});

/** Heather Climb as it was while Kilnscar's gate was shut. */
const CLIMB_BEFORE = {
  rows: [
    'KKKKKKKGGKKKKKKK', 'KK.....,,S....KK', 'K.;;;..,,..;;;.K', 'K.;;;..,,..;;;.K', 'K......,,,,,,..T', 'TKK........,,..T',
    'WWWWWWWWWWW,,WWW', 'T..........,,..T', 'T.;;;;..,,,,,..T', 'T.;;;;..,,.....K', 'K.;;;;..,,.;;;.K', 'K.......,,.;;;.K',
    'KKKKKK..,,.;;;.K', 'T....,,,,,....KK', 'T....,,....KKKKK', 'WWWWW,,WWWWWWWWW', 'T....,,...K....T', 'T.;;;,,.;;;;...T',
    'T.;;;,,.;;;;.K.T', ',,,,,,,.;;;;...T', 'T.S............T', 'TTTTTTTTTTTTTTTT',
  ],
  signs: ['2,20', '7,0', '8,0', '9,1'],
  people: ['10,11', '10,5', '6,1', '7,16'],
};

describe('saves from before Kilnscar opened', () => {
  const load = (map: string, tile: string, badges: string[]) => {
    const [x, y] = tile.split(',').map(Number);
    const where = reload((s) => {
      s.where = { map, x, y, facing: 'up' };
      s.player.badges = badges;
    })!.where;
    expect(where.map).toBe(map);
    return `${where.x},${where.y}`;
  };
  const badgeSets = [['gale'], ['gale', 'anchor'], ['gale', 'anchor', 'anvil']];

  it('knows what changed on Heather Climb: the two gate tiles, now a way out, and nothing else', () => {
    const { rows, signs, npcs, warps } = MAPS.climb;
    const spots = (list: { x: number; y: number }[]) => list.map(({ x, y }) => `${x},${y}`).sort();
    expect(rows).toEqual(CLIMB_BEFORE.rows);
    expect(spots(npcs)).toEqual(CLIMB_BEFORE.people);
    expect(CLIMB_BEFORE.signs.filter((s) => !spots(signs).includes(s))).toEqual(['7,0', '8,0']);
    expect(spots(warps)).toEqual(['0,19', '7,0', '8,0']);
  });

  it.each([
    ['climb', '7,1', '7,1'], // before the gate, where a player would have saved
    ['climb', '8,1', '8,1'],
    ['climb', '7,0', '7,1'], // the gate itself
    ['climb', '8,0', '8,1'],
    ['climb', '6,1', '7,1'], // the person beside it
    ['climb', '9,1', '8,1'], // the notice
    ['kilnscar', '7,16', '7,15'], // the road out
    ['kilnscar', '8,16', '8,15'],
    ['kilnscar', '7,3', '7,4'], // the hall door, now a way in
    ['kilnscar', '6,4', '6,4'], // where Clinker and Tansy waited outside it
    ['kilnscar', '8,4', '8,4'],
    ['kilnscar', '9,4', '7,4'], // the person with the hint stands here now
    ['kilnscar', '7,4', '7,4'], // the hall's doorstep is free
    ['kilnscar', '4,8', '4,9'], // the Rest House and shop doors
    ['kilnscar', '12,9', '12,10'],
    ['kilnscar', '0,0', '7,4'], // solid rock
    ['kilnscarHall', '5,12', '5,11'], // the mat, a molten channel, an anvil and Leader Ingle
    ['kilnscarHall', '1,7', '5,11'],
    ['kilnscarHall', '3,2', '5,11'],
    ['kilnscarHall', '5,1', '5,11'],
    ['kilnscarHall', '5,2', '5,2'], // before Ingle, where a player would save
  ])('stands a save on %s %s at %s, with and without the Anchor and Anvil Badges', (map, tile, expected) => {
    for (const badges of badgeSets) expect(load(map, tile, badges), `badges ${badges}`).toBe(expected);
  });
});

describe('a save made in Kilnscar', () => {
  it('keeps the town on the Way Chart and the Rest House to wake in', () => {
    const loaded = reload((s) => {
      s.where = { map: 'kilnscarRest', x: 4, y: 3, facing: 'up' };
      Object.assign(s.player, { restHouse: 'kilnscarRest', visited: ['town', 'driftquay', 'kilnscar'] });
    })!;
    expect(loaded.where).toEqual({ map: 'kilnscarRest', x: 4, y: 3, facing: 'up' });
    expect(loaded.player).toMatchObject({ restHouse: 'kilnscarRest', visited: ['town', 'driftquay', 'kilnscar'] });
    expect(loseBattle(loaded.player)).toEqual({ map: 'kilnscarRest', x: 4, y: 3, facing: 'up' });
  });
});

describe('a save that finished the game when it ended with the Anchor Badge', () => {
  const load = () => readSave(holding(v2Finished))!.player;
  const offered = (player: Player) => Object.values(MAPS)
    .flatMap((map) => map.npcs.flatMap((npc) => (npc.keeper && rematchOpen(player, npc.keeper) ? [npc.keeper.id] : [])));

  it('keeps its progress, is told once of the road east, and gets the new ending from Leader Ingle', () => {
    const player = load();
    expect(player).toEqual({ ...v2Finished.player, told: [] });
    expect(newsFor(player)).toContain('the road east of Driftquay is open!');
    expect(newsFor(player)).toBeUndefined();

    const ingle = MAPS.kilnscarHall.npcs.find((npc) => npc.keeper?.badge)!.keeper!;
    const before = offered(player);
    const { foe, keeper } = keeperTeam(ingle);
    const battle = startBattle(player, foe, keeper);
    keeper.rest.length = 0;
    battle.foe.hp = 1;
    battle.foe.spd = 0;
    takeTurn(battle, { kind: 'move', move: player.party[0].moves[1] }, () => 0.5);
    expect(battle.outcome).toBe('won');
    expect(player.badges).toEqual(['gale', 'anchor', 'anvil']);
    expect(afterBattle(battle, { map: 'kilnscarHall', x: 5, y: 2, facing: 'up' })[0]).toBe('ending');
    expect(player.beaten).toEqual([...v2Finished.player.beaten, 'kiln-ingle']);
    expect(before).toHaveLength(7);
    expect(offered(player), 'every rematch still on offer stays so, and that of Leader Ingle joins them').toEqual([...before, 'kiln-ingle']);
  });
});

describe('the six rematches of the Anvil Badge, in saves', () => {
  const FIRST_TEN = [
    'hall-bram', 'hall-fenn', 'marram-corm', 'marram-ebba', 'marram-isla', 'quay-nell', 'quay-oriel', 'quay-skerry', 'route-tarn', 'route-wren',
  ];
  const NEW_SIX = ['climb-brindle', 'climb-fallow', 'climb-heddle', 'kiln-clinker', 'kiln-ingle', 'kiln-tansy'];
  /** The old two-badge save, played on until these Keepers were beaten too. */
  const load = (badges: string[], beaten: string[], rematched: string[] = []) => readSave(holding({
    ...v2Two, player: { ...v2Two.player, badges, beaten: [...v2Two.player.beaten, ...beaten], rematched },
  }))!.player;
  const offered = (player: Player) => Object.values(MAPS)
    .flatMap((map) => map.npcs.flatMap((npc) => (npc.keeper && rematchOpen(player, npc.keeper) ? [npc.keeper.id] : []))).sort();

  it('are not on offer in an old save with the Anchor Badge alone, which has the first ten', () => {
    expect(offered(readSave(holding(v2Two))!.player)).toEqual(FIRST_TEN);
    const fivePlus = NEW_SIX.filter((id) => id !== 'kiln-ingle');
    expect(offered(load(['gale', 'anchor'], fivePlus)), 'not even once those five are beaten').toEqual(FIRST_TEN);
  });

  it('are on offer once Leader Ingle has given the badge, beside the first ten', () => {
    expect(offered(load(['gale', 'anchor', 'anvil'], NEW_SIX))).toEqual([...FIRST_TEN, ...NEW_SIX].sort());
    expect(offered(load(['gale', 'anchor', 'anvil'], ['kiln-ingle'])), 'only from Keepers already beaten').toEqual([...FIRST_TEN, 'kiln-ingle'].sort());
  });

  it('stay won through a save and load, each counted once', () => {
    const loaded = load(['gale', 'anchor', 'anvil'], NEW_SIX, [...NEW_SIX, 'kiln-ingle', 'gone']);
    expect(loaded.rematched).toEqual(NEW_SIX);
    const store = memory();
    saveGame(store, loaded, where);
    expect(readSave(store)!.player.rematched).toEqual(NEW_SIX);
    expect(offered(readSave(store)!.player)).toEqual(FIRST_TEN);
  });
});

describe('a save with the Anvil Badge', () => {
  it('keeps all three badges and the three Keepers beaten in the hall, and is still version 3', () => {
    const { player } = readSave(holding(v2Finished))!;
    const won = { ...player, badges: ['gale', 'anchor', 'anvil'], beaten: [...player.beaten, 'kiln-clinker', 'kiln-tansy', 'kiln-ingle'] };
    const there: Location = { map: 'kilnscarHall', x: 5, y: 2, facing: 'up' };
    const store = memory();
    expect(saveGame(store, won, there)).toBe('saved');
    expect(JSON.parse(store.data[SAVE_KEY])).toMatchObject({ version: 3, player: { badges: ['gale', 'anchor', 'anvil'] } });
    expect(readSave(store)).toEqual({ player: won, where: there });
  });
});

describe('saves standing where a new person now stands', () => {
  const ways = Object.values(MAPS).flatMap((from) => from.warps)
    .filter((warp) => warp.to === 'driftquay').map((warp) => `${warp.tx},${warp.ty}`);

  it.each(['floats', 'ledger', 'note'])('moves a save on the %s giver\'s tile to a way into town', (quest) => {
    const { x, y } = MAPS.driftquay.npcs.find((n) => n.quest === quest)!;
    const where = reload((s) => (s.where = { map: 'driftquay', x, y, facing: 'left' }))!.where;
    expect(ways).toContain(`${where.x},${where.y}`);
    expect(canWalk(MAPS.driftquay, where.x, where.y)).toBe(true);
  });

  it.each([
    // the giver, the tile, and the nearest way into Kilnscar
    ['bells', '2,10', '4,9'], // the Rest House door
    ['pages', '9,10', '12,10'], // the shop door
    ['hook', '13,4', '7,4'], // the hall door
  ])('moves a save on the %s giver\'s tile to the nearest way into Kilnscar, whatever the badges', (quest, tile, expected) => {
    const { x, y } = MAPS.kilnscar.npcs.find((n) => n.quest === quest)!;
    expect(`${x},${y}`).toBe(tile);
    for (const badges of [['gale'], ['gale', 'anchor'], ['gale', 'anchor', 'anvil']]) {
      const { where, player } = reload((s) => {
        s.where = { map: 'kilnscar', x, y, facing: 'left' };
        s.player.badges = badges;
      })!;
      expect(`${where.map} ${where.x},${where.y}`).toBe(`kilnscar ${expected}`);
      expect(player.money, 'with everything it had').toBe(321);
    }
  });

  it('moves the two-badge save, written on Mab\'s tile, to the shop door step', () => {
    expect(readSave(holding(v2Two))!.where).toEqual({ map: 'driftquay', x: 12, y: 12, facing: 'up' });
  });
});

describe('a save with only the Gale Badge', () => {
  it('loads with everything it had and the Anchor Badge still to win, and is written again as version 3', () => {
    const { player, where } = readSave(holding(v2Gale))!;
    expect(player).toMatchObject(v2Gale.player);
    expect(player.badges).toEqual(['gale']);
    expect(player.beaten.filter((id) => id.startsWith('quay-'))).toEqual([]);

    const store = memory();
    saveGame(store, player, where);
    expect(JSON.parse(store.data[SAVE_KEY])).toMatchObject({ version: 3, player: { badges: ['gale'] } });
  });

  it('keeps both badges, as a list, once the second is won', () => {
    const won = { ...v2Gale, player: { ...v2Gale.player, badges: ['gale', 'anchor'], beaten: ['hall-fenn', 'quay-oriel'] } };
    expect(readSave(holding(won))!.player).toMatchObject({ badges: ['gale', 'anchor'], beaten: ['hall-fenn', 'quay-oriel'] });
  });
});

const NOTHING_BEGUN = { rematched: [], quests: {}, floats: [], told: [] };
const BEGUN = {
  visited: ['town', 'driftquay'], rematched: ['route-wren'], quests: { floats: 'active', note: 'done' } as const, floats: ['float-pool'],
  told: ['eastRoad'],
};

describe('saves from before the Way Chart, rematches and side quests', () => {
  it.each([['two badges', v2Two], ['only the Gale Badge', v2Gale], ['version 1', v1Badge]])('loads %s with nothing begun', (_, fixture) => {
    expect(readSave(holding(fixture))!.player).toMatchObject(NOTHING_BEGUN);
  });

  it('keeps everything a two-badge save had, knows it had been to Driftquay, and writes version 3', () => {
    const { player, where } = readSave(holding(v2Two))!;
    expect(player).toMatchObject(v2Two.player);
    expect(player.visited).toEqual(['town', 'driftquay']);
    const store = memory();
    saveGame(store, player, where);
    expect(JSON.parse(store.data[SAVE_KEY])).toMatchObject({ version: 3, player: { visited: ['town', 'driftquay'], rematched: [] } });
  });

  it('offers a two-badge save every rematch at once', () => {
    const { player } = readSave(holding(v2Two))!;
    const keepers = Object.values(MAPS).flatMap((map) => map.npcs.flatMap((npc) => (npc.keeper ? [npc.keeper] : [])));
    expect(keepers.filter((keeper) => rematchOpen(player, keeper))).toHaveLength(10);
  });

  it('adds Driftquay only when the save shows the player was there', () => {
    expect(readSave(holding(v1NewGame))!.player.visited).toEqual(['town']);
    expect(readSave(holding(v1Badge))!.player.visited).toEqual(['town']);
    expect(readSave(holding(v2Gale))!.player.visited).toEqual(['town', 'driftquay']); // rested there
    const bare = { ...v2Gale, player: { ...v2Gale.player, restHouse: 'rest' } };
    expect(readSave(holding(bare))!.player.visited).toEqual(['town', 'driftquay']); // stands there
  });
});

// Two saves made by the version 2 game just before Expansion 2, progress earned by its own rules and written from its
// own menu. The first stands beside the road east in Driftquay, the second where Hask now blocks it, so that one is
// moved to the nearest way into town, the shop's door step. Never regenerate them.
describe('version 2 saves from the finished two-town game', () => {
  const SAVES = [
    ['both badges', v2Finished, v2Finished.where],
    ['only the Gale Badge', v2BeforeOriel, { ...v2BeforeOriel.where, x: 12, y: 12 }],
  ] as const;

  it.each(SAVES)('migrates one with %s: nothing is lost, and nothing has been told yet', (_, fixture, stands) => {
    const loaded = readSave(holding(fixture))!;
    expect(fixture.version).toBe(2);
    expect(loaded).toEqual({ player: { ...fixture.player, told: [] }, where: stands });

    const store = memory();
    saveGame(store, loaded.player, loaded.where);
    expect(JSON.parse(store.data[SAVE_KEY])).toEqual({ version: 3, player: { ...fixture.player, told: [] }, where: stands });
    expect(readSave(store)).toEqual(loaded);
  });

  it.each(SAVES)('keeps the rest of one with %s when an optional field is damaged, before and after migration', (_, fixture, stands) => {
    const whole = { ...fixture.player, told: [] };
    const defaults = { visited: ['town', 'driftquay'], rematched: [], quests: {}, floats: [], told: [] }; // it stands in Driftquay
    for (const version of [2, 3]) {
      for (const [field, value] of Object.entries(defaults)) {
        for (const damage of ['broken', 7, true, null, undefined]) {
          const loaded = readSave(holding({ ...fixture, version, player: { ...whole, [field]: damage } }));
          expect(loaded, `version ${version}, ${field}: ${damage}`).toEqual({ player: { ...whole, [field]: value }, where: stands });
        }
      }
    }
  });

  it('still offers the seven rematches not yet won, and none before the Anchor Badge', () => {
    const keepers = Object.values(MAPS).flatMap((map) => map.npcs.flatMap((npc) => (npc.keeper ? [npc.keeper] : [])));
    const open = (fixture: unknown) => {
      const { player } = readSave(holding(fixture))!;
      return keepers.filter((keeper) => rematchOpen(player, keeper)).map(({ id }) => id).sort();
    };
    expect(open(v2Finished)).toEqual(['hall-fenn', 'marram-corm', 'marram-isla', 'quay-nell', 'quay-oriel', 'quay-skerry', 'route-tarn']);
    expect(open(v2BeforeOriel)).toEqual([]);
  });
});

describe('saves with the moves and items of Expansion 2', () => {
  /** The finished save, whose Bonfang has learned Crucible Pour since and whose bag holds the two new items. */
  const later = (change: (player: any) => void = () => undefined) => {
    const saved = structuredClone({ ...v2Finished, version: 3 }) as any;
    const [lead] = saved.player.party;
    lead.moves[0] = 'cruciblePour';
    lead.uses = { pyreCrash: 8, slagHurl: 10, forgeBurst: 1, cruciblePour: 2 };
    Object.assign(saved.player.bag, { rivetedSnare: 4, kettleTonic: 1 });
    change(saved.player);
    return readSave(holding(saved))?.player;
  };

  it('keeps them', () => {
    const player = later()!;
    expect(player.party[0].moves).toEqual(['cruciblePour', 'pyreCrash', 'slagHurl', 'forgeBurst']);
    expect(player.party[0].uses.cruciblePour).toBe(2);
    expect(player.bag).toEqual({ ...v2Finished.player.bag, rivetedSnare: 4, kettleTonic: 1 });
  });

  it('drops an unknown move or item and keeps the new ones beside it', () => {
    const player = later((p) => {
      p.party[0].moves[3] = 'moonBeam';
      p.party[0].uses.moonBeam = 'lots'; // nothing about an unknown move is looked at
      Object.assign(p.bag, { goldSnare: -5, toString: 1 });
    })!;
    expect(player.party[0].moves).toEqual(['cruciblePour', 'pyreCrash', 'slagHurl']);
    expect(player.party[0].uses).toEqual({ cruciblePour: 2, pyreCrash: 8, slagHurl: 10 });
    expect(player.bag).toEqual({ ...v2Finished.player.bag, rivetedSnare: 4, kettleTonic: 1 });
    expect(player.party).toHaveLength(v2Finished.player.party.length);
    expect(player.storage).toHaveLength(v2Finished.player.storage.length);
    expect(player.money).toBe(v2Finished.player.money);
  });

  it('brings too many uses of a new move down to its three', () => {
    expect(later((p) => (p.party[0].uses.cruciblePour = 40))!.party[0].uses.cruciblePour).toBe(3);
  });

  it('teaches nothing to a creature already past the level', () => {
    const { player } = readSave(holding(v2Finished))!;
    expect(player.party[1]).toMatchObject({ species: 'rushstilt', level: 43 });
    expect(player.party[1].moves).toEqual(v2Finished.player.party[1].moves);
  });
});

describe('the new save fields', () => {
  it('are kept through a save and load', () => {
    expect(reload((s) => Object.assign(s.player, BEGUN))!.player).toMatchObject(BEGUN);
  });

  it('drop what they do not know', () => {
    const { player } = reload((s) => Object.assign(s.player, {
      visited: ['driftquay', 'atlantis', 'driftquay'], rematched: [5, 'gone', 'route-wren'], floats: ['float-pool', 'float-moon'],
      quests: { floats: 'active', ledger: 'someday', dragon: 'done', constructor: 'done' },
      told: ['eastRoad', 'gossip', 7, 'constructor', 'eastRoad'],
    }))!;
    expect(player.told).toEqual(['eastRoad']);
    expect(player.visited).toEqual(['town', 'driftquay']);
    expect(player.rematched).toEqual(['route-wren']);
    expect(player.floats).toEqual(['float-pool']);
    expect(player.quests).toEqual({ floats: 'active' });
  });

  it('take their default when damaged, and the rest of the save still loads', () => {
    const { player } = reload((s) => Object.assign(s.player, { visited: 'all', rematched: {}, quests: [1], floats: 3, told: 'all' }))!;
    expect(player).toMatchObject(NOTHING_BEGUN);
    expect(player.visited).toEqual(['town']);
    expect(player.money).toBe(321);
  });

  const KILNSCAR = { quests: { bells: 'active', pages: 'done', hook: 'active' } as const, floats: ['bell-ford', 'float-pool', 'bell-ridge'] };

  it('keep the side quests of Kilnscar and the bells found, in a save still of version 3', () => {
    const store = memory();
    saveGame(store, { ...sample(), ...structuredClone(KILNSCAR) }, where);
    expect(JSON.parse(store.data[SAVE_KEY]).version).toBe(3);
    expect(readSave(store)!.player).toMatchObject(KILNSCAR);
  });

  it('lose only what is damaged among the side quests of Kilnscar', () => {
    const { player } = reload((s) => Object.assign(s.player, {
      quests: { bells: 'active', pages: 7, hook: null, note: 'done' }, floats: ['bell-ford', 'bell-ford', 'bell-gold', 3, 'float-pool'],
    }))!;
    expect(player.quests).toEqual({ bells: 'active', note: 'done' });
    expect(player.floats).toEqual(['bell-ford', 'float-pool']);
    expect(player.money).toBe(321);
  });

  it('start the side quests of Kilnscar from nothing in a finished old save, which keeps its own', () => {
    const { player } = readSave(holding(v2Finished))!;
    expect(player.quests).toEqual({ note: 'done', floats: 'active' });
    expect(player.floats).toEqual(['float-rocks', 'float-pool']);
    for (const id of ['bells', 'pages', 'hook']) expect(player.quests[id], id).toBeUndefined();
  });

  it('forget the side quests of Kilnscar on New Game', () => {
    Object.assign(livePlayer, structuredClone(KILNSCAR));
    resetPlayer();
    expect(livePlayer).toMatchObject({ quests: {}, floats: [] });
    expect(Object.keys(livePlayer.quests)).toEqual([]);
  });

  it('are all cleared by New Game, each time', () => {
    for (let game = 0; game < 2; game++) {
      Object.assign(livePlayer, structuredClone(BEGUN));
      resetPlayer();
      expect(livePlayer).toMatchObject(NOTHING_BEGUN);
      expect(livePlayer.visited).toEqual(['town']);
      livePlayer.floats.push('float-pool'); // the next New Game must not hand this list back
      livePlayer.visited.push('driftquay');
    }
    resetPlayer();
    expect(livePlayer.floats).toEqual([]);
  });
});

describe('shop', () => {
  it('sells for coins, and stops when you are poor or have 99', () => {
    const player = sample();
    player.money = 35;
    expect(buy(player, 'tonic')).toBeNull();
    expect(player).toMatchObject({ money: 15, bag: { tonic: 1 } });
    expect(buy(player, 'bigTonic')).toBe('poor');
    expect(player.money).toBe(15);
    player.money = 9999;
    player.bag.snare = 99;
    expect(buy(player, 'snare')).toBe('full');
    expect(player.money).toBe(9999);
  });
});
