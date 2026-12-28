import * as THREE from 'three';
import { TYPE_COLOR } from '../../palette';
import { INK, Kit, aim, glow, type V3 } from './parts';

const GREEN = TYPE_COLOR.moss.base;
const MOSS_DARK = 0x3a8a3a;
const LEAF = 0x8fdc66;
const BELLY = 0xd2efa4;
const BROWN = 0x9a6a3e;
const PALE = 0xf0dcb0;
const HOOF = 0x5a3a24;
const ANTLER = 0xd9b985;
const PINK = 0xff8fb0;
const SUN = 0xffe066;

/** Mossop: a round green blob with a leafy sprout, moss patches, tiny feet and a sleepy smile. */
export function mossop(k: Kit): THREE.Group {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    k.ball(g, BROWN, [s * 0.22, 0.07, 0.18], [0.13, 0.075, 0.17]);
    k.ball(g, GREEN, [s * 0.54, 0.5, 0.1], [0.1, 0.15, 0.1], { rot: [0, 0, -s * 0.5] });
  }
  const head = k.group(g, 'head', [0, 0.6, 0]);
  const blob: V3 = [0.56, 0.5, 0.52];
  k.ball(head, GREEN, [0, 0, 0], blob);
  const belly = { parent: head, radii: [0.36, 0.34, 0.4] as V3, center: [0, -0.1, 0.14] as V3 };
  k.ball(head, BELLY, belly.center, belly.radii);
  k.eyes({ parent: head, radii: blob }, 0.2, 0.13, 0.1, GREEN);
  k.cheeks({ parent: head, radii: blob }, 0.37, -0.03, 0.07);
  k.smile(belly, 0, 0.0, 0.2);
  const patch = { parent: head, radii: blob };
  for (const [x, y, z, w] of [[-0.3, 0.3, -0.3, 0.15], [0.36, 0.22, -0.34, 0.13], [0.05, 0.38, -0.4, 0.12], [-0.52, -0.02, -0.1, 0.1], [0.52, -0.1, -0.1, 0.09]]) {
    k.decal(patch, MOSS_DARK, x, y, [w, w * 0.7, 0.04], z);
  }
  const sprout = k.group(head, 'sprout', [0, 0.47, 0]);
  k.bar(sprout, MOSS_DARK, [0, -0.04, 0], [0, 0.14, 0], 0.04, 0.03);
  for (const s of [-1, 1]) {
    const leaf = k.group(sprout, s < 0 ? 'leafL' : 'leafR', [0, 0.13, 0], [0, 0, -s * 0.8]);
    k.ball(leaf, LEAF, [0, 0.14, 0], [0.075, 0.17, 0.035], { rot: [0, 0, 0] });
  }
  k.ball(sprout, LEAF, [0, 0.22, 0], [0.05, 0.1, 0.04], { name: 'leafC' });
  return g;
}

/** A leafy flower for the antlers. */
function flower(k: Kit, parent: THREE.Object3D, pos: V3, color: number, size: number): void {
  k.ball(parent, color, pos, size, { seg: 6 });
  k.ball(parent, SUN, [pos[0], pos[1] + size * 0.5, pos[2] + size * 0.55], size * 0.45, { seg: 5 });
}

/** Mosshorn: mossop grown into a sturdy stag, with a mossy back and antlers that carry moss, leaves and flowers. */
export function mosshorn(k: Kit): THREE.Group {
  const g = new THREE.Group();
  k.ball(g, BROWN, [0, 0.82, -0.12], [0.46, 0.46, 0.78]);
  k.ball(g, PALE, [0, 0.66, 0.05], [0.36, 0.3, 0.5]);
  k.ball(g, PALE, [0, 0.9, 0.5], [0.28, 0.32, 0.22]);
  k.ball(g, GREEN, [0, 1.2, 0.0], [0.3, 0.16, 0.3]);
  k.ball(g, GREEN, [-0.04, 1.2, -0.34], [0.32, 0.16, 0.3]);
  k.ball(g, MOSS_DARK, [0.1, 1.17, -0.6], [0.24, 0.13, 0.22]);
  [[-0.1, 1.3, 0.05, -0.1], [0.12, 1.31, -0.25, 0.1], [0, 1.28, -0.5, 0]].forEach(([x, y, z, tilt], i) => {
    k.cone(g, LEAF, [x, y - 0.04, z], 0.07, 0.2, { name: `leafBack${i}`, rot: [-0.2, 0, tilt * 2] });
  });
  flower(k, g, [-0.2, 1.3, -0.4], PINK, 0.06);
  for (const s of [-1, 1]) {
    k.bar(g, BROWN, [s * 0.26, 0.74, 0.46], [s * 0.26, 0.4, 0.52], 0.12, 0.085);
    k.bar(g, BROWN, [s * 0.26, 0.4, 0.52], [s * 0.26, 0.1, 0.54], 0.085, 0.075);
    k.ball(g, HOOF, [s * 0.26, 0.06, 0.58], [0.1, 0.06, 0.13]);
    k.bar(g, BROWN, [s * 0.27, 0.74, -0.58], [s * 0.26, 0.4, -0.66], 0.13, 0.085);
    k.bar(g, BROWN, [s * 0.26, 0.4, -0.66], [s * 0.26, 0.1, -0.6], 0.085, 0.075);
    k.ball(g, HOOF, [s * 0.26, 0.06, -0.56], [0.1, 0.06, 0.13]);
  }
  k.limb(g, BROWN, [[0, 1.0, 0.5], [0, 1.2, 0.64]], 0.26, 0.2);
  const tail = k.group(g, 'tail', [0, 0.96, -0.84]);
  k.ball(tail, BROWN, [0, 0, -0.03], [0.12, 0.12, 0.12]);
  k.cone(tail, LEAF, [0, 0.0, -0.08], 0.06, 0.18, { rot: [-1.9, 0, 0] });

  const head = k.group(g, 'head', [0, 1.34, 0.82]);
  const skull: V3 = [0.38, 0.34, 0.36];
  k.ball(head, BROWN, [0, 0, 0], skull);
  const muzzle = { parent: head, radii: [0.2, 0.15, 0.18] as V3, center: [0, -0.1, 0.27] as V3 };
  k.ball(head, PALE, muzzle.center, muzzle.radii);
  k.ball(head, INK, [0, -0.04, 0.45], [0.06, 0.045, 0.04]);
  k.eyes({ parent: head, radii: skull }, 0.17, 0.07, 0.09);
  k.cheeks({ parent: head, radii: skull }, 0.28, -0.07, 0.06);
  k.smile(muzzle, 0, -0.05, 0.15);
  for (const s of [-1, 1]) {
    const ear = k.group(head, s < 0 ? 'earL' : 'earR', [s * 0.34, 0.12, -0.06], [0, 0, -s * 1.1]);
    k.ball(ear, BROWN, [0, 0.12, 0], [0.09, 0.21, 0.05]);
    const antler = k.group(head, s < 0 ? 'antlerL' : 'antlerR', [s * 0.14, 0.27, -0.04], [0, 0, -s * 0.05]);
    k.bar(antler, ANTLER, [0, 0, 0], [s * 0.08, 0.15, 0], 0.04, 0.032);
    k.bar(antler, ANTLER, [s * 0.08, 0.15, 0], [s * 0.18, 0.3, -0.02], 0.032, 0.025);
    k.bar(antler, ANTLER, [s * 0.1, 0.17, 0], [s * 0.27, 0.22, 0.02], 0.025, 0.015);
    k.bar(antler, ANTLER, [s * 0.18, 0.3, -0.02], [s * 0.1, 0.46, -0.04], 0.025, 0.015);
    k.bar(antler, ANTLER, [s * 0.18, 0.3, -0.02], [s * 0.32, 0.43, -0.02], 0.025, 0.013);
    k.ball(antler, GREEN, [s * 0.08, 0.13, 0.0], [0.07, 0.06, 0.07], { seg: 6 });
    k.ball(antler, GREEN, [s * 0.18, 0.29, -0.02], [0.06, 0.05, 0.06], { seg: 6 });
    k.ball(antler, LEAF, [s * 0.33, 0.45, -0.02], [0.09, 0.035, 0.05], { rot: [0, 0, -s * 0.5], seg: 6 });
    flower(k, antler, [s * 0.1, 0.48, -0.04], s < 0 ? PINK : SUN, 0.05);
  }
  g.scale.setScalar(0.92);
  return g;
}

const STRAW = 0xd9c27a;
const CATTAIL = 0x8a5a32;

/** A cattail: a stem from `from` to `to`, then the brown head and its thin point carried on along the same line. */
function cattail(k: Kit, parent: THREE.Object3D, from: V3, to: V3, length: number): void {
  const dir = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize();
  const along = (d: number): V3 => [to[0] + dir.x * d, to[1] + dir.y * d, to[2] + dir.z * d];
  k.bar(parent, MOSS_DARK, from, to, 0.025, 0.02);
  k.bar(parent, CATTAIL, to, along(length), 0.055, 0.055);
  k.ball(parent, CATTAIL, along(length), 0.055, { seg: 6 });
  k.bar(parent, STRAW, along(length), along(length * 1.5), 0.014, 0.008);
}

/** Sedgit: a little walker made of a tied bundle of reeds, on two stilt legs, with cattails for a topknot. */
export function sedgit(k: Kit): THREE.Group {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    k.bar(g, STRAW, [s * 0.16, 0.62, 0], [s * 0.28, 0.35, -0.05], 0.055, 0.045);
    k.bar(g, STRAW, [s * 0.28, 0.35, -0.05], [s * 0.25, 0.04, 0.04], 0.045, 0.035);
    k.ball(g, CATTAIL, [s * 0.28, 0.35, -0.05], 0.065, { seg: 6 });
    k.ball(g, MOSS_DARK, [s * 0.25, 0.04, 0.1], [0.11, 0.04, 0.15]);
  }
  const body = { parent: g, radii: [0.34, 0.38, 0.3] as V3, center: [0, 0.86, 0.02] as V3 };
  k.ball(g, BELLY, body.center, body.radii);
  // reeds from one side, round the back, to the other
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (0.42 + i * 0.193);
    const x = Math.sin(a) * 0.32;
    const z = Math.cos(a) * 0.28;
    k.bar(g, i % 2 ? LEAF : GREEN, [x * 0.8, 0.5, z * 0.8], [x * 1.12, 1.22 + (i % 3) * 0.07, z * 1.12], 0.09, 0.065);
  }
  k.torus(g, STRAW, [0, 0.62, 0.01], 0.29, 0.05, Math.PI * 2, { rot: [Math.PI / 2, 0, 0] });
  k.eyes(body, 0.13, 0.07, 0.085);
  k.cheeks(body, 0.23, -0.05, 0.055);
  k.smile(body, 0, -0.08, 0.13);
  for (const s of [-1, 1]) {
    const arm = k.group(g, s < 0 ? 'leafL' : 'leafR', [s * 0.36, 0.82, 0.06]);
    k.ball(arm, LEAF, [s * 0.17, -0.07, 0], [0.22, 0.06, 0.035], { rot: [0, 0, -s * 0.45] });
  }
  for (const [name, x, tilt, h] of [['crestL', -0.1, -0.2, 0.1], ['crestC', 0, 0, 0.18], ['crestR', 0.1, 0.2, 0.1]] as const) {
    const stalk = k.group(g, name, [x, 1.18, -0.04]);
    cattail(k, stalk, [0, 0, 0], [tilt * h * 2, h, 0], 0.15);
  }
  g.scale.setScalar(0.89);
  return g;
}

/** Rushstilt: sedgit grown into a tall wader on four knotted stilts, with a long sheaf body and a plume of reeds. */
export function rushstilt(k: Kit): THREE.Group {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    for (const [hip, knee, foot] of [[0.22, 0.42, 0.36], [-0.3, -0.52, -0.5]]) {
      k.bar(g, STRAW, [s * 0.2, 1.02, hip], [s * 0.57, 0.72, knee], 0.07, 0.055);
      k.bar(g, STRAW, [s * 0.57, 0.72, knee], [s * 0.5, 0.05, foot], 0.055, 0.035);
      k.ball(g, CATTAIL, [s * 0.57, 0.72, knee], 0.08, { seg: 6 });
      k.ball(g, MOSS_DARK, [s * 0.5, 0.045, foot + 0.04], [0.12, 0.045, 0.14]);
    }
  }
  k.ball(g, MOSS_DARK, [0, 1.1, -0.1], [0.27, 0.24, 0.5]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const x = Math.cos(a) * 0.23;
    const y = Math.sin(a) * 0.2;
    k.bar(g, i % 2 ? LEAF : GREEN, [x, 1.1 + y, 0.34], [x * 1.15, 1.1 + y * 1.15, -0.62], 0.085, 0.065);
  }
  for (const z of [0.16, -0.38]) k.torus(g, STRAW, [0, 1.1, z], 0.29, 0.05);

  k.limb(g, GREEN, [[0, 1.14, 0.32], [0, 1.36, 0.46]], 0.15, 0.12);
  const head = k.group(g, 'head', [0, 1.5, 0.5]);
  const skull: V3 = [0.3, 0.27, 0.27];
  const surf = { parent: head, radii: skull };
  k.ball(head, BELLY, [0, 0, 0], skull);
  k.eyes(surf, 0.13, 0.04, 0.08);
  k.cheeks(surf, 0.21, -0.07, 0.045);
  k.smile(surf, 0, -0.09, 0.11);
  for (const [name, x, tilt] of [['crestL', -0.09, -0.12], ['crestC', 0, 0], ['crestR', 0.09, 0.12]] as const) {
    const stalk = k.group(head, name, [x, 0.2, -0.06]);
    cattail(k, stalk, [0, 0, 0], [tilt, 0.08, -0.04], 0.13);
  }

  const tail = k.group(g, 'tail', [0, 1.16, -0.56]);
  for (const i of [-2, -1, 0, 1, 2]) {
    const tip: V3 = [i * 0.2, 0.46 - Math.abs(i) * 0.1, -0.28];
    if (i % 2) k.bar(tail, LEAF, [0, 0, 0], tip, 0.05, 0.012);
    else cattail(k, tail, [0, 0, 0], tip, 0.12);
  }
  return g;
}

const STONE = 0x9aa2ad;
const STONE_DARK = 0x737c8a;
const STONE_PALE = 0xc9c4b6;
const BARK = 0x7d5636;
const HEATHER = 0xc48be0;

/** A cushion of moss squeezed out between two stones. */
function mossRing(k: Kit, parent: THREE.Object3D, y: number, rx: number, rz: number): void {
  k.ball(parent, GREEN, [0, y, 0], [rx, 0.075, rz], { seg: 9 });
  for (const [a, w] of [[0.7, 0.13], [2.5, 0.16], [4.1, 0.12], [5.5, 0.15]]) {
    k.ball(parent, MOSS_DARK, [Math.sin(a) * rx * 0.94, y - 0.05, Math.cos(a) * rz * 0.94], [w, 0.09, w * 0.7], { seg: 6, rot: [0, a, 0] });
  }
}

/** Cairnip: three stones stacked into a little trail cairn, with moss between them, stubby feet and a heather sprig. */
export function cairnip(k: Kit): THREE.Group {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    k.ball(g, STONE_DARK, [s * 0.25, 0.09, 0.14], [0.17, 0.1, 0.22], { seg: 7 });
    const arm = k.group(g, s < 0 ? 'leafL' : 'leafR', [s * 0.48, 0.6, 0.1]);
    k.ball(arm, GREEN, [s * 0.05, -0.05, 0.03], [0.1, 0.14, 0.09], { rot: [0, 0, s * 0.5], seg: 7 });
    k.ball(arm, STONE_DARK, [s * 0.12, -0.18, 0.08], [0.12, 0.1, 0.12], { seg: 6 });
  }
  k.ball(g, STONE, [0, 0.38, 0], [0.6, 0.28, 0.5], { seg: 8 });
  mossRing(k, g, 0.62, 0.46, 0.4);

  const head = k.group(g, 'head', [0, 0.9, 0.02]);
  const skull: V3 = [0.5, 0.32, 0.43];
  const face = { parent: head, radii: skull };
  k.ball(head, STONE_PALE, [0, 0, 0], skull, { seg: 9 });
  k.eyes(face, 0.19, 0.05, 0.1);
  k.cheeks(face, 0.33, -0.06, 0.065);
  k.smile(face, 0, -0.1, 0.17);
  mossRing(k, head, 0.27, 0.31, 0.27);

  const cap = k.group(head, 'crestCap', [0.03, 0.4, -0.01], [0, 0, -0.14]);
  k.ball(cap, STONE_DARK, [0, 0, 0], [0.32, 0.15, 0.28], { seg: 7 });
  k.ball(cap, GREEN, [-0.04, 0.11, 0], [0.2, 0.06, 0.18], { seg: 7 });
  const sprig = k.group(cap, 'sprout', [-0.06, 0.13, 0]);
  for (const [x, h] of [[-0.09, 0.17], [0, 0.26], [0.1, 0.19]]) {
    k.bar(sprig, MOSS_DARK, [0, 0, 0], [x, h, 0], 0.018, 0.012);
    for (const t of [0.6, 0.85, 1.08]) k.ball(sprig, HEATHER, [x * t + (t < 0.8 ? 0.02 : -0.01), h * t, 0.01], 0.042, { seg: 5 });
  }
  g.scale.setScalar(0.88);
  return g;
}

/** Cairngrove: cairnip grown into a tall leaning cairn, with a wind-bent pine on its crown and knuckled root arms. */
export function cairngrove(k: Kit): THREE.Group {
  const g = new THREE.Group();
  for (const s of [-1, 1]) k.ball(g, STONE_DARK, [s * 0.38, 0.12, 0.12], [0.27, 0.14, 0.34], { seg: 7 });
  k.ball(g, STONE, [0, 0.42, 0], [0.76, 0.26, 0.6], { seg: 8 });
  mossRing(k, g, 0.63, 0.58, 0.46);
  k.ball(g, STONE_DARK, [0.05, 0.79, 0], [0.62, 0.2, 0.5], { seg: 8, rot: [0, 0.5, 0.06] });

  const head = k.group(g, 'head', [-0.02, 1.16, 0.05]);
  const skull: V3 = [0.54, 0.28, 0.46];
  const face = { parent: head, radii: skull };
  k.ball(head, STONE_PALE, [0, 0, 0], skull, { seg: 9 });
  k.eyes(face, 0.2, 0.02, 0.09, STONE);
  k.cheeks(face, 0.35, -0.07, 0.06);
  k.smile(face, 0, -0.11, 0.17);
  for (const s of [-1, 1]) k.ball(head, GREEN, [s * 0.21, 0.17, 0.36], [0.15, 0.055, 0.08], { rot: [0.3, 0, s * 0.12], seg: 6 }); // brows
  k.ball(head, STONE, [0.04, 0.33, -0.02], [0.4, 0.14, 0.35], { seg: 7, rot: [0, 0.4, -0.07] });
  k.ball(head, GREEN, [0.02, 0.45, -0.02], [0.3, 0.06, 0.26], { seg: 8 });

  // the pine, combed to one side by the wind
  const pine = k.group(head, 'sprout', [0, 0.45, -0.02]);
  k.bar(pine, BARK, [0, -0.02, 0], [0.07, 0.17, 0], 0.06, 0.045);
  k.bar(pine, BARK, [0.07, 0.17, 0], [0.02, 0.4, 0], 0.045, 0.025);
  for (const [color, x, y, w] of [[MOSS_DARK, 0.2, 0.2, 0.3], [GREEN, 0.13, 0.34, 0.25], [LEAF, 0.07, 0.47, 0.17]]) {
    k.ball(pine, color, [x, y, 0], [w, 0.08, w * 0.72], { rot: [0, 0, 0.1], seg: 7 });
  }

  for (const s of [-1, 1]) {
    const arm = k.group(g, s < 0 ? 'tendrilL' : 'tendrilR', [s * 0.54, 0.88, 0.02]);
    k.limb(arm, BARK, [[0, 0, 0], [s * 0.32, 0.04, 0.06], [s * 0.46, -0.32, 0.16], [s * 0.42, -0.64, 0.28]], 0.12, 0.09);
    k.ball(arm, GREEN, [s * 0.2, 0.11, 0.03], [0.2, 0.08, 0.15], { seg: 7 });
    for (const j of [-1, 0, 1]) k.cone(arm, BARK, [s * 0.42 + j * 0.08, -0.66, 0.31], 0.05, 0.2, { quat: aim(j * 0.6, -0.45, 1), seg: 5 });
  }
  g.scale.setScalar(0.9);
  return g;
}

/** Crooklume: a walking fern whose stalk curls over like a shepherd's crook, with a light hung from the curl and a cloak of fronds. */
export function crooklume(k: Kit): THREE.Group {
  const g = new THREE.Group();
  for (const s of [-1, 1]) k.ball(g, BARK, [s * 0.15, 0.06, 0.12], [0.12, 0.07, 0.18], { seg: 7 });
  k.ball(g, BROWN, [0, 0.5, 0], [0.26, 0.42, 0.24]);

  // the cloak: two rows of fronds from the shoulders, open at the front
  for (const [row, count, color, y, spread, long] of [[0, 9, MOSS_DARK, 0.44, 0.35, 0.34], [1, 8, GREEN, 0.66, 0.27, 0.25]]) {
    for (let i = 0; i < count; i++) {
      const a = 0.5 + (i / (count - 1)) * (Math.PI * 2 - 1);
      const frond = k.group(g, `leaf${row}${i}`, [Math.sin(a) * spread, y, Math.cos(a) * spread], [0, a, 0]);
      k.ball(frond, i % 2 && row ? LEAF : color, [0, 0, 0], [0.16, long, 0.05], { rot: [-0.32, 0, 0], seg: 7 });
    }
  }
  k.torus(g, STRAW, [0, 0.87, 0], 0.2, 0.05, Math.PI * 2, { rot: [Math.PI / 2, 0, 0] });
  k.ball(g, PINK, [0, 0.83, 0.23], 0.065, { seg: 6 }); // the cloak pin, a berry

  const head = k.group(g, 'head', [0, 1.08, 0.04]);
  const skull: V3 = [0.36, 0.29, 0.31];
  const face = { parent: head, radii: skull };
  k.ball(head, BELLY, [0, 0, 0], skull);
  k.eyes(face, 0.15, 0.02, 0.09);
  k.cheeks(face, 0.25, -0.08, 0.055);
  k.smile(face, 0, -0.1, 0.13);

  // the crook: up from the back of the head, then round in a curl that tightens
  const crook = k.group(head, 'sprout', [-0.2, 0.18, -0.1], [0, -0.25, 0]);
  const points: V3[] = [[0, 0, 0], [-0.03, 0.2, 0]];
  for (let i = 0; i <= 9; i++) {
    const a = Math.PI - i * 0.72;
    const r = 0.27 - i * 0.021;
    points.push([0.25 + Math.cos(a) * r, 0.4 + Math.sin(a) * r, i * 0.008]);
  }
  k.limb(crook, GREEN, points, 0.075, 0.035);
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * 1.02 - i * 0.6;
    k.ball(crook, LEAF, [0.25 + Math.cos(a) * 0.34, 0.4 + Math.sin(a) * 0.34, 0], [0.04, 0.1, 0.03], { rot: [0, 0, a - Math.PI / 2 - 0.5], seg: 6 });
  }
  const light = k.group(crook, 'flameLight', [0.45, 0.42, 0.03]);
  k.bar(light, STRAW, [0, 0, 0], [0.04, -0.17, 0.02], 0.014, 0.014);
  k.ball(light, SUN, [0.04, -0.28, 0.02], [0.1, 0.12, 0.1], { seg: 8, extra: glow(SUN, 0.15) });
  k.cone(light, MOSS_DARK, [0.04, -0.21, 0.02], 0.1, 0.1, { seg: 6 });
  g.scale.setScalar(0.94);
  return g;
}

