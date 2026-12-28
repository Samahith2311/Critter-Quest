import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { mapFor, MAPS, type GameMap } from '../logic/world';
import { buildFloat, buildMap, disposeGroup } from './mapview';
import { outfitOf } from './people';
import { THEMES, themeFor } from './themes';

/** A small coast: a row of rocks, a shut door with something to read, and a signpost. */
const coast: GameMap = {
  rows: ['KKKK', 'RHDH', '..S.', '....'],
  encounterRate: 0,
  warps: [],
  signs: [{ x: 2, y: 1, text: 'SHUT' }, { x: 2, y: 2, text: 'HI' }],
  npcs: [],
};

const named = (group: THREE.Group, name: string) => {
  const found: THREE.Object3D[] = [];
  group.traverse((o) => void (o.name === name && found.push(o)));
  return found;
};

describe('map drawing', () => {
  it('draws a rock on each K tile', () => {
    const [rocks] = named(buildMap('coast', coast, themeFor('marram')).group, 'rocks');
    expect((rocks as THREE.InstancedMesh).count).toBe(4);
  });

  it('stands a signpost on a sign tile, but not in a doorway that only has words', () => {
    const posts = named(buildMap('coast', coast, themeFor('driftquay')).group, 'signpost');
    expect(posts.map((p) => [p.position.x, p.position.z])).toEqual([[2, 2]]);
  });

  it('has a coastal look of its own for Marram Path and Driftquay, and room looks for its two houses', () => {
    for (const id of ['marram', 'driftquay']) {
      expect(THEMES[id].outdoors, id).toBe(true);
      expect(THEMES[id].ground, id).not.toBe(THEMES.town.ground);
    }
    expect(THEMES.marram.title).toBe('Marram Path');
    expect(THEMES.driftquay.title).toBe('Driftquay');
    expect(THEMES.driftquayRest).toBe(THEMES.rest);
    expect(THEMES.driftquayShop).toBe(THEMES.shop);
    expect(THEMES.driftquayHall).toMatchObject({ title: 'Driftquay Trial Hall', outdoors: false });
    expect(THEMES.driftquayHall.wall).not.toBe(THEMES.hall.wall);
  });

  it('has a look written down for every map, and a moor of its own for Heather Climb', () => {
    for (const id of Object.keys(MAPS)) expect(THEMES, id).toHaveProperty(id);
    expect(THEMES.climb).toMatchObject({ title: 'Heather Climb', outdoors: true, pines: true });
    for (const id of ['town', 'route', 'marram', 'driftquay']) expect(THEMES.climb.ground, id).not.toBe(THEMES[id].ground);
  });

  it('dresses Woodcutter Osk as a woodcutter, on either side of the road', () => {
    for (const badges of [[], ['gale']]) {
      const npcs = mapFor('route', badges).npcs;
      const osk = npcs.findIndex((n) => n.gate);
      expect(outfitOf(npcs[osk], osk)).toBe('woodcutter');
    }
  });

  it('dresses anyone else guarding a road for their own trade', () => {
    const osk = MAPS.route.npcs.find((n) => n.gate)!;
    expect(outfitOf({ ...osk, gate: { ...osk.gate!, trade: 'roadmender' } }, 0)).toBe('roadmender');
  });

  it('draws one shut gate across its G tiles, with words to read but no signpost', () => {
    const top: GameMap = {
      rows: ['KGGK', 'K,,K', '.,,.', '.,,.'], encounterRate: 0, warps: [], npcs: [],
      signs: [{ x: 1, y: 0, text: 'SHUT' }, { x: 2, y: 0, text: 'SHUT' }],
    };
    const { group } = buildMap('top', top, themeFor('route'));
    const gates = named(group, 'gate');
    expect(gates).toHaveLength(1);
    const box = new THREE.Box3().setFromObject(gates[0]);
    expect(box.min.x).toBeLessThanOrEqual(0.5); // closes both tiles from edge to edge
    expect(box.max.x).toBeGreaterThanOrEqual(2.5);
    expect(box.max.y).toBeGreaterThan(1.2); // taller than a person
    expect(named(group, 'signpost')).toHaveLength(0);
    expect(named(buildMap('coast', coast, themeFor('marram')).group, 'gate')).toHaveLength(0);
  });

  it('frees every geometry and material of a cork float', () => {
    const float = buildFloat();
    const held = new Set<THREE.BufferGeometry | THREE.Material>();
    float.traverse((o) => {
      const { geometry, material } = o as THREE.Mesh;
      if (geometry) held.add(geometry);
      for (const m of [material].flat()) if (m) held.add(m);
    });
    const left = new Set(held);
    for (const thing of held) thing.addEventListener('dispose' as never, () => left.delete(thing));
    disposeGroup(float);
    expect(held.size).toBeGreaterThanOrEqual(4);
    expect(left.size).toBe(0);
  });

  it.each(Object.keys(MAPS))('frees every geometry and material of %s when it is left', (id) => {
    const view = buildMap(id, MAPS[id], themeFor(id));
    const held = new Set<THREE.BufferGeometry | THREE.Material>();
    view.group.traverse((o) => {
      const { geometry, material } = o as THREE.Mesh;
      if (geometry) held.add(geometry);
      for (const m of [material].flat()) if (m) held.add(m);
    });
    const left = new Set(held);
    for (const thing of held) thing.addEventListener('dispose' as never, () => left.delete(thing));
    view.dispose();
    expect(held.size).toBeGreaterThan(0);
    expect(left.size).toBe(0);
  });
});
