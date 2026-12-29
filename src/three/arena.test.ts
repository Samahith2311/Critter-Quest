import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { MAPS } from '../logic/world';
import { arenaFor, buildArena, FOE_SPOT, MINE_SPOT } from './arena';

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

/** Where every copy of an instanced mesh stands. */
const copies = (mesh: THREE.InstancedMesh): THREE.Vector3[] => Array.from({ length: mesh.count }, (_, i) => {
  const matrix = new THREE.Matrix4();
  mesh.getMatrixAt(i, matrix);
  return new THREE.Vector3().setFromMatrixPosition(matrix);
});

describe('battle arenas', () => {
  it('fights on the coast by the sea, on the moor up Heather Climb, in the foundry in its hall, and on the meadow or under a roof elsewhere', () => {
    expect(Object.fromEntries(Object.keys(MAPS).map((id) => [id, arenaFor(id)]))).toEqual({
      town: 'meadow', route: 'meadow', hall: 'hall', rest: 'hall', shop: 'hall',
      marram: 'coast', driftquay: 'coast', driftquayRest: 'hall', driftquayShop: 'hall', driftquayHall: 'hall',
      climb: 'moor', kilnscar: 'moor', kilnscarRest: 'hall', kilnscarShop: 'hall', kilnscarHall: 'foundry',
    });
  });

  it.each([
    ['moor', 'meadow', ['stream', 'heather', 'scree']], ['foundry', 'hall', ['molten', 'furnace', 'anvil']],
  ] as const)('has a %s in far fewer parts than the %s, with %j in it', (kind, older, names) => {
    const { group } = buildArena(kind);
    for (const name of names) expect(group.getObjectByName(name), name).toBeDefined();
    expect(meshes(group).length).toBeLessThan(meshes(buildArena(older).group).length / 3);
  });

  it.each(['moor', 'foundry'] as const)('keeps the platforms of the %s clear', (kind) => {
    const { group, update } = buildArena(kind);
    update(3);
    for (const mesh of meshes(group)) {
      if (!(mesh instanceof THREE.InstancedMesh) || mesh.name === 'ground') continue;
      for (const at of copies(mesh)) for (const spot of [MINE_SPOT, FOE_SPOT]) {
        expect(Math.hypot(at.x - spot.x, at.z - spot.z), mesh.name).toBeGreaterThan(2.1);
      }
    }
  });

  it('has a coast with sea in it, at no more draw calls than the meadow', () => {
    const coast = buildArena('coast');
    expect(coast.group.getObjectByName('sea')).toBeDefined();
    expect(meshes(coast.group).length).toBeLessThanOrEqual(meshes(buildArena('meadow').group).length);
  });

  it.each(['meadow', 'coast', 'moor', 'hall', 'foundry'] as const)('frees every geometry, material, copy buffer and the sky of the %s', (kind) => {
    const arena = buildArena(kind);
    const held = new Set<object>([arena.background]);
    for (const mesh of meshes(arena.group)) {
      held.add(mesh.geometry);
      for (const m of [mesh.material].flat()) held.add(m);
      if (mesh instanceof THREE.InstancedMesh) held.add(mesh);
    }
    const left = new Set(held);
    for (const thing of held) (thing as THREE.EventDispatcher<{ dispose: object }>).addEventListener('dispose', () => left.delete(thing));
    arena.dispose();
    expect(held.size).toBeGreaterThan(0);
    expect(left.size).toBe(0);
  });
});
