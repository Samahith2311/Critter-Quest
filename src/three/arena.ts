import * as THREE from 'three';
import { lambert } from './people';
import { themeFor } from './themes';

export type ArenaKind = 'meadow' | 'coast' | 'moor' | 'hall' | 'foundry';

/** Maps with an arena of their own. The others fight on the meadow, or in the hall when indoors. */
const ARENAS: Record<string, ArenaKind> = {
  marram: 'coast', driftquay: 'coast', climb: 'moor', kilnscar: 'moor', kilnscarHall: 'foundry',
};

/** The arena a fight on this map is staged in. */
export const arenaFor = (map: string): ArenaKind => ARENAS[map] ?? (themeFor(map).outdoors ? 'meadow' : 'hall');

/** Where the two creatures stand. The camera shots in battle3d.ts are built around these. */
export const MINE_SPOT = new THREE.Vector3(-2.6, 0.3, 2.3);
export const FOE_SPOT = new THREE.Vector3(2.8, 0.3, -2.5);

export interface Arena {
  group: THREE.Group;
  background: THREE.Texture;
  fog: THREE.Fog;
  update(time: number): void;
  dispose(): void;
}

function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function gradient(top: number, bottom: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2;
  canvas.height = 256;
  const g = canvas.getContext('2d')!;
  const fill = g.createLinearGradient(0, 0, 0, 256);
  fill.addColorStop(0, `#${top.toString(16).padStart(6, '0')}`);
  fill.addColorStop(1, `#${bottom.toString(16).padStart(6, '0')}`);
  g.fillStyle = fill;
  g.fillRect(0, 0, 2, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function platform(at: THREE.Vector3, top: number, rim: number, ring?: number): THREE.Group {
  const group = new THREE.Group();
  group.position.set(at.x, 0, at.z);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.0, 0.3, 28), lambert(rim));
  base.position.y = 0.15;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.06, 28), lambert(top));
  cap.position.y = 0.3;
  group.add(base, cap);
  if (ring !== undefined) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.05, 6, 32), lambert(ring));
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.34;
    group.add(band);
  }
  group.traverse((o) => (o.receiveShadow = o.castShadow = true));
  return group;
}

/** Where one copy goes: x, y, z, width, height, turn. */
type Placing = [number, number, number, number, number, number];
const dummy = new THREE.Object3D();
const place = (mesh: THREE.InstancedMesh, i: number, [x, y, z, sx, sy, turn]: Placing): void => {
  dummy.position.set(x, y, z);
  dummy.scale.set(sx, sy, sx);
  dummy.rotation.set(0, turn, 0);
  dummy.updateMatrix();
  mesh.setMatrixAt(i, dummy.matrix);
};

/** Many copies of one shape in a single draw call, each placed by `at`. */
function scatter(group: THREE.Group, geometry: THREE.BufferGeometry, paint: number | THREE.Material, count: number, at: (i: number) => Placing): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, typeof paint === 'number' ? lambert(paint) : paint, count);
  for (let i = 0; i < count; i++) place(mesh, i, at(i));
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

/** A spot on the ground around the fight, short of `back`, and never on a platform or on the camera's side. */
function around(r: () => number, near: number, far: number, back: number): [number, number] {
  for (;;) {
    const angle = r() * Math.PI * 2;
    const radius = near + r() * (far - near);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius - 2;
    const onPlatform = [MINE_SPOT, FOE_SPOT].some((p) => Math.hypot(x - p.x, z - p.z) < 2.8);
    if (z > back && !(z > 5 && Math.abs(x) < 9) && !onPlatform) return [x, z];
  }
}

/** A grassy meadow with trees, hills, flowers and drifting clouds. */
function meadow(platforms: boolean): Arena {
  const group = new THREE.Group();
  const r = random(11);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 48).rotateX(-Math.PI / 2), lambert(0x6cc653));
  ground.receiveShadow = true;
  group.add(ground);
  for (const [radius, color] of [[6, 0x73cf5a], [10, 0x66bf50], [15, 0x5db548]] as const) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius, radius + 2.5, 40).rotateX(-Math.PI / 2), lambert(color));
    ring.position.y = 0.01;
    ring.receiveShadow = true;
    group.add(ring);
  }
  for (let i = 0; i < 7; i++) {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), lambert(i % 2 ? 0x5eb04c : 0x7cc668));
    const angle = -Math.PI * (0.1 + (i / 6) * 0.8) - 0.2;
    hill.position.set(Math.cos(angle) * 34, 0, Math.sin(angle) * 34 - 4);
    hill.scale.set(11 + r() * 6, 3.5 + r() * 3, 9);
    group.add(hill);
  }
  const trunk = new THREE.CylinderGeometry(0.15, 0.22, 1.2, 6);
  const crown = new THREE.IcosahedronGeometry(1, 0);
  for (let i = 0; i < 38; i++) {
    const angle = r() * Math.PI * 2;
    const radius = 13 + r() * 14;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius - 2;
    if (z > 6 && Math.abs(x) < 9) continue; // keep the camera's side clear
    const s = 0.9 + r() * 0.9;
    const t = new THREE.Mesh(trunk, lambert(0x8a5a34));
    t.position.set(x, 0.6 * s, z);
    t.scale.setScalar(s);
    const c = new THREE.Mesh(crown, lambert([0x2f8f3c, 0x3fa04a, 0x57b54c][i % 3]));
    c.position.set(x, 2.1 * s, z);
    c.scale.set(1.4 * s, 1.3 * s, 1.4 * s);
    c.rotation.y = r() * 6;
    t.castShadow = c.castShadow = true;
    group.add(t, c);
  }
  const bloom = new THREE.IcosahedronGeometry(0.09, 0);
  const colors = [0xf4a0c0, 0xfbf8ee, 0xf2c740, 0x9fc8f8];
  for (let i = 0; i < 90; i++) {
    const angle = r() * Math.PI * 2;
    const radius = 2 + r() * 11;
    const f = new THREE.Mesh(bloom, lambert(colors[i % colors.length]));
    f.position.set(Math.cos(angle) * radius, 0.1, Math.sin(angle) * radius);
    group.add(f);
  }
  const drift = clouds(group, r, 6);
  if (platforms) group.add(platform(MINE_SPOT, 0x8cd36f, 0xb08a5a), platform(FOE_SPOT, 0x8cd36f, 0xb08a5a));
  return finish(group, gradient(0x5fb6ee, 0xe4f5ff), new THREE.Fog(0xcfeeff, 28, 70), drift);
}

/** Puffy clouds across the sky. Returns what drifts them each frame. */
function clouds(group: THREE.Group, r: () => number, count: number): (time: number) => void {
  const list: THREE.Group[] = [];
  for (let i = 0; i < count; i++) {
    const cloud = new THREE.Group();
    for (let j = 0; j < 4; j++) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      puff.position.set(j * 1.3 - 2, r() * 0.5, r() * 0.8);
      puff.scale.set(1.5 + r(), 1 + r() * 0.4, 1.2);
      cloud.add(puff);
    }
    cloud.position.set(-30 + i * (66 / count), 13 + r() * 6, -22 - r() * 12);
    list.push(cloud);
    group.add(cloud);
  }
  const homes = list.map((c) => c.position.x);
  return (time) => list.forEach((cloud, i) => (cloud.position.x = homes[i] + Math.sin(time * 0.06 + i * 1.7) * 4));
}

/**
 * A beach with the sea behind the foe, a lighthouse on a headland, rocks and dune grass. The repeated bits are
 * instanced, so it costs fewer draw calls than the meadow.
 */
function coast(): Arena {
  const group = new THREE.Group();
  const r = random(23);
  const flat = (width: number, depth: number, color: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2), lambert(color));
    mesh.position.set(0, y, z);
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  // The shore is close: from the wide shot the camera sees the ground no further than about z = -11.
  flat(160, 80, 0xdfcf98, 0, 33); // dry sand, from the shore toward the camera
  flat(160, 1.8, 0xc2a870, 0.01, -6.7); // wet sand
  flat(160, 60, 0x2f9fc8, 0.02, -37.6).name = 'sea';
  const foam = flat(160, 0.45, 0xf3f8f4, 0.04, -7.8);
  const swells = [-10, -14, -21].map((z, i) => flat(40, 0.25, 0x7cc8e0, 0.05 + i * 0.001, z));

  const onSand = (near: number, far: number) => around(r, near, far, -5.5);
  scatter(group, new THREE.DodecahedronGeometry(1, 0), 0x8d8f96, 26, () => {
    const [x, z] = onSand(9, 20);
    const s = 0.35 + r() * r() * 1.3;
    return [x, s * 0.3, z, s, s * 0.75, r() * 6];
  }).castShadow = true;
  scatter(group, new THREE.DodecahedronGeometry(1, 0), 0x6f7580, 9, (i) => {
    const s = 0.6 + r() * 1.2;
    return [-24 + i * 6 + r() * 3, s * 0.2, -9.5 - r() * 9, s, s * 0.7, r() * 6];
  }); // rocks out in the surf
  const blade = new THREE.ConeGeometry(0.07, 0.6, 4);
  for (const color of [0x8fa85a, 0xb9bd6c]) {
    let tuft: [number, number] = [0, 0];
    scatter(group, blade, color, 140, (i) => {
      if (i % 7 === 0) tuft = onSand(5.5, 17);
      const s = 0.7 + r() * 0.7;
      return [tuft[0] + (r() - 0.5) * 0.7, 0.28 * s, tuft[1] + (r() - 0.5) * 0.7, 1, s, 0];
    });
  }
  scatter(group, new THREE.IcosahedronGeometry(0.11, 0), 0xf6e8e0, 60, () => {
    const [x, z] = onSand(2.5, 13);
    return [x, 0.05, z, 0.6 + r() * 0.8, 0.5, r() * 6];
  }); // shells

  // A headland with a lighthouse, off to the right behind the foe.
  for (const [x, z, sx, sy] of [[24, -26, 12, 2.4], [33, -20, 11, 3], [-34, -34, 14, 3]]) {
    const land = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), lambert(0xa3b06a));
    land.position.set(x, 0, z);
    land.scale.set(sx, sy, 8);
    group.add(land);
  }
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.1, 6, 12), lambert(0xf3f0e6));
  tower.scale.set(0.8, 0.8, 0.8);
  tower.position.set(21, 4, -25);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.77, 0.9, 12), lambert(0xd8473c));
  band.position.set(21, 4.2, -25);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.65, 10), new THREE.MeshBasicMaterial({ color: 0xffe27a }));
  lamp.position.set(21, 6.7, -25);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.72, 12), lambert(0x3d6fcf));
  cap.position.set(21, 7.38, -25);
  group.add(tower, band, lamp, cap);

  const drift = clouds(group, r, 4);
  group.add(platform(MINE_SPOT, 0xe9dcae, 0x9a7a55), platform(FOE_SPOT, 0xe9dcae, 0x9a7a55));
  return finish(group, gradient(0x6fc4e8, 0xeef8f4), new THREE.Fog(0xd8eef4, 30, 75), (time) => {
    drift(time);
    foam.position.z = -7.8 + Math.sin(time * 0.9) * 0.3;
    swells.forEach((swell, i) => (swell.position.x = Math.sin(time * 0.3 + i * 2.1) * 9));
  });
}

/**
 * A high moor: heather and scree on olive turf, a stony stream behind the foe, a cairn, and dark pines before the
 * fells. Nearly everything is instanced, so it costs about as little as the coast.
 */
function moor(): Arena {
  const group = new THREE.Group();
  const r = random(37);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 48).rotateX(-Math.PI / 2), lambert(0x8f9c58));
  ground.receiveShadow = true;
  group.add(ground);

  const bend = (x: number) => -7.6 + Math.sin(x * 0.32) * 0.8;
  /** A strip across the moor that follows the stream's bends. */
  const strip = (width: number, color: number, y: number) => {
    const geometry = new THREE.PlaneGeometry(100, width, 60, 1).rotateX(-Math.PI / 2);
    const spots = geometry.getAttribute('position');
    for (let i = 0; i < spots.count; i++) spots.setZ(i, spots.getZ(i) + bend(spots.getX(i)));
    const mesh = new THREE.Mesh(geometry, lambert(color));
    mesh.position.y = y;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  strip(3.1, 0xa39a8e, 0.02); // gravel banks
  strip(2, 0x4a9cc4, 0.035).name = 'stream';
  const flow = (i: number, time: number): Placing => {
    const x = ((i * 7.3 + time * (1 + (i % 3) * 0.25)) % 44) - 22;
    return [x, 0.05, bend(x) + ((i * 0.37) % 1 - 0.5) * 1.3, 0.8 + (i % 4) * 0.25, 1, -Math.cos(x * 0.32) * 0.25];
  };
  const glints = scatter(group, new THREE.PlaneGeometry(1, 0.07).rotateX(-Math.PI / 2), 0xbfe6f2, 30, (i) => flow(i, 0));
  glints.frustumCulled = false; // they never stop moving, and a few always show

  const onTurf = (near: number, far: number) => around(r, near, far, -5.4);
  // Patches of heather ground and of bare scree, each with its growth or stones on it.
  const beds = Array.from({ length: 15 }, () => onTurf(5.5, 17));
  const slides = Array.from({ length: 8 }, () => onTurf(4.5, 14));
  const patch = new THREE.CircleGeometry(1, 9).rotateX(-Math.PI / 2);
  scatter(group, patch, 0x7d7a55, beds.length, (i) => [beds[i][0], 0.012, beds[i][1], 1.5 + r() * 0.5, 1, r() * 6]);
  scatter(group, patch.clone(), 0xa8a294, slides.length, (i) => [slides[i][0], 0.016, slides[i][1], 0.9 + r() * 0.5, 1, r() * 6]);
  const sprig = new THREE.ConeGeometry(0.11, 0.5, 4);
  const near = ([x, z]: [number, number], reach: number): [number, number] => {
    const angle = r() * Math.PI * 2;
    const out = Math.sqrt(r()) * reach;
    const spot: [number, number] = [x + Math.cos(angle) * out, z + Math.sin(angle) * out];
    return [MINE_SPOT, FOE_SPOT].some((p) => Math.hypot(spot[0] - p.x, spot[1] - p.z) < 2.3) ? [x, z] : spot;
  };
  let clump = beds[0];
  for (const color of [0xa765bb, 0xd79be0]) {
    scatter(group, sprig.clone(), color, 300, (i) => {
      if (i % 25 === 0) clump = onTurf(3, 11);
      const loose = i % 5 === 0; // small clumps between the beds
      const [x, z] = loose ? near(clump, 0.5) : near(beds[i % beds.length], 1.5);
      const s = loose ? 0.6 + r() * 0.4 : 0.7 + r() * 0.8;
      return [x, 0.22 * s, z, 1, s, r() * 6];
    }).name = 'heather';
  }
  for (const [color, count] of [[0x9a9ca4, 90], [0x7b7f8a, 60]] as const) {
    scatter(group, new THREE.DodecahedronGeometry(0.17, 0), color, count, (i) => {
      const [x, z] = i % 3 ? near(slides[i % slides.length], 1.2) : onTurf(2.5, 13); // every third one has rolled away
      const s = 0.5 + r() * 1.1;
      return [x, 0.05 * s, z, s, s * 0.55, r() * 6];
    }).name = 'scree';
  }
  scatter(group, new THREE.DodecahedronGeometry(0.3, 0), 0x8d8f96, 44, (i) => {
    const x = -24 + i * 1.1 + r();
    const s = 0.4 + r() * 0.9;
    return [x, 0.05, bend(x) + (i % 2 ? 1.25 : -1.25) + (r() - 0.5) * 0.4, s, s * 0.7, r() * 6];
  }); // stones along both banks
  scatter(group, new THREE.DodecahedronGeometry(1, 0), 0x84868f, 16, () => {
    const [x, z] = onTurf(9.5, 20);
    const s = 0.4 + r() * r() * 1.4;
    return [x, s * 0.3, z, s, s * 0.8, r() * 6];
  }).castShadow = true;
  // A cairn on the near bank, to the left of the foe.
  const pile = [[0, 0.62], [0.05, 0.5], [-0.04, 0.4], [0.03, 0.29], [0, 0.18]];
  let top = 0;
  scatter(group, new THREE.DodecahedronGeometry(1, 0), 0x9a9ca4, pile.length, (i) => {
    const [aside, s] = pile[i];
    const y = top + s * 0.5;
    top += s * 0.92;
    return [-1.3 + aside, y, -5, s, s * 0.6, i * 1.3];
  }).castShadow = true;

  // Pines and rounded fells all round, some of the fells purple with heather. Those in front stand behind the camera.
  const pines = Array.from({ length: 58 }, (_, i): [number, number, number] => {
    const angle = -Math.PI * (i / 29);
    const out = (i < 30 ? 15 : 19) + r() * (i < 30 ? 8 : 4); // short of the fells
    return [Math.cos(angle) * out, Math.sin(angle) * out - 1, 0.9 + r() * 0.8];
  });
  scatter(group, new THREE.CylinderGeometry(0.13, 0.2, 1, 5), 0x6e4527, pines.length, (i) => [pines[i][0], 0.5, pines[i][1], 1, 1, 0]);
  scatter(group, new THREE.ConeGeometry(1.1, 2.4, 6), 0x24563e, pines.length, (i) => [pines[i][0], 1 + 0.9 * pines[i][2], pines[i][1], pines[i][2], pines[i][2], r() * 6]);
  scatter(group, new THREE.ConeGeometry(0.75, 1.7, 6), 0x33704c, pines.length, (i) => [pines[i][0], 1 + 2.1 * pines[i][2], pines[i][1], pines[i][2], pines[i][2], r() * 6]);
  for (const [color, first] of [[0x7f8f58, 0], [0x86708c, 1]] as const) {
    scatter(group, new THREE.SphereGeometry(1, 16, 10), color, 9, (i) => {
      const angle = -Math.PI * ((i * 2 + first) / 9);
      return [Math.cos(angle) * 40, -0.5, Math.sin(angle) * 40, 12 + r() * 5, 5 + r() * 5, 0];
    });
  }

  const drift = clouds(group, r, 3);
  group.add(platform(MINE_SPOT, 0xb1ba74, 0x7a6858), platform(FOE_SPOT, 0xb1ba74, 0x7a6858));
  return finish(group, gradient(0x8aaee0, 0xf1ebf4), new THREE.Fog(0xe2dcea, 28, 72), (time) => {
    drift(time);
    for (let i = 0; i < glints.count; i++) place(glints, i, flow(i, time));
    glints.instanceMatrix.needsUpdate = true;
  });
}

/**
 * The foundry: soot-dark flagstones ringed by a channel of molten metal, anvils, and furnaces glowing in a brick wall.
 * Instanced like the moor, so it costs well under half of what the older hall does.
 */
function foundry(): Arena {
  const group = new THREE.Group();
  const hot = (color: number) => new THREE.MeshBasicMaterial({ color });
  const slabs: [number, number][] = [];
  // The floor runs on under the wall, so no gap shows at its foot.
  for (let x = -10; x <= 10; x++) for (let z = -10; z <= 10; z++) if (Math.hypot(x * 2, z * 2) <= 20.5) slabs.push([x, z]);
  const slab = new THREE.BoxGeometry(2, 0.2, 2);
  for (const [odd, color] of [[0, 0x8c7f7c], [1, 0x7a6e6d]]) {
    const mine = slabs.filter(([x, z]) => Math.abs(x + z) % 2 === odd);
    scatter(group, slab.clone(), color, mine.length, (i) => [mine[i][0] * 2, -0.1, mine[i][1] * 2, 1, 1, 0]).name = 'ground';
  }

  // The channel runs right round the fight, between two kerbs of dark brick.
  const lane = 7.9;
  const ring = (inner: number, outer: number, y: number, material: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 56).rotateX(-Math.PI / 2), material);
    mesh.position.y = y;
    group.add(mesh);
    return mesh;
  };
  ring(lane - 1.05, lane + 1.05, 0.02, lambert(0x4a3634)).receiveShadow = true;
  const metal = hot(0xf07818);
  ring(lane - 0.7, lane + 0.7, 0.04, metal).name = 'molten';
  const float = (i: number, time: number): Placing => {
    const angle = (i / 32) * Math.PI * 2 + time * 0.05 + Math.sin(i * 5.1) * 0.08;
    const out = lane + Math.sin(i * 2.7) * 0.42;
    return [Math.cos(angle) * out, 0.055, Math.sin(angle) * out, 0.16 + (i % 5) * 0.06, 1, i];
  };
  const bright = scatter(group, new THREE.CircleGeometry(1, 6).rotateX(-Math.PI / 2), hot(0xffd060), 32, (i) => float(i, 0));
  const spark = (i: number, time: number): Placing => {
    const age = (time * (0.22 + (i % 4) * 0.05) + i * 0.137) % 1;
    const angle = i * 2.4;
    const size = Math.sin(age * Math.PI);
    return [Math.cos(angle) * lane + Math.sin(time + i) * 0.2, 0.1 + age * 2.6, Math.sin(angle) * lane, size, size, 0];
  };
  const sparks = scatter(group, new THREE.OctahedronGeometry(0.045, 0), hot(0xffc870), 36, (i) => spark(i, 0));
  bright.frustumCulled = sparks.frustumCulled = false; // both go all the way round

  const wall = new THREE.Mesh(new THREE.CylinderGeometry(19, 19, 11, 40, 1, true), new THREE.MeshLambertMaterial({ color: 0x7a4a44, side: THREE.BackSide }));
  wall.position.y = 5.5;
  group.add(wall);
  const facing = (i: number, count: number, out: number, offset = 0): [number, number, number] => {
    const angle = ((i + offset) / count) * Math.PI * 2;
    return [Math.cos(angle) * out, Math.sin(angle) * out, -angle - Math.PI / 2]; // turned to look at the middle
  };
  scatter(group, new THREE.CylinderGeometry(0.6, 0.8, 11, 8), 0x3d363c, 10, (i) => {
    const [x, z, turn] = facing(i, 10, 17.4);
    return [x, 5.5, z, 1, 1, turn];
  }).castShadow = true;
  scatter(group, new THREE.CylinderGeometry(1.1, 2, 4.4, 4, 1).rotateY(Math.PI / 4), 0x574a4e, 10, (i) => {
    const [x, z, turn] = facing(i, 10, 17.4, 0.5);
    return [x, 2.2, z, 1, 1, turn];
  });
  const fire = hot(0xff8a2a);
  scatter(group, new THREE.CircleGeometry(0.85, 12, 0, Math.PI), fire, 10, (i) => {
    const [x, z, turn] = facing(i, 10, 15.85, 0.5);
    return [x, 0.35, z, 1, 1.5, turn];
  }).name = 'furnace';

  // Two anvils inside the ring, clear of both platforms and of the Keeper's place.
  const stands: [number, number, number][] = [[-1.3, -4.8, 0.35], [5, 3.6, -0.4]];
  scatter(group, new THREE.CylinderGeometry(0.42, 0.48, 0.5, 8), 0x6e4a32, 2, (i) => [stands[i][0], 0.25, stands[i][1], 1, 1, 0]).castShadow = true;
  scatter(group, new THREE.BoxGeometry(0.42, 0.24, 0.34), 0x3c3f4a, 2, (i) => [stands[i][0], 0.62, stands[i][1], 1, 1, stands[i][2]]);
  const block = scatter(group, new THREE.BoxGeometry(1.15, 0.26, 0.46), 0x5a5f6e, 2, (i) => [stands[i][0], 0.86, stands[i][1], 1, 1, stands[i][2]]);
  block.name = 'anvil';
  block.castShadow = true;

  group.add(platform(MINE_SPOT, 0xb3a49c, 0x54464a, 0xe08030), platform(FOE_SPOT, 0xb3a49c, 0x54464a, 0xe08030));
  return finish(group, gradient(0x3a1c20, 0x7a4030), new THREE.Fog(0x4e2c2a, 22, 50), (time) => {
    for (let i = 0; i < bright.count; i++) place(bright, i, float(i, time));
    for (let i = 0; i < sparks.count; i++) place(sparks, i, spark(i, time));
    bright.instanceMatrix.needsUpdate = sparks.instanceMatrix.needsUpdate = true;
    metal.color.setHex(0xf07818).multiplyScalar(1 + Math.sin(time * 1.3) * 0.08);
    fire.color.setHex(0xff8a2a).multiplyScalar(0.95 + Math.sin(time * 7) * 0.04 + Math.sin(time * 3.1) * 0.06);
  });
}

/** A round hall: a tiled floor, pillars with banners and a dark ring wall. */
function hall(): Arena {
  const group = new THREE.Group();
  const floor = new THREE.Group();
  const tile = new THREE.BoxGeometry(2, 0.2, 2);
  for (let x = -8; x <= 8; x++) {
    for (let z = -8; z <= 8; z++) {
      if (Math.hypot(x * 2, z * 2) > 17) continue;
      const mesh = new THREE.Mesh(tile, lambert((x + z) % 2 ? 0x9ba5c4 : 0x8791b2));
      mesh.position.set(x * 2, -0.1, z * 2);
      mesh.receiveShadow = true;
      floor.add(mesh);
    }
  }
  group.add(floor);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(19, 19, 11, 40, 1, true), new THREE.MeshLambertMaterial({ color: 0x3d4a7a, side: THREE.BackSide }));
  wall.position.y = 5.5;
  group.add(wall);
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const x = Math.cos(angle) * 17;
    const z = Math.sin(angle) * 17;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 10, 10), lambert(0xe9ecf6));
    pillar.position.set(x, 5, z);
    pillar.castShadow = true;
    const torch = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 1), new THREE.MeshBasicMaterial({ color: 0xffb347 }));
    torch.position.set(x * 0.93, 3.4, z * 0.93);
    group.add(pillar, torch);
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 5), new THREE.MeshLambertMaterial({ color: i % 2 ? 0xd8473c : 0x3d6fcf, side: THREE.DoubleSide }));
    const a2 = angle + Math.PI / 12;
    banner.position.set(Math.cos(a2) * 18.5, 6, Math.sin(a2) * 18.5);
    banner.lookAt(0, 6, 0);
    const trim = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.3), new THREE.MeshBasicMaterial({ color: 0xf2c740, side: THREE.DoubleSide }));
    trim.position.copy(banner.position).setY(8.4);
    trim.lookAt(0, 8.4, 0);
    group.add(banner, trim);
  }
  group.add(platform(MINE_SPOT, 0xc4cbe0, 0x8d97b8, 0xf2c740), platform(FOE_SPOT, 0xc4cbe0, 0x8d97b8, 0xf2c740));
  return finish(group, gradient(0x2b3560, 0x4a5a8c), new THREE.Fog(0x3d4a7a, 22, 48), () => undefined);
}

function finish(group: THREE.Group, background: THREE.Texture, fog: THREE.Fog, update: (time: number) => void): Arena {
  return {
    group, background, fog, update,
    dispose() {
      group.traverse((object) => {
        const mesh = object as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
        mats.forEach((m) => m.dispose());
        if (object instanceof THREE.InstancedMesh) object.dispose(); // its per-copy buffers
      });
      background.dispose();
    },
  };
}

const BUILD: Record<ArenaKind, (platforms: boolean) => Arena> = { meadow, coast, moor, hall, foundry };

/** `platforms: false` gives the same meadow with nothing on it, for the title, starter and ending screens. */
export const buildArena = (kind: ArenaKind, platforms = true): Arena => BUILD[kind](platforms);
