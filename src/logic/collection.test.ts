import { describe, expect, it } from 'vitest';
import { FONT_CHARS } from '../art/font';
import { startBattle, takeTurn } from './battle';
import {
  addCreature, catchChance, chooseStarter, deposit, gainXp, makeLead, PARTY_SIZE, STARTERS, withdraw, xpReward,
} from './collection';
import { createCreature, SPECIES, xpAt, type Player } from './creature';
import { paginate } from './world';

const newPlayer = (...ids: string[]): Player => ({
  party: ids.map((id) => createCreature(id, 5)),
  storage: [],
  bag: { snare: 2 },
  seen: [],
  caught: [],
});

const teach = (creature = createCreature('kindlet', 5), amount = 0) => {
  const said: string[] = [];
  gainXp(creature, amount, (text) => said.push(text));
  return { creature, said };
};

describe('species data', () => {
  it('can be caught, trained, evolved and described', () => {
    for (const [id, species] of Object.entries(SPECIES)) {
      expect(species.catchRate, id).toBeGreaterThan(0);
      expect(species.catchRate, id).toBeLessThanOrEqual(255);
      expect(species.xpYield, id).toBeGreaterThan(0);
      if (species.evolves) expect(SPECIES[species.evolves.into], id).toBeDefined();
      for (const ch of species.entry.toUpperCase()) expect(FONT_CHARS, id).toContain(ch);
      expect(paginate(species.entry, 24, 4), id).toHaveLength(1);
    }
    expect(Object.values(SPECIES).filter((s) => s.evolves)).toHaveLength(4);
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
    const { creature, said } = teach(undefined, xpAt(12) - xpAt(5));
    expect(creature).toMatchObject({ species: 'bonfang', level: 12 });
    expect(creature.moves).toEqual(['coalNip', 'draftPeck', 'sootPuff', 'kilnRush']);
    expect(creature.uses.kilnRush).toBe(15);
    expect(said).toContain('Kindlet learned Soot Puff!');
    expect(said.at(-1)).toBe('Kindlet grows into Bonfang!');
  });

  it('forgets the oldest move when all four slots are full', () => {
    const { creature, said } = teach(createCreature('bonfang', 19), xpAt(20) - xpAt(19));
    expect(creature.moves).toEqual(['draftPeck', 'sootPuff', 'kilnRush', 'pyreCrash']);
    expect(creature.uses.coalNip).toBeUndefined();
    expect(said).toContain('Bonfang forgets Coal Nip.');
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
