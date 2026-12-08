import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TYPE_COLOR } from '../../palette';
import { SPECIES } from '../../logic/creature';
import { CreatureModel } from '../creature';
import { buildProcedural } from './models';
import brineSource from './brine.ts?raw';
import emberSource from './ember.ts?raw';
import galeSource from './gale.ts?raw';
import mossSource from './moss.ts?raw';
import modelsSource from './models.ts?raw';
import partsSource from './parts.ts?raw';

const IDS = Object.keys(SPECIES);
const EVOLUTIONS = Object.entries(SPECIES).flatMap(([id, s]) => (s.evolves ? [[id, s.evolves.into]] : []));
const FLOATING = ['lanterlo', 'whiffet', 'billowyrm', 'glimbuoy'];
const IDLE_PARTS = /^(tail|wing|ear|flame|sprout|leaf|crest|fin|antler|tendril|head)/;

const built = new Map(IDS.map((id) => [id, buildProcedural(id)]));
const box = (id: string) => new THREE.Box3().setFromObject(built.get(id)!, true);
const meshesOf = (id: string): THREE.Mesh[] => {
  const found: THREE.Mesh[] = [];
  built.get(id)!.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) found.push(o as THREE.Mesh);
  });
  return found;
};
const materialsOf = (id: string): THREE.MeshLambertMaterial[] =>
  [...new Set(meshesOf(id).map((m) => m.material as THREE.MeshLambertMaterial))];

const N = 48;
const FRAME = { x0: -1.5, x1: 1.5, y0: -0.05, y1: 2.15 };

/** The front silhouette: every world-space triangle projected onto the x-y plane, filled into an N x N mask. */
function silhouette(id: string): Uint8Array {
  const root = built.get(id)!;
  root.updateMatrixWorld(true);
  const mask = new Uint8Array(N * N);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const toCell = (v: THREE.Vector3): [number, number] => [((v.x - FRAME.x0) / (FRAME.x1 - FRAME.x0)) * N, ((FRAME.y1 - v.y) / (FRAME.y1 - FRAME.y0)) * N];
  for (const mesh of meshesOf(id)) {
    const position = mesh.geometry.getAttribute('position');
    const index = mesh.geometry.getIndex();
    const count = index ? index.count : position.count;
    for (let i = 0; i < count; i += 3) {
      const at = (n: number) => (index ? index.getX(i + n) : i + n);
      a.fromBufferAttribute(position, at(0)).applyMatrix4(mesh.matrixWorld);
      b.fromBufferAttribute(position, at(1)).applyMatrix4(mesh.matrixWorld);
      c.fromBufferAttribute(position, at(2)).applyMatrix4(mesh.matrixWorld);
      const [ax, ay] = toCell(a);
      const [bx, by] = toCell(b);
      const [cx, cy] = toCell(c);
      const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (Math.abs(area) < 1e-9) continue;
      const minX = Math.max(0, Math.floor(Math.min(ax, bx, cx)));
      const maxX = Math.min(N - 1, Math.floor(Math.max(ax, bx, cx)));
      const minY = Math.max(0, Math.floor(Math.min(ay, by, cy)));
      const maxY = Math.min(N - 1, Math.floor(Math.max(ay, by, cy)));
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const px = x + 0.5;
          const py = y + 0.5;
          const w0 = ((bx - px) * (cy - py) - (cx - px) * (by - py)) / area;
          const w1 = ((cx - px) * (ay - py) - (ax - px) * (cy - py)) / area;
          const w2 = 1 - w0 - w1;
          if (w0 >= 0 && w1 >= 0 && w2 >= 0) mask[y * N + x] = 1;
        }
      }
    }
  }
  return mask;
}

const differ = (p: Uint8Array, q: Uint8Array): number => {
  let both = 0;
  let either = 0;
  for (let i = 0; i < p.length; i++) {
    if (p[i] || q[i]) either++;
    if (p[i] !== q[i]) both++;
  }
  return either ? both / either : 0;
};

const near = (color: THREE.Color, hex: number, tolerance = 0.1): boolean => {
  const target = new THREE.Color(hex);
  return Math.hypot(color.r - target.r, color.g - target.g, color.b - target.b) < tolerance;
};

describe('procedural creature models', () => {
  it('has a model for every creature in creatures.json', () => {
    expect(IDS.length).toBe(18);
    for (const id of IDS) expect(built.get(id)).toBeInstanceOf(THREE.Group);
  });

  it.each(IDS)('%s stands on the ground, centred, at a good size', (id) => {
    const b = box(id);
    const height = b.max.y - b.min.y;
    expect(height).toBeGreaterThanOrEqual(1.2);
    expect(height).toBeLessThanOrEqual(2.0);
    const floats = built.get(id)!.userData.float as number | undefined;
    if (FLOATING.includes(id)) {
      expect(floats).toBeGreaterThan(0);
      expect(Math.abs(b.min.y)).toBeLessThan(0.5);
    } else {
      expect(floats).toBeUndefined();
      expect(Math.abs(b.min.y)).toBeLessThan(0.05);
    }
    expect(Math.abs((b.min.x + b.max.x) / 2)).toBeLessThan(0.15);
    expect(Math.abs((b.min.z + b.max.z) / 2)).toBeLessThan(0.15);
  });

  it.each(IDS)('%s is low-poly, flashable and has parts that move on their own', (id) => {
    expect(meshesOf(id).length).toBeGreaterThanOrEqual(12);
    expect(meshesOf(id).length).toBeLessThan(80);
    for (const material of materialsOf(id)) expect((material as THREE.MeshLambertMaterial).emissive).toBeInstanceOf(THREE.Color);
    for (const mesh of meshesOf(id)) expect(mesh.castShadow).toBe(true);
    let named = 0;
    built.get(id)!.traverse((o) => {
      if (IDLE_PARTS.test(o.name)) named++;
    });
    expect(named).toBeGreaterThan(0);
  });

  it.each(IDS)('%s uses its type colour', (id) => {
    const ramp = TYPE_COLOR[SPECIES[id].type];
    const hit = materialsOf(id).some((m) => near(m.color, ramp.base) || near(m.color, ramp.light));
    expect(hit).toBe(true);
  });

  it('puts left parts at negative x and right parts at positive x', () => {
    for (const id of IDS) {
      built.get(id)!.traverse((o) => {
        if (/^(wing|ear)L/.test(o.name)) expect(o.position.x).toBeLessThan(0);
        if (/^(wing|ear)R/.test(o.name)) expect(o.position.x).toBeGreaterThan(0);
      });
    }
  });

  it.each(EVOLUTIONS)('%s grows into a clearly bigger %s', (before, after) => {
    const small = box(before);
    const big = box(after);
    const taller = (big.max.y - big.min.y) / (small.max.y - small.min.y);
    const volume = (b: THREE.Box3) => { const s = b.getSize(new THREE.Vector3()); return s.x * s.y * s.z; };
    expect(taller >= 1.25 || volume(big) / volume(small) >= 1.5).toBe(true);
  });

  it('gives every species a different front silhouette', () => {
    const masks = new Map(IDS.map((id) => [id, silhouette(id)]));
    for (const id of IDS) expect([...masks.get(id)!].reduce((n, v) => n + v, 0)).toBeGreaterThan(100);
    for (let i = 0; i < IDS.length; i++) {
      for (let j = i + 1; j < IDS.length; j++) {
        const d = differ(masks.get(IDS[i])!, masks.get(IDS[j])!);
        expect(d, `${IDS[i]} vs ${IDS[j]}`).toBeGreaterThanOrEqual(0.15);
      }
    }
  });

  it.each(IDS)('%s frees every geometry and material it made when it leaves a scene', (id) => {
    const model = new CreatureModel(id, buildProcedural(id));
    const made = new Set<THREE.BufferGeometry | THREE.Material>();
    model.model.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      made.add(mesh.geometry);
      made.add(mesh.material as THREE.Material);
    });
    const freed = new Set<unknown>();
    for (const thing of made) thing.addEventListener('dispose' as never, () => freed.add(thing));
    model.dispose();
    expect(freed.size).toBe(made.size);
  });

  it('refuses unknown ids, including inherited object keys', () => {
    expect(() => buildProcedural('nope')).toThrow();
    expect(() => buildProcedural('constructor')).toThrow();
    expect(() => buildProcedural('toString')).toThrow();
  });

  it('keeps the source original', () => {
    const banned = ['pok' + 'emon', 'nin' + 'tendo', 'pika' + 'chu', 'char' + 'mander', 'squir' + 'tle', 'bulba' + 'saur'];
    const sources = [modelsSource, partsSource, emberSource, brineSource, mossSource, galeSource].join('\n').toLowerCase();
    for (const word of banned) expect(sources.includes(word), word).toBe(false);
  });
});
