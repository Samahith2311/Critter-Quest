import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { BADGES, mapFor, MAPS, type GameMap } from '../logic/world';
import { buildBell, buildFloat, buildMap, disposeGroup, LOST_THINGS } from './mapview';
import { outfitOf, Person } from './people';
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

  it('makes Kilnscar a smoking quarry town, with the usual rooms in its two houses, drawn in no more parts than Driftquay', () => {
    expect(THEMES.kilnscar).toMatchObject({ title: 'Kilnscar', outdoors: true, quarry: true, smoke: true });
    expect(THEMES.kilnscarRest).toBe(THEMES.rest);
    expect(THEMES.kilnscarShop).toBe(THEMES.shop);
    expect(THEMES.kilnscarHall).toMatchObject({ title: 'Kilnscar Trial Hall', outdoors: false, prop: 'anvil' });
    expect(THEMES.kilnscarHall.glow, 'its channels are molten').toBeDefined();
    const drawn = (id: string) => { // what the game draws of a town with every road open: the map and its people
      const map = mapFor(id, Object.keys(BADGES));
      const parts: THREE.Object3D[] = [];
      for (const root of [buildMap(id, map, themeFor(id)).group, ...map.npcs.map((npc, i) => new Person(outfitOf(npc, i)).root)]) {
        root.traverse((o) => void ((o as THREE.Mesh).isMesh && parts.push(o)));
      }
      return parts.length;
    };
    expect(drawn('kilnscar')).toBeLessThanOrEqual(drawn('driftquay'));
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

  it('draws one open gate across its G tiles, with nothing standing in the way through', () => {
    const top: GameMap = { rows: ['KGGK', 'K,,K', '.,,.', '.,,.'], encounterRate: 0, warps: [], npcs: [], signs: [] };
    const { group } = buildMap('top', top, themeFor('route'));
    const gates = named(group, 'gate');
    expect(gates).toHaveLength(1);
    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(gates[0]);
    expect(box.min.x).toBeLessThanOrEqual(0.5); // spans both tiles from edge to edge
    expect(box.max.x).toBeGreaterThanOrEqual(2.5);
    const doors = named(group, 'gate-door').map((door) => new THREE.Box3().setFromObject(door));
    expect(doors).toHaveLength(2);
    for (const door of doors) expect(door.min.z, 'folded back in front of the rocks, where it can be seen').toBeGreaterThan(0.4);
    const way = new THREE.Box3(new THREE.Vector3(0.75, 0, -2), new THREE.Vector3(2.25, 1.3, 2)); // as tall as a person
    gates[0].traverse((part) => {
      if ((part as THREE.Mesh).isMesh) expect(new THREE.Box3().setFromObject(part).intersectsBox(way), 'blocks the way').toBe(false);
    });
    expect(named(buildMap('coast', coast, themeFor('marram')).group, 'gate')).toHaveLength(0);
  });

  describe('a forge town', () => {
    const quarry: GameMap = {
      rows: ['KKKK', 'RRRR', 'HDHH', '....', 'K..K'], encounterRate: 0, warps: [], signs: [{ x: 1, y: 2, text: 'SHUT' }], npcs: [],
    };
    const forge = { ...THEMES.town, quarry: true, smoke: true, windows: [0xffd27a, 0xe8862a] as [number, number], roofs: [0x3a3f4a] };
    const colorOf = (object: THREE.Object3D) => ((object as THREE.Mesh).material as THREE.MeshLambertMaterial).color.getHex();
    const plain = buildMap('quarry', quarry, THEMES.town).group;
    const { group } = buildMap('quarry', quarry, forge);

    it('has windows and roofs in the colours its theme asks for, and the usual ones elsewhere', () => {
      expect(named(group, 'window').map(colorOf)).toEqual([0xffd27a]);
      expect(named(group, 'roof').map(colorOf)).toEqual([0x3a3f4a]);
      expect(named(plain, 'window').map(colorOf)).toEqual([0x9fd8f5]);
      expect(named(plain, 'roof').map(colorOf)).toEqual([0xd8473c]);
    });

    it('draws the walls of every house at once, and the windows too, each on its own tile', () => {
      const row: GameMap = { rows: ['RR.R', 'HD.H', '....'], encounterRate: 0, warps: [], signs: [{ x: 1, y: 1, text: 'SHUT' }], npcs: [] };
      const street = buildMap('row', row, forge).group;
      const seats = (name: string) => {
        const [mesh, ...more] = named(street, name) as THREE.InstancedMesh[];
        expect(more, name).toEqual([]);
        return Array.from({ length: mesh.count }, (_, i) => {
          const seat = new THREE.Matrix4();
          mesh.getMatrixAt(i, seat);
          const { x, z } = new THREE.Vector3().setFromMatrixPosition(seat);
          return `${x},${Math.floor(z)}`;
        }).sort();
      };
      expect(seats('walls')).toEqual(['0,0', '0,1', '1,0', '3,0', '3,1']);
      for (const part of ['window', 'window-frame', 'window-sill']) expect(seats(part), part).toEqual(['0,1', '3,1']);
      expect(named(buildMap('coast', { ...coast, rows: ['....', '....'], signs: [] }, forge).group, 'walls'), 'no houses, no walls').toEqual([]);
    });

    it('smokes from the chimneys, in one draw call, and only where the theme says so', () => {
      const [smoke, ...more] = named(group, 'smoke') as THREE.InstancedMesh[];
      expect(more).toEqual([]);
      expect(smoke.count).toBeGreaterThan(2);
      const seat = new THREE.Matrix4();
      smoke.getMatrixAt(0, seat);
      expect(new THREE.Vector3().setFromMatrixPosition(seat).y, 'starts at the top of the chimney').toBeGreaterThan(2.4);
      expect(named(plain, 'smoke')).toEqual([]);
    });

    it('is walled by cut stone, high at the back and low in front of the camera', () => {
      const [rocks] = named(group, 'rocks') as THREE.InstancedMesh[];
      const height = (i: number) => {
        const seat = new THREE.Matrix4();
        rocks.getMatrixAt(i, seat);
        return new THREE.Vector3().setFromMatrixScale(seat).y;
      };
      expect(rocks.count).toBe(6);
      expect(Math.min(...[0, 1, 2, 3].map(height))).toBeGreaterThan(1.5);
      expect(Math.max(...[4, 5].map(height))).toBeLessThan(0.8);
    });
  });

  describe('a foundry', () => {
    const room: GameMap = { rows: ['BBBBB', 'BWFPB', 'BBMBB'], encounterRate: 0, warps: [], signs: [], npcs: [] };
    const channel = (group: THREE.Group) => (named(group, 'water')[0] as THREE.Mesh).material as THREE.MeshLambertMaterial;

    it('has channels that glow in the colour its theme asks for, and blue water elsewhere', () => {
      const molten = channel(buildMap('room', room, { ...THEMES.hall, water: 0xff9a3a, glow: 0xd8480e }).group);
      expect([molten.color.getHex(), molten.emissive.getHex()]).toEqual([0xff9a3a, 0xd8480e]);
      expect(channel(buildMap('room', room, THEMES.hall).group).emissive.getHex()).toBe(0x0b3a70);
    });

    it('has anvils where its theme asks for them, and pillars elsewhere', () => {
      const forge = buildMap('room', room, { ...THEMES.hall, prop: 'anvil' }).group;
      expect(named(forge, 'anvil').map((o) => [o.position.x, o.position.z])).toEqual([[3, 1]]);
      expect(named(buildMap('room', room, THEMES.hall).group, 'anvil')).toEqual([]);
    });
  });

  it('has a model for the things lost on each map where a side quest looks for some', () => {
    expect(Object.keys(LOST_THINGS).sort()).toEqual(Object.keys(MAPS).filter((id) => MAPS[id].floats).sort());
    expect(LOST_THINGS.marram).toBe(buildFloat);
    expect(LOST_THINGS.climb).toBe(buildBell);
  });

  it('makes a flock bell about as big as a cork float, standing on the ground', () => {
    const [bell, float] = [buildBell(), buildFloat()].map((model) => new THREE.Box3().setFromObject(model));
    expect(bell.min.y).toBeGreaterThanOrEqual(-0.01);
    const [size, other] = [bell, float].map((box) => box.getSize(new THREE.Vector3()));
    expect(size.y / other.y).toBeGreaterThan(0.8);
    expect(size.y / other.y).toBeLessThan(1.3);
    expect(Math.max(size.x, size.z)).toBeLessThan(0.8); // inside its own tile
  });

  it.each(Object.entries(LOST_THINGS))('frees every geometry and material of the thing lost on %s', (_, build) => {
    const float = build();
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

  it.each(Object.keys(MAPS))('builds %s without a complaint from three.js', (id) => {
    const complaints = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')];
    buildMap(id, MAPS[id], themeFor(id)).dispose();
    for (const complaint of complaints) {
      expect(complaint).not.toHaveBeenCalled();
      complaint.mockRestore();
    }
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
