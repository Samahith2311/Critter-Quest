import { describe, expect, it } from 'vitest';
import creatureData from '../data/creatures.json';
import partsSource from './creatureParts.ts?raw';
import creaturesSource from './creatures.ts?raw';
import { CREATURE_IDS, CREATURE_SIZE, drawCreature, type CreatureView } from './creatures';
import type { Pixels } from './pixels';

const VIEWS: CreatureView[] = ['front', 'back'];
const TOTAL = CREATURE_SIZE * CREATURE_SIZE;

const sprites = new Map<string, Pixels>();
for (const id of CREATURE_IDS) for (const view of VIEWS) sprites.set(`${id}/${view}`, drawCreature(id, view));
const sprite = (id: string, view: CreatureView): Pixels => sprites.get(`${id}/${view}`) as Pixels;

const lowestRow = (p: Pixels): number => {
  for (let y = p.height - 1; y >= 0; y--) for (let x = 0; x < p.width; x++) if (p.get(x, y) !== null) return y;
  return -1;
};

describe('creature art', () => {
  it('has art for exactly the creatures in the data, in the same order', () => {
    expect(CREATURE_IDS).toEqual(Object.keys(creatureData));
  });

  it('draws every species and view as a 48x48 picture', () => {
    expect(CREATURE_SIZE).toBe(48);
    for (const [name, p] of sprites) {
      expect(p.width, name).toBe(48);
      expect(p.height, name).toBe(48);
    }
  });

  it('uses plenty of colour and fills a sensible part of the box', () => {
    for (const [name, p] of sprites) {
      const colours = new Set(p.data.filter((c) => c !== null));
      expect(colours.size, name).toBeGreaterThanOrEqual(8);
      expect(p.filled / TOTAL, name).toBeGreaterThan(0.25);
      expect(p.filled / TOTAL, name).toBeLessThan(0.85);
    }
  });

  it('stands on the platform: the lowest pixel sits on rows 44-47 (lanterlo floats: 40-47)', () => {
    for (const [name, p] of sprites) {
      const low = lowestRow(p);
      expect(low, name).toBeLessThanOrEqual(47);
      expect(low, name).toBeGreaterThanOrEqual(name.startsWith('lanterlo') ? 40 : 44);
    }
  });

  it('draws a back view that clearly differs from the front', () => {
    for (const id of CREATURE_IDS) {
      const [front, back] = [sprite(id, 'front'), sprite(id, 'back')];
      let different = 0;
      for (let i = 0; i < TOTAL; i++) if (front.data[i] !== back.data[i]) different++;
      expect(different / TOTAL, id).toBeGreaterThanOrEqual(0.08);
    }
  });

  it('gives every species its own silhouette', () => {
    for (let a = 0; a < CREATURE_IDS.length; a++) {
      for (let b = a + 1; b < CREATURE_IDS.length; b++) {
        const [pa, pb] = [sprite(CREATURE_IDS[a], 'front'), sprite(CREATURE_IDS[b], 'front')];
        let union = 0;
        let apart = 0;
        for (let i = 0; i < TOTAL; i++) {
          const [inA, inB] = [pa.data[i] !== null, pb.data[i] !== null];
          if (inA || inB) union++;
          if (inA !== inB) apart++;
        }
        expect(apart / union, `${CREATURE_IDS[a]} vs ${CREATURE_IDS[b]}`).toBeGreaterThanOrEqual(0.15);
      }
    }
  });

  it('draws the same picture every time', () => {
    for (const id of CREATURE_IDS) for (const view of VIEWS) expect(drawCreature(id, view).data, `${id}/${view}`).toEqual(sprite(id, view).data);
  });

  it('draws a fresh picture on each call, so callers can change it safely', () => {
    const first = drawCreature('kindlet', 'front');
    first.set(0, 0, 0xffffff);
    expect(drawCreature('kindlet', 'front').get(0, 0)).toBeNull();
  });

  it('throws for an unknown species', () => {
    expect(() => drawCreature('nobody', 'front')).toThrow();
    expect(() => drawCreature('constructor', 'back')).toThrow();
  });

  it('keeps other franchises out of the art code', () => {
    const banned = /pokemon|nintendo|pikachu|charmander|squirtle|bulbasaur/i;
    expect(creaturesSource).not.toMatch(banned);
    expect(partsSource).not.toMatch(banned);
  });
});
