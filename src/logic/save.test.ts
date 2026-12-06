import { describe, expect, it } from 'vitest';
import { canSave, loadGame, readSave, SAVE_KEY, saveGame, type SaveStore } from './save';
import { buy } from './shop';
import { createCreature, player as livePlayer, resetPlayer, type Player } from './creature';
import { START, type Location } from './world';

const memory = (): SaveStore & { data: Record<string, string> } => {
  const data: Record<string, string> = {};
  return { data, getItem: (key) => data[key] ?? null, setItem: (key, value) => void (data[key] = value) };
};

const sample = (): Player => {
  const lead = createCreature('kindlet', 12);
  lead.hp = 7;
  lead.uses.coalNip = 3;
  return {
    party: [lead, createCreature('pipwing', 4)],
    storage: [createCreature('mossop', 6)],
    bag: { snare: 4, tonic: 0, bigTonic: 2 },
    seen: ['kindlet', 'pipwing', 'mossop'],
    caught: ['kindlet', 'pipwing'],
    money: 321,
    badge: true,
    beaten: ['route-wren', 'hall-fenn'],
  };
};
const where: Location = { map: 'route', x: 7, y: 10, facing: 'left' };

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

    const target: Player = { party: [], storage: [], bag: {}, seen: [], caught: [], money: 0, badge: false, beaten: [] };
    expect(loadGame(store, target)).toEqual(where);
    expect(target).toEqual(before);
    expect(target.party[0]).toMatchObject({ hp: 7, uses: { coalNip: 3 } });
  });

  it('loads into the player every scene shares', () => {
    const store = memory();
    saveGame(store, sample(), START);
    resetPlayer();
    expect(livePlayer.party).toEqual([]);
    loadGame(store, livePlayer);
    expect(livePlayer.money).toBe(321);
    resetPlayer();
    expect(livePlayer).toMatchObject({ money: 100, badge: false, beaten: [], bag: { snare: 5 } });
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
    expect(JSON.parse(store.data[SAVE_KEY]).version).toBe(1);
    for (const version of [2, 0, 1.5, '1', null]) expect(reload((s) => (s.version = version)), `${version}`).toBeNull();
    expect(reload((s) => delete s.version)).toBeNull();
  });

  it('refuses a save that fails any check, and leaves the player alone', () => {
    const bad: ((saved: any) => void)[] = [
      (s) => (s.player.party[0] = 'kindlet'),
      (s) => (s.player.party[0].species = 7),
      (s) => (s.player.party = {}),
      (s) => (s.player.party[0].level = 101),
      (s) => (s.player.party[0].hp = 9999),
      (s) => (s.player.party[0].moves = 'coalNip'),
      (s) => (s.player.party[0].moves = [7]),
      (s) => (s.player.party[0].moves = ['coalNip', 'coalNip']),
      (s) => (s.player.party[0].uses.coalNip = 99),
      (s) => (s.player.party = []),
      (s) => s.player.party.forEach((c: any) => (c.hp = 0)),
      (s) => (s.player.party = Array(7).fill(s.player.party[0])),
      (s) => (s.player.bag.snare = -1),
      (s) => (s.player.bag.snare = 'many'),
      (s) => (s.player.bag = []),
      (s) => (s.player.money = 'rich'),
      (s) => (s.player.badge = 1),
      (s) => (s.player.beaten = [3]),
      (s) => (s.player.seen = [null]),
      (s) => (s.player.caught = 'kindlet'),
      (s) => (s.player.party = s.player.party.map((c: any) => ({ ...c, species: 'nobody' }))), // no creature left
      (s) => (s.where.map = 'moon'),
      (s) => (s.where.x = 0), // a tree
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
      player: { ...sample(), beaten: ['route-ash', 'route-wren', 'hall-mica'] },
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
    expect(loaded?.player).toMatchObject({ money: 321, beaten: ['route-wren'], bag: { snare: 4, bigTonic: 2 } });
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
