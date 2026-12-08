import { describe, expect, it } from 'vitest';
import { SPECIES } from './creature';
import { MAPS } from './world';

const all = Object.entries(SPECIES);
const grownInto = new Set(all.flatMap(([, s]) => (s.evolves ? [s.evolves.into] : [])));

describe('Field Guide habitats', () => {
  it('says where to look, matching where each creature really is', () => {
    const onFernway = new Set(MAPS.route.wild!.map((w) => w.species));
    for (const [id, { habitat }] of all) {
      if (onFernway.has(id)) expect(habitat, id).toContain('Fernway Route');
      else if (grownInto.has(id)) expect(habitat, id).toBe('Grows from a smaller critter.');
      else expect(habitat, id).toContain('Marram Path'); // Route 2 opens in Phase B
    }
  });
});
