import * as THREE from 'three';
import { tileAt, type GameMap } from '../logic/world';
import { ripple, rise, sway } from './ambient';
import { findBuildings, tilesOf } from './layout';
import { lambert } from './people';
import type { AreaTheme } from './themes';

const WALL_H = 1.5;

/** Small deterministic random numbers (mulberry32), so a map looks the same every visit. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const jitter = (color: number, random: () => number, amount = 0.07): THREE.Color =>
  new THREE.Color(color).offsetHSL(0, 0, (random() - 0.5) * amount);

/** One instanced mesh from a list of placements (position, y rotation, scale, colour). */
function instanced(
  geometry: THREE.BufferGeometry, material: THREE.Material,
  items: { x: number; y: number; z: number; ry?: number; s?: number; sx?: number; sy?: number; sz?: number; color: THREE.Color }[],
  cast = true, receive = true,
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, items.length));
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  items.forEach((item, i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), item.ry ?? 0);
    const s = item.s ?? 1;
    m.compose(new THREE.Vector3(item.x, item.y, item.z), q, new THREE.Vector3(item.sx ?? s, item.sy ?? s, item.sz ?? s));
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, item.color);
  });
  mesh.count = items.length;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

function sign(theme: AreaTheme): THREE.Group {
  const group = new THREE.Group();
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.7, 0.1), lambert(theme.trim));
  post.position.y = 0.35;
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.44, 0.07), lambert(0xc99a62));
  board.position.set(0, 0.78, 0.02);
  const plank = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.02), lambert(0x6e4527));
  plank.position.set(0, 0.8, 0.07);
  const plank2 = plank.clone();
  plank2.position.y = 0.7;
  group.add(post, board, plank, plank2);
  group.traverse((o) => (o.castShadow = true));
  group.name = 'signpost';
  return group;
}

/** A town gate over its tiles (one row), standing open: a beam on stone posts, and two plank doors with iron bands folded back outside them. */
function gate(tiles: { x: number; y: number }[]): THREE.Group {
  const group = new THREE.Group();
  group.name = 'gate';
  const add = (w: number, h: number, d: number, color: number, x: number, y: number, z = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lambert(color));
    mesh.position.set(x, y, tiles[0].y + z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const left = tiles[0].x - 0.5;
  const right = tiles[tiles.length - 1].x + 0.5;
  for (const x of [left - 0.66, right + 0.66]) {
    add(0.92, 1.35, 0.14, 0x8a5a34, x, 0.675, 0.6).name = 'gate-door';
    for (const y of [0.35, 1.05]) add(0.94, 0.09, 0.18, 0x4a505c, x, y, 0.6);
  }
  for (const x of [left, right]) {
    add(0.4, 1.75, 0.46, 0x5c5f69, x, 0.875);
    add(0.5, 0.14, 0.56, 0x7b7f8a, x, 1.8);
  }
  add(right - left + 0.3, 0.2, 0.3, 0x5c5f69, (left + right) / 2, 1.55);
  return group;
}

const ROOFS = [0xd8473c, 0x3d6fcf, 0xe8873a, 0x7a58b8];
const DAYLIGHT: [number, number] = [0x9fd8f5, 0x2a6a9a]; // window glass and its glow
const PUFFS = 5; // of smoke to a chimney

/** The walls and windows of every house on the map, each kind in one draw call: a town has close to a hundred of them. */
function facades(map: GameMap, theme: AreaTheme): THREE.InstancedMesh[] {
  const windows = tilesOf(map, 'H');
  const walls = [...tilesOf(map, 'R'), ...windows];
  if (!walls.length) return [];
  const [glassColor, glow] = theme.windows ?? DAYLIGHT;
  const row = (name: string, geometry: THREE.BufferGeometry, material: THREE.Material, tiles: typeof walls, y: number, z: number, solid = false) => {
    const mesh = instanced(geometry, material, tiles.map((t) => ({ x: t.x, y, z: t.y + z, color: new THREE.Color(0xffffff) })), solid, solid);
    mesh.name = name;
    return mesh;
  };
  return [
    row('walls', new THREE.BoxGeometry(1, WALL_H, 1), lambert(theme.wall), walls, WALL_H / 2, 0, true),
    row('window-frame', new THREE.PlaneGeometry(0.62, 0.52), lambert(0xfbf8ee), windows, 0.82, 0.506),
    row('window', new THREE.PlaneGeometry(0.5, 0.4), new THREE.MeshLambertMaterial({ color: glassColor, emissive: glow }), windows, 0.82, 0.512),
    row('window-sill', new THREE.BoxGeometry(0.7, 0.06, 0.1), lambert(theme.trim), windows, 0.54, 0.54),
  ];
}

/** One house, apart from its walls and windows. Its door hinges go into `doors` and the top of its chimney into `chimneys`. */
function house(
  b: ReturnType<typeof findBuildings>[number], theme: AreaTheme, random: () => number, index: number,
  doors: Map<string, THREE.Object3D>, chimneys: THREE.Vector3[],
): THREE.Group {
  const group = new THREE.Group();
  for (const { x, y, tile } of b.tiles) {
    if (tile !== 'D') continue;
    // The door tile is open ground under a porch roof; the door itself is set into the wall behind it.
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(1, 0.4, 1), lambert(theme.wall));
    lintel.position.set(x, WALL_H - 0.2, y);
    lintel.castShadow = true;
    // The door swings on a hinge at its left edge; the world opens it while the hero stands on or walks onto the tile.
    const hinge = new THREE.Group();
    hinge.position.set(x - 0.36, 0, y - 0.46);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.0, 0.08), lambert(theme.trim));
    door.position.set(0.36, 0.5, 0);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), lambert(0xf2c740));
    knob.position.set(0.56, 0.5, 0.06);
    hinge.add(door, knob);
    doors.set(`${x},${y}`, hinge);
    group.add(lintel, hinge);
  }
  // Hip roof over the whole footprint, a little wider than the walls.
  const roofGeometry = new THREE.ConeGeometry(Math.SQRT1_2, 1.15, 4).rotateY(Math.PI / 4);
  const roofs = theme.roofs ?? ROOFS;
  const roof = new THREE.Mesh(roofGeometry, lambert(theme.outdoors ? roofs[index % roofs.length] : theme.roof));
  roof.name = 'roof';
  roof.scale.set(b.w + 0.7, 1, b.h + 0.7);
  roof.position.set(b.x + (b.w - 1) / 2, WALL_H + 0.575, b.y + (b.h - 1) / 2);
  roof.castShadow = true;
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.6, 0.24), lambert(0xa85a48));
  chimney.position.set(b.x + b.w - 1.2 - random() * 0.4, WALL_H + 0.8, b.y + (b.h - 1) / 2 - 0.2);
  chimney.castShadow = true;
  chimneys.push(chimney.position.clone().setY(chimney.position.y + 0.3));
  group.add(roof, chimney);
  return group;
}

function prop(theme: AreaTheme, x: number, z: number): THREE.Group {
  const group = new THREE.Group();
  group.name = theme.prop;
  group.position.set(x, 0, z);
  const add = (g: THREE.BufferGeometry, color: number, px: number, py: number, pz: number) => {
    const m = new THREE.Mesh(g, lambert(color));
    m.position.set(px, py, pz);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  };
  if (theme.prop === 'pillar') {
    add(new THREE.BoxGeometry(0.7, 0.18, 0.7), 0xd9deea, 0, 0.09, 0);
    add(new THREE.CylinderGeometry(0.24, 0.27, 1.3, 8), 0xeef1f8, 0, 0.83, 0);
    add(new THREE.BoxGeometry(0.7, 0.16, 0.7), 0xd9deea, 0, 1.56, 0);
  } else if (theme.prop === 'anvil') { // on a stump, its horn to the left, with a hot bar lying across it
    add(new THREE.CylinderGeometry(0.34, 0.38, 0.42, 8), 0x8a5a34, 0, 0.21, 0);
    add(new THREE.BoxGeometry(0.34, 0.2, 0.26), 0x4a505c, 0.04, 0.52, 0);
    add(new THREE.BoxGeometry(0.6, 0.2, 0.34), 0x5f6675, 0.08, 0.72, 0);
    add(new THREE.ConeGeometry(0.13, 0.3, 6).rotateZ(Math.PI / 2), 0x5f6675, -0.36, 0.74, 0);
    add(new THREE.BoxGeometry(0.1, 0.07, 0.5), 0xffa640, 0.12, 0.855, 0.04);
  } else if (theme.prop === 'cabinet') {
    add(new THREE.BoxGeometry(0.84, 1.0, 0.62), 0xfdf6f4, 0, 0.5, 0);
    add(new THREE.BoxGeometry(0.28, 0.08, 0.02), 0xe5483a, 0, 0.62, 0.32);
    add(new THREE.BoxGeometry(0.08, 0.28, 0.02), 0xe5483a, 0, 0.62, 0.32);
    add(new THREE.BoxGeometry(0.84, 0.06, 0.66), theme.wall, 0, 1.02, 0);
  } else {
    add(new THREE.BoxGeometry(0.9, 1.3, 0.5), theme.trim, 0, 0.65, 0);
    for (const [i, c] of [0xe5483a, 0x3d6fcf, 0xf2c740, 0x52b043].entries()) {
      for (const row of [0.35, 0.82]) add(new THREE.BoxGeometry(0.14, 0.26, 0.2), c, -0.3 + i * 0.2, row, 0.16);
    }
  }
  return group;
}

export interface MapView {
  group: THREE.Group;
  /** Door hinges by tile, "x,y". */
  doors: Map<string, THREE.Object3D>;
  /** Free everything the map uses on the GPU. */
  dispose(): void;
}

/** Builds the whole map in 3D. One tile is one world unit; tile (x, y) is at world (x, 0, y), so south is +z. */
export function buildMap(id: string, map: GameMap, theme: AreaTheme): MapView {
  const group = new THREE.Group();
  const random = seeded(id.split('').reduce((n, c) => n * 31 + c.charCodeAt(0), 7));
  const rows = map.rows;
  const lastRow = rows.length - 1;

  // Ground: one instanced box per tile, tinted by what is on it.
  const base: Parameters<typeof instanced>[2] = [];
  const baseColor: Record<string, number> = { ',': theme.path, D: theme.path, G: theme.path, ';': theme.tallGrass };
  rows.forEach((row, y) => {
    [...row].forEach((tile, x) => {
      if (tile === 'W' || tile === 'B') return;
      const checker = (x + y) % 2 ? theme.groundAlt : theme.ground;
      base.push({ x, y: -0.15, z: y, color: jitter(baseColor[tile] ?? checker, random), sy: 1 });
    });
  });
  const ground = instanced(new THREE.BoxGeometry(1, 0.3, 1), lambert(0xffffff), base, false, true);
  group.add(ground);

  // Deep skirt under the island, so water and edges have something below them.
  const beyond = theme.skirt ?? (theme.outdoors ? 0x2f7a3a : theme.skyBottom);
  const skirt = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), lambert(beyond));
  skirt.position.set((rows[0].length - 1) / 2, -0.32, lastRow / 2);
  skirt.receiveShadow = true;
  group.add(skirt);

  const result: MapView = { group, doors: new Map(), dispose: () => disposeGroup(group) };

  // Water: a rippling blue sheet sitting below the grass.
  const waterTiles = tilesOf(map, 'W');
  if (waterTiles.length) {
    const sheet = ripple(new THREE.MeshLambertMaterial({ color: theme.water, transparent: true, opacity: 0.88, emissive: theme.glow ?? 0x0b3a70 }));
    const water = instanced(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), sheet,
      waterTiles.map(({ x, y }) => ({ x, y: -0.12, z: y, color: new THREE.Color(0xffffff) })), false, true,
    );
    water.name = 'water';
    group.add(water);
  }

  // Trees: a trunk and two stacked blobs of leaves.
  const trees = tilesOf(map, 'T');
  if (trees.length) {
    const spots = trees.map(({ x, y }) => ({ x: x + (random() - 0.5) * 0.15, z: y + (random() - 0.5) * 0.15, s: 0.9 + random() * 0.3, ry: random() * 6 }));
    group.add(instanced(new THREE.CylinderGeometry(0.1, 0.15, 0.6, 6), lambert(0xffffff),
      spots.map((t) => ({ ...t, y: 0.3, s: t.s, color: new THREE.Color(0x8a5a34) }))));
    const [lower, upper] = theme.pines
      ? [new THREE.ConeGeometry(0.52, 0.95, 7), new THREE.ConeGeometry(0.38, 0.8, 7)]
      : [new THREE.IcosahedronGeometry(0.5, 0), new THREE.IcosahedronGeometry(0.36, 0)];
    group.add(instanced(lower, sway(lambert(0xffffff), 0.06, -0.6),
      spots.map((t) => ({ ...t, y: 0.95 * t.s, color: jitter(theme.leaves?.[0] ?? theme.tallGrass, random, 0.12).offsetHSL(0, 0.05, 0.02) }))));
    group.add(instanced(upper, sway(lambert(0xffffff), 0.1, -0.6),
      spots.map((t) => ({ ...t, y: 1.42 * t.s, color: jitter(theme.leaves?.[1] ?? theme.ground, random, 0.1) }))));
  }

  // Rocks: one squat boulder per tile, big enough that a row of them reads as a bank. In a quarry, a cut block instead,
  // lower toward the front so that it hides nothing from the camera.
  const boulders = tilesOf(map, 'K').map(({ x, y }) => {
    if (theme.quarry) {
      const h = 1.8 - 1.25 * (y / lastRow) + (random() - 0.5) * 0.24;
      return { x, y: h / 2 - 0.1, z: y, ry: (random() - 0.5) * 0.08, sx: 1.04, sy: h, sz: 1.04, color: jitter(0x8f8c94, random, 0.12) };
    }
    const s = 0.9 + random() * 0.3;
    return {
      x: x + (random() - 0.5) * 0.12, z: y + (random() - 0.5) * 0.12, y: 0.18, ry: random() * 6,
      sx: s, sy: s * (0.65 + random() * 0.45), sz: s, color: jitter(0x9a958c, random, 0.14),
    };
  });
  if (boulders.length) {
    const rocks = instanced(theme.quarry ? new THREE.BoxGeometry(1, 1, 1) : new THREE.DodecahedronGeometry(0.5, 0), lambert(0xffffff), boulders);
    rocks.name = 'rocks';
    group.add(rocks);
  }

  // Tall grass: little cones standing in tufts, where wild creatures hide.
  const [darkBlade, lightBlade] = theme.blades ?? [0x2f8f3c, 0x4fae45];
  const blades: Parameters<typeof instanced>[2] = [];
  for (const { x, y } of tilesOf(map, ';')) {
    for (let i = 0; i < 6; i++) {
      blades.push({
        x: x + (random() - 0.5) * 0.85, z: y + (random() - 0.5) * 0.85, y: 0.22, s: 0.8 + random() * 0.5,
        ry: random() * 3, color: jitter(random() > 0.5 ? darkBlade : lightBlade, random, 0.1),
      });
    }
  }
  if (blades.length) group.add(instanced(new THREE.ConeGeometry(0.1, 0.55, 4), sway(lambert(0xffffff), 0.26, -0.275), blades, true, true));

  // Flowers on open grass outdoors.
  if (theme.outdoors) {
    const colors = theme.flowers ?? [0xf4a0c0, 0xfbf8ee, 0xf2c740, 0x9fc8f8];
    const flowers = tilesOf(map, '.').filter(() => random() < 0.3).map(({ x, y }) => ({
      x: x + (random() - 0.5) * 0.8, z: y + (random() - 0.5) * 0.8, y: 0.06, s: 1, color: new THREE.Color(colors[Math.floor(random() * colors.length)]),
    }));
    if (flowers.length) group.add(instanced(new THREE.IcosahedronGeometry(0.06, 0), lambert(0xffffff), flowers, false, false));
  }

  // Houses.
  const chimneys: THREE.Vector3[] = [];
  for (const part of facades(map, theme)) group.add(part);
  findBuildings(map).forEach((b, i) => group.add(house(b, theme, random, i, result.doors, chimneys)));
  if (theme.smoke && chimneys.length) {
    const puffs = chimneys.flatMap(({ x, y, z }) => Array.from({ length: PUFFS }, () => ({ x, y, z, color: jitter(0xb9b4b8, random, 0.12) })));
    const smoke = instanced(new THREE.IcosahedronGeometry(0.2, 0), rise(lambert(0xffffff), PUFFS), puffs, false, false);
    smoke.name = 'smoke';
    group.add(smoke);
  }

  const gateway = tilesOf(map, 'G');
  if (gateway.length) group.add(gate(gateway));

  // Signs stand on the tile the data puts them on. A sign on a door tile is a shut door: the words, but no post.
  for (const s of map.signs) {
    if (tileAt(map, s.x, s.y) === 'D') continue;
    const mesh = sign(theme);
    mesh.position.set(s.x, 0, s.y);
    group.add(mesh);
  }

  // Indoors: walls (the front wall is low so the camera can see in), props and mats.
  const walls = tilesOf(map, 'B');
  if (walls.length) {
    const tall = walls.filter(({ y }) => y !== lastRow);
    const low = walls.filter(({ y }) => y === lastRow);
    const place = (list: typeof walls, h: number) => list.map(({ x, y }) => ({ x, y: h / 2, z: y, sy: h, color: jitter(theme.wall, random, 0.05) }));
    group.add(instanced(new THREE.BoxGeometry(1, 1, 1), lambert(0xffffff), place(tall, 1.8)));
    group.add(instanced(new THREE.BoxGeometry(1, 1, 1), lambert(0xffffff), place(low, 0.4)));
    group.add(instanced(new THREE.BoxGeometry(1.04, 0.08, 1.04), lambert(0xffffff),
      [...tall.map(({ x, y }) => ({ x, y: 1.84, z: y })), ...low.map(({ x, y }) => ({ x, y: 0.44, z: y }))]
        .map((p) => ({ ...p, color: new THREE.Color(theme.trim) }))));
  }
  for (const { x, y } of tilesOf(map, 'P')) group.add(prop(theme, x, y));
  const mats = tilesOf(map, 'M').map(({ x, y }) => ({ x, y: 0.02, z: y, sy: 0.07, color: new THREE.Color(theme.mat) }));
  if (mats.length) group.add(instanced(new THREE.BoxGeometry(0.92, 1, 0.92), lambert(0xffffff), mats, false, true));

  return result;
}

/** Adds a part to a small model, at a height above its middle. */
function addPart(group: THREE.Group, geometry: THREE.BufferGeometry, color: number, y: number): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, lambert(color));
  mesh.position.y = y;
  mesh.castShadow = true;
  group.add(mesh);
  return mesh;
}

/** A lost cork float: a fat cork with a rope round its middle and a red tip, big enough to spot from the path. */
export function buildFloat(): THREE.Group {
  const group = new THREE.Group();
  addPart(group, new THREE.CylinderGeometry(0.2, 0.23, 0.3, 8), 0xc98f52, 0.22);
  addPart(group, new THREE.TorusGeometry(0.23, 0.035, 5, 10), 0xf4eed6, 0.22).rotation.x = Math.PI / 2;
  addPart(group, new THREE.ConeGeometry(0.12, 0.2, 8), 0xe5483a, 0.47);
  return group;
}

/** A flock bell: a flared brass bell with a thick lip, on a loop of red strap. */
export function buildBell(): THREE.Group {
  const group = new THREE.Group();
  addPart(group, new THREE.CylinderGeometry(0.11, 0.23, 0.32, 8), 0xf2b632, 0.22);
  addPart(group, new THREE.TorusGeometry(0.23, 0.045, 5, 10), 0xc98a1e, 0.07).rotation.x = Math.PI / 2;
  addPart(group, new THREE.TorusGeometry(0.11, 0.035, 5, 8), 0xd8473c, 0.46);
  return group;
}

/** What lies on each map while a side quest is looking for it. */
export const LOST_THINGS: Record<string, () => THREE.Group> = { marram: buildFloat, climb: buildBell };

/** Frees the geometry, materials and textures of everything under `root`. */
export function disposeGroup(root: THREE.Object3D): void {
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    mesh.geometry?.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const material of materials) {
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
      material.dispose();
    }
    (object as THREE.InstancedMesh).dispose?.();
  });
}
