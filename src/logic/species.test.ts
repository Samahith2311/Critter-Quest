import { describe, expect, it } from 'vitest';
import { createCreature, FALLBACK_MOVE, MOVES, SPECIES, xpAt, type Species } from './creature';
import { gainXp } from './collection';
import { MAPS } from './world';

const all = Object.entries(SPECIES);
const grownInto = new Set(all.flatMap(([, s]) => (s.evolves ? [s.evolves.into] : [])));
const total = ({ base }: Species): number => base.hp + base.atk + base.def + base.spd;

describe('the roster', () => {
  it('has the creatures of both plans after the first nine, with their names and types', () => {
    expect(all).toHaveLength(27);
    expect(all.slice(9).map(([id, s]) => [id, s.name, s.type])).toEqual([
      ['tidecap', 'Tidecap', 'brine'], ['bulwhelk', 'Bulwhelk', 'brine'],
      ['sedgit', 'Sedgit', 'moss'], ['rushstilt', 'Rushstilt', 'moss'],
      ['whiffet', 'Whiffet', 'gale'], ['billowyrm', 'Billowyrm', 'gale'],
      ['flintling', 'Flintling', 'ember'], ['flintmail', 'Flintmail', 'ember'],
      ['glimbuoy', 'Glimbuoy', 'brine'],
      ['huffkin', 'Huffkin', 'ember'], ['huffurnace', 'Huffurnace', 'ember'],
      ['beckling', 'Beckling', 'brine'], ['cataroar', 'Cataroar', 'brine'],
      ['cairnip', 'Cairnip', 'moss'], ['cairngrove', 'Cairngrove', 'moss'],
      ['swivane', 'Swivane', 'gale'], ['vanemast', 'Vanemast', 'gale'],
      ['crooklume', 'Crooklume', 'moss'],
    ]);
  });

  it('has twelve evolution pairs, those of Marram Path at level 18 and those of Heather Climb at 26', () => {
    expect(all.flatMap(([id, s]) => (s.evolves ? [[id, s.evolves.into, s.evolves.level]] : []))).toEqual([
      ['kindlet', 'bonfang', 12], ['brinny', 'brinemaw', 12], ['mossop', 'mosshorn', 12], ['pipwing', 'galecrest', 11],
      ['tidecap', 'bulwhelk', 18], ['sedgit', 'rushstilt', 18], ['whiffet', 'billowyrm', 18], ['flintling', 'flintmail', 18],
      ['huffkin', 'huffurnace', 26], ['beckling', 'cataroar', 26],
      ['cairnip', 'cairngrove', 26], ['swivane', 'vanemast', 26],
    ]);
  });

  it('makes the Heather Climb lines as strong as the Marram Path ones, so older teams stay useful', () => {
    for (const id of ['huffkin', 'beckling', 'cairnip', 'swivane']) {
      expect(total(SPECIES[id]), id).toBeGreaterThanOrEqual(200);
      expect(total(SPECIES[id]), id).toBeLessThanOrEqual(210);
      const grown = SPECIES[id].evolves!.into;
      expect(total(SPECIES[grown]), grown).toBeGreaterThanOrEqual(280);
      expect(total(SPECIES[grown]), grown).toBeLessThanOrEqual(290);
    }
  });

  it('keeps every chain sound: one step, same type, and the grown form is stronger, rarer and worth more', () => {
    expect(grownInto.size).toBe(12); // no creature is grown into twice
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

  it('evolves each creature when it reaches its level, and not before', () => {
    for (const [id, { evolves }] of all) {
      if (!evolves) continue;
      const { level, into } = evolves;
      const creature = createCreature(id, level - 1);
      gainXp(creature, xpAt(level) - xpAt(level - 1) - 1, () => {}, []);
      expect(creature.species, id).toBe(id);
      gainXp(creature, 1, () => {}, []);
      expect(creature.species, id).toBe(into);
      expect(creature.maxHp, id).toBeGreaterThan(createCreature(id, level).maxHp);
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

  it('keeps Crooklume rare and single-stage, a match for the evolved creatures but not ahead of them', () => {
    const { crooklume, lanterlo } = SPECIES;
    const evolved = [...grownInto].map((id) => SPECIES[id]);
    const totals = evolved.map(total);
    expect(crooklume.evolves).toBeUndefined();
    expect(grownInto.has('crooklume')).toBe(false);
    expect(crooklume.catchRate).toBe(lanterlo.catchRate);
    expect(Math.min(...all.map(([, s]) => s.catchRate))).toBe(crooklume.catchRate); // none is harder to catch
    expect(total(crooklume)).toBeGreaterThanOrEqual(Math.min(...totals));
    expect(total(crooklume)).toBeLessThan(Math.max(...totals));
    for (const stat of ['hp', 'atk', 'def', 'spd'] as const) {
      expect(evolved.filter((s) => s.base[stat] > crooklume.base[stat]).length, stat).toBeGreaterThanOrEqual(3);
    }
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
    const anywhere = new Set(Object.values(MAPS).flatMap((map) => map.wild ?? []).map((w) => w.species));
    for (const [id, { habitat }] of all) {
      if (onFernway.has(id)) expect(habitat, id).toContain('Fernway Route');
      else if (grownInto.has(id)) expect(habitat, id).toBe('Grows from a smaller critter.');
      else if (['huffkin', 'beckling', 'cairnip', 'swivane', 'crooklume'].includes(id)) {
        expect(habitat, id).toContain('Heather Climb');
        expect(anywhere.has(id), `${id} waits for the road of phase B1`).toBe(false);
      } else {
        expect(habitat, id).toContain('Marram Path');
        expect(onMarram.has(id), `${id} is on Marram Path`).toBe(true);
      }
    }
  });
});
