import * as THREE from 'three';
import { lambert } from './people';
import { themeFor } from './themes';

export type ArenaKind = 'meadow' | 'coast' | 'hall';

const COAST_MAPS = ['marram', 'driftquay'];

/** The arena a fight on this map is staged in. */
export const arenaFor = (map: string): ArenaKind =>
  (!themeFor(map).outdoors ? 'hall' : COAST_MAPS.includes(map) ? 'coast' : 'meadow');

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

  /** Many copies of one shape, each placed by `at`, which returns position, size and turn. */
  const scatter = (geometry: THREE.BufferGeometry, color: number, count: number, at: (i: number) => [number, number, number, number, number, number]) => {
    const mesh = new THREE.InstancedMesh(geometry, lambert(color), count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const [x, y, z, sx, sy, turn] = at(i);
      dummy.position.set(x, y, z);
      dummy.scale.set(sx, sy, sx);
      dummy.rotation.set(0, turn, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  /** A spot on the sand around the fight, never on the camera's side. */
  const around = (near: number, far: number): [number, number] => {
    for (;;) {
      const angle = r() * Math.PI * 2;
      const radius = near + r() * (far - near);
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius - 2;
      const onPlatform = [MINE_SPOT, FOE_SPOT].some((p) => Math.hypot(x - p.x, z - p.z) < 2.8);
      if (z > -5.5 && !(z > 5 && Math.abs(x) < 9) && !onPlatform) return [x, z];
    }
  };
  scatter(new THREE.DodecahedronGeometry(1, 0), 0x8d8f96, 26, () => {
    const [x, z] = around(9, 20);
    const s = 0.35 + r() * r() * 1.3;
    return [x, s * 0.3, z, s, s * 0.75, r() * 6];
  }).castShadow = true;
  scatter(new THREE.DodecahedronGeometry(1, 0), 0x6f7580, 9, (i) => {
    const s = 0.6 + r() * 1.2;
    return [-24 + i * 6 + r() * 3, s * 0.2, -9.5 - r() * 9, s, s * 0.7, r() * 6];
  }); // rocks out in the surf
  const blade = new THREE.ConeGeometry(0.07, 0.6, 4);
  for (const color of [0x8fa85a, 0xb9bd6c]) {
    let tuft: [number, number] = [0, 0];
    scatter(blade, color, 140, (i) => {
      if (i % 7 === 0) tuft = around(5.5, 17);
      const s = 0.7 + r() * 0.7;
      return [tuft[0] + (r() - 0.5) * 0.7, 0.28 * s, tuft[1] + (r() - 0.5) * 0.7, 1, s, 0];
    });
  }
  scatter(new THREE.IcosahedronGeometry(0.11, 0), 0xf6e8e0, 60, () => {
    const [x, z] = around(2.5, 13);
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

/** `platforms: false` gives the same meadow with nothing on it, for the title, starter and ending screens. */
export const buildArena = (kind: ArenaKind, platforms = true): Arena =>
  (kind === 'hall' ? hall() : kind === 'coast' ? coast() : meadow(platforms));
