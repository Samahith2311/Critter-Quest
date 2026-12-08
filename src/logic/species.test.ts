import { describe, expect, it } from 'vitest';
import { createCreature, FALLBACK_MOVE, MOVES, SPECIES, xpAt, type Species } from './creature';
import { gainXp } from './collection';
import { MAPS } from './world';

const all = Object.entries(SPECIES);
const grownInto = new Set(all.flatMap(([, s]) => (s.evolves ? [s.evolves.into] : [])));
const total = ({ base }: Species): number => base.hp + base.atk + base.def + base.spd;

describe('the roster', () => {
  it('has the nine new creatures of the plan after the first nine, with their names and types', () => {
    expect(all).toHaveLength(18);
    expect(all.slice(9).map(([id, s]) => [id, s.name, s.type])).toEqual([
      ['tidecap', 'Tidecap', 'brine'], ['bulwhelk', 'Bulwhelk', 'brine'],
      ['sedgit', 'Sedgit', 'moss'], ['rushstilt', 'Rushstilt', 'moss'],
      ['whiffet', 'Whiffet', 'gale'], ['billowyrm', 'Billowyrm', 'gale'],
      ['flintling', 'Flintling', 'ember'], ['flintmail', 'Flintmail', 'ember'],
      ['glimbuoy', 'Glimbuoy', 'brine'],
    ]);
  });

  it('has eight evolution pairs, the new four at level 18', () => {
    expect(all.flatMap(([id, s]) => (s.evolves ? [[id, s.evolves.into, s.evolves.level]] : []))).toEqual([
      ['kindlet', 'bonfang', 12], ['brinny', 'brinemaw', 12], ['mossop', 'mosshorn', 12], ['pipwing', 'galecrest', 11],
      ['tidecap', 'bulwhelk', 18], ['sedgit', 'rushstilt', 18], ['whiffet', 'billowyrm', 18], ['flintling', 'flintmail', 18],
    ]);
  });

  it('keeps every chain sound: one step, same type, and the grown form is stronger, rarer and worth more', () => {
    expect(grownInto.size).toBe(8); // no creature is grown into twice
    for (const [id, species] of all) {
      if (!species.evolves) continue;
      const grown = SPECIES[species.evolves.into];
      expect(grown, id).toBeDefined();
      expect(grown.evolves, id).toBeUndefined();
      expect(grown.type, id).toBe(species.type);
      expect(grown.learnset, id).toEqual(species.learnset); // no move is lost by evolving
      expect(total(grown), id).toBeGreaterThan(total(species));
      expect(grown.catchRate, id).toBeLessThan(species.catchRate);
      expect(grown.xpYield, id).toBeGreaterThan(species.xpYield);
    }
  });

  it('evolves each new creature when it reaches level 18', () => {
    for (const id of ['tidecap', 'sedgit', 'whiffet', 'flintling']) {
      const creature = createCreature(id, 17);
      gainXp(creature, xpAt(18) - xpAt(17), () => {}, []);
      expect(creature.species, id).toBe(SPECIES[id].evolves!.into);
      expect(creature.maxHp, id).toBeGreaterThan(createCreature(id, 18).maxHp);
    }
  });

  it('gives whole-number stats, a catch rate from 1 to 255 and an XP yield', () => {
    for (const [id, species] of all) {
      for (const value of [...Object.values(species.base), species.catchRate, species.xpYield]) {
        expect(Number.isInteger(value) && value > 0, id).toBe(true);
      }
      expect(species.catchRate, id).toBeLessThanOrEqual(255);
    }
  });

  it('keeps Glimbuoy rare and single-stage, as strong and as hard to catch as the other rare creature', () => {
    expect(SPECIES.glimbuoy.evolves).toBeUndefined();
    expect(grownInto.has('glimbuoy')).toBe(false);
    expect(SPECIES.glimbuoy.catchRate).toBe(SPECIES.lanterlo.catchRate);
    expect(Math.abs(total(SPECIES.glimbuoy) - total(SPECIES.lanterlo))).toBeLessThanOrEqual(10);
  });

  it('has learnsets of real moves, in level order, starting at level 1 and never twice', () => {
    for (const [id, { learnset }] of all) {
      const levels = learnset.map(([level]) => level);
      const moves = learnset.map(([, move]) => move);
      expect(levels[0], id).toBe(1);
      expect(levels, id).toEqual([...levels].sort((a, b) => a - b));
      expect(new Set(moves).size, id).toBe(moves.length);
      for (const move of moves) expect(move !== FALLBACK_MOVE && MOVES[move] !== undefined, `${id} ${move}`).toBe(true);
    }
  });

  it('has its own Field Guide entry for each creature', () => {
    for (const [id, { entry }] of all) expect(entry.length, id).toBeGreaterThan(20);
    expect(new Set(all.map(([, s]) => s.entry)).size).toBe(all.length);
  });
});

describe('Field Guide habitats', () => {
  it('says where to look, matching where each creature really is', () => {
    const onFernway = new Set(MAPS.route.wild!.map((w) => w.species));
    const onMarram = new Set(MAPS.marram?.wild!.map((w) => w.species));
    for (const [id, { habitat }] of all) {
      if (onFernway.has(id)) expect(habitat, id).toContain('Fernway Route');
      else if (grownInto.has(id)) expect(habitat, id).toBe('Grows from a smaller critter.');
      else {
        expect(habitat, id).toContain('Marram Path');
        expect(onMarram.has(id), `${id} is on Marram Path`).toBe(true);
      }
    }
  });
});
