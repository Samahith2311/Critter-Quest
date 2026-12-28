import { describe, expect, it } from 'vitest';
import { startBattle, takeTurn } from './battle';
import {
  addCreature, catchChance, chooseStarter, deposit, gainXp, makeLead, PARTY_SIZE, resolveLearning, STARTERS, withdraw,
  xpReward, type Learning,
} from './collection';
import { createCreature, SPECIES, xpAt, type Player } from './creature';

const newPlayer = (...ids: string[]): Player => ({
  party: ids.map((id) => createCreature(id, 5)),
  storage: [],
  bag: { snare: 2 },
  seen: [],
  caught: [],
  money: 0,
  badges: [],
  beaten: [],
  restHouse: 'rest',
  visited: ['town'],
  rematched: [],
  quests: {},
  floats: [],
  told: [],
});

const teach = (creature = createCreature('kindlet', 5), amount = 0) => {
  const said: string[] = [];
  const pending: Learning[] = [];
  gainXp(creature, amount, (text) => said.push(text), pending);
  return { creature, said, pending };
};

describe('species data', () => {
  it('can be caught, trained, evolved and described', () => {
    for (const [id, species] of Object.entries(SPECIES)) {
      expect(species.catchRate, id).toBeGreaterThan(0);
      expect(species.catchRate, id).toBeLessThanOrEqual(255);
      expect(species.xpYield, id).toBeGreaterThan(0);
      if (species.evolves) expect(SPECIES[species.evolves.into], id).toBeDefined();
      expect(species.entry.length, id).toBeGreaterThan(0);
    }
    expect(Object.values(SPECIES).filter((s) => s.evolves)).toHaveLength(10);
  });
});

describe('catching', () => {
  it('follows the formula and never passes 1', () => {
    const foe = createCreature('pipwing', 5);
    const rate = SPECIES.pipwing.catchRate / 255;
    expect(catchChance(foe, 1)).toBeCloseTo(rate / 3);
    foe.hp = 0;
    expect(catchChance(foe, 1)).toBeCloseTo(rate);
    expect(catchChance(foe, 10)).toBe(1);
  });

  it('adds a caught creature to the team and the Field Guide', () => {
    const player = newPlayer('kindlet');
    const foe = createCreature('pipwing', 4);
    const battle = startBattle(player, foe);
    expect(player.seen).toEqual(['pipwing']);
    const log = takeTurn(battle, { kind: 'item', item: 'snare', index: 0 }, () => 0);
    expect(battle.outcome).toBe('caught');
    expect(player.party[1]).toBe(foe);
    expect(player.caught).toEqual(['pipwing']);
    expect(player.bag.snare).toBe(1);
    expect(log.at(-1)).toMatchObject({ caught: true, text: 'Pipwing joins your team.' });
  });

  it('spends the Snare and the turn when the creature breaks free', () => {
    const player = newPlayer('kindlet');
    const battle = startBattle(player, createCreature('pipwing', 4));
    takeTurn(battle, { kind: 'item', item: 'snare', index: 0 }, () => 0.99);
    expect(battle.outcome).toBeNull();
    expect(player.bag.snare).toBe(1);
    expect(player.party).toHaveLength(1);
    expect(player.party[0].hp).toBeLessThan(player.party[0].maxHp);
  });

  it('sends the seventh creature to storage', () => {
    const player = newPlayer(...Array<string>(PARTY_SIZE).fill('mossop'));
    expect(addCreature(player, createCreature('pipwing', 4))).toBe(false);
    expect(player.party).toHaveLength(PARTY_SIZE);
    expect(player.storage.map((c) => c.species)).toEqual(['pipwing']);
  });
});

describe('team and storage', () => {
  it('starts with one level 5 starter', () => {
    const player = newPlayer();
    chooseStarter(player, STARTERS[1]);
    expect(player.party).toMatchObject([{ species: 'brinny', level: 5, xp: 125 }]);
    expect(player.caught).toEqual(['brinny']);
  });

  it('moves creatures in and out, always keeping one that can fight', () => {
    const player = newPlayer('kindlet', 'brinny');
    player.party[1].hp = 0;
    expect(deposit(player, 0)).toBe(false);
    expect(deposit(player, 1)).toBe(true);
    expect(deposit(player, 0)).toBe(false);
    expect(withdraw(player, 0)).toBe(true);
    expect(withdraw(player, 0)).toBe(false);
    makeLead(player, 1);
    expect(player.party.map((c) => c.species)).toEqual(['brinny', 'kindlet']);
  });

  it('will not overfill the team', () => {
    const player = newPlayer(...Array<string>(PARTY_SIZE).fill('mossop'));
    player.storage.push(createCreature('pipwing', 4));
    expect(withdraw(player, 0)).toBe(false);
  });
});

describe('XP', () => {
  it('is worth more from stronger foes', () => {
    expect(xpReward(createCreature('kindlet', 4))).toBe(SPECIES.kindlet.xpYield);
    expect(xpReward(createCreature('kindlet', 8))).toBe(SPECIES.kindlet.xpYield * 2);
  });

  it('raises the level at level cubed, keeping the damage taken', () => {
    const mine = createCreature('kindlet', 5);
    mine.hp -= 3;
    teach(mine, xpAt(6) - xpAt(5) - 1);
    expect(mine.level).toBe(5);
    teach(mine, 1);
    expect(mine.level).toBe(6);
    expect(mine.maxHp - mine.hp).toBe(3);
    expect(mine.atk).toBe(createCreature('kindlet', 6).atk);
  });

  it('teaches moves and evolves on the way up', () => {
    const { creature, said, pending } = teach(undefined, xpAt(12) - xpAt(5));
    expect(creature).toMatchObject({ species: 'bonfang', level: 12 });
    expect(creature.moves).toEqual(['coalNip', 'draftPeck', 'cinderFlick', 'sootPuff']);
    expect(creature.uses.sootPuff).toBe(25);
    expect(pending).toEqual([{ creature, move: 'kilnRush' }]);
    expect(said).toContain('Kindlet learned Soot Puff!');
    expect(said.at(-1)).toBe('Kindlet grows into Bonfang!');
  });

  it('queues a fifth move instead of learning it', () => {
    const { creature, said, pending } = teach(createCreature('bonfang', 19), xpAt(20) - xpAt(19));
    expect(creature.moves).toEqual(['draftPeck', 'cinderFlick', 'sootPuff', 'kilnRush']);
    expect(pending).toEqual([{ creature, move: 'pyreCrash' }]);
    expect(said).toContain('Bonfang wants to learn Pyre Crash.');
  });

  it('forgets the chosen move, or skips the new one', () => {
    const { creature, pending } = teach(createCreature('bonfang', 19), xpAt(20) - xpAt(19));
    const said: string[] = [];
    resolveLearning(pending[0], 1, (text) => said.push(text));
    expect(creature.moves).toEqual(['draftPeck', 'sootPuff', 'kilnRush', 'pyreCrash']);
    expect(creature.uses.cinderFlick).toBeUndefined();
    expect(creature.uses.pyreCrash).toBeGreaterThan(0);
    expect(said).toEqual(['Bonfang forgets Cinder Flick and learns Pyre Crash!']);

    const skipped = teach(createCreature('bonfang', 19), xpAt(20) - xpAt(19));
    resolveLearning(skipped.pending[0], null, (text) => said.push(text));
    expect(skipped.creature.moves).toEqual(['draftPeck', 'cinderFlick', 'sootPuff', 'kilnRush']);
    expect(said.at(-1)).toBe('Bonfang did not learn Pyre Crash.');
  });

  it('goes to the creature that wins, and registers an evolution', () => {
    const player = newPlayer('kindlet');
    player.party[0].xp = xpAt(12) - 1;
    const foe = createCreature('mossop', 4);
    foe.hp = 1;
    const log = takeTurn(startBattle(player, foe), { kind: 'move', move: 'coalNip' }, () => 0.99);
    expect(player.party[0].species).toBe('bonfang');
    expect(player.caught).toContain('bonfang');
    expect(log[0]).toMatchObject({ species: 'kindlet', level: 5 });
    expect(log.at(-1)).toMatchObject({ species: 'bonfang', level: 12 });
  });
});

describe('XP split', () => {
  const finish = (player: Player, battle: ReturnType<typeof startBattle>) => {
    battle.foe.hp = 1;
    takeTurn(battle, { kind: 'move', move: player.party[battle.active].moves[0] }, () => 0.99);
  };

  it('is shared by the creatures that fought and are still standing', () => {
    const player = newPlayer('kindlet', 'brinny', 'mossop');
    const battle = startBattle(player, createCreature('pipwing', 4));
    takeTurn(battle, { kind: 'switch', index: 1 }, () => 0.99);
    finish(player, battle);
    const share = Math.floor(xpReward(battle.foe) / 2);
    expect(player.party.map((c) => c.xp)).toEqual([xpAt(5) + share, xpAt(5) + share, xpAt(5)]);
  });

  it('skips a creature that was knocked out', () => {
    const player = newPlayer('kindlet', 'brinny');
    const battle = startBattle(player, createCreature('pipwing', 4));
    takeTurn(battle, { kind: 'switch', index: 1 }, () => 0.99);
    player.party[0].hp = 0;
    finish(player, battle);
    expect(player.party.map((c) => c.xp)).toEqual([xpAt(5), xpAt(5) + xpReward(battle.foe)]);
  });

  it('queues a fifth move for every creature that earns one', () => {
    const player = newPlayer('bonfang');
    player.party[0] = createCreature('bonfang', 19);
    player.party[0].xp = xpAt(20) - 1;
    const battle = startBattle(player, createCreature('pipwing', 4));
    finish(player, battle);
    expect(battle.learning).toEqual([{ creature: player.party[0], move: 'pyreCrash' }]);
  });
});
