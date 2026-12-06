import { describe, expect, it } from 'vitest';
import { loadGame, readSave, SAVE_KEY, saveGame, type SaveStore } from './save';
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
    expect(saveGame(store, before, where)).toBe(true);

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
    expect(reload((s) => (s.version = 2))).toBeNull();
    expect(reload(() => {})).not.toBeNull();
  });

  it('refuses a save that fails any check, and leaves the player alone', () => {
    const bad: ((saved: any) => void)[] = [
      (s) => (s.player.party[0].species = 'nobody'),
      (s) => (s.player.party[0].species = 'constructor'),
      (s) => (s.player.party[0].level = 101),
      (s) => (s.player.party[0].hp = 9999),
      (s) => (s.player.party[0].moves = ['tiredSwat']),
      (s) => (s.player.party[0].moves = []),
      (s) => (s.player.party[0].uses.coalNip = 99),
      (s) => (s.player.party = []),
      (s) => s.player.party.forEach((c: any) => (c.hp = 0)),
      (s) => (s.player.party = Array(7).fill(s.player.party[0])),
      (s) => (s.player.bag.mystery = 1),
      (s) => (s.player.bag.snare = -1),
      (s) => (s.player.money = 'rich'),
      (s) => (s.player.badge = 1),
      (s) => (s.player.beaten = ['nobody']),
      (s) => (s.player.seen = ['nobody']),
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

  it('takes stats from the species data, not the file', () => {
    const loaded = reload((s) => (s.player.party[0].atk = 999))!;
    expect(loaded.player.party[0].atk).toBe(createCreature('kindlet', 12).atk);
  });

  it('reports a full or blocked store instead of throwing', () => {
    const full: SaveStore = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
    expect(saveGame(full, sample(), where)).toBe(false);
    expect(saveGame(null, sample(), where)).toBe(false);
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
