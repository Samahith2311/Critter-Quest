import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { MAPS } from '../logic/world';
import { arenaFor, buildArena } from './arena';

/** The sky is painted on a canvas, and there is none here. */
beforeAll(() => {
  const g = { createLinearGradient: () => ({ addColorStop: () => undefined }), fillRect: () => undefined };
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => g }) });
});

const meshes = (group: THREE.Group): THREE.Mesh[] => {
  const found: THREE.Mesh[] = [];
  group.traverse((o) => void ((o as THREE.Mesh).isMesh && found.push(o as THREE.Mesh)));
  return found;
};

describe('battle arenas', () => {
  it('fights on the coast on Marram Path and in Driftquay, under a roof indoors, on the meadow elsewhere', () => {
    expect(Object.fromEntries(Object.keys(MAPS).map((id) => [id, arenaFor(id)]))).toEqual({
      town: 'meadow', route: 'meadow', hall: 'hall', rest: 'hall', shop: 'hall',
      marram: 'coast', driftquay: 'coast', driftquayRest: 'hall', driftquayShop: 'hall', driftquayHall: 'hall',
      climb: 'meadow', kilnscar: 'meadow', kilnscarRest: 'hall', kilnscarShop: 'hall', kilnscarHall: 'hall',
    });
  });

  it('has a coast with sea in it, at no more draw calls than the meadow', () => {
    const coast = buildArena('coast');
    expect(coast.group.getObjectByName('sea')).toBeDefined();
    expect(meshes(coast.group).length).toBeLessThanOrEqual(meshes(buildArena('meadow').group).length);
  });

  it.each(['meadow', 'coast', 'hall'] as const)('frees every geometry and material of the %s', (kind) => {
    const arena = buildArena(kind);
    const held = new Set<THREE.BufferGeometry | THREE.Material>();
    for (const { geometry, material } of meshes(arena.group)) {
      held.add(geometry);
      for (const m of [material].flat()) held.add(m);
    }
    const left = new Set(held);
    for (const thing of held) thing.addEventListener('dispose' as never, () => left.delete(thing));
    arena.dispose();
    expect(held.size).toBeGreaterThan(0);
    expect(left.size).toBe(0);
  });
});
