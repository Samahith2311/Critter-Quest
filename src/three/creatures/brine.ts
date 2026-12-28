import * as THREE from 'three';
import { TYPE_COLOR, shade } from '../../palette';
import { INK, Kit, aim, glow, type V3 } from './parts';

const BLUE = TYPE_COLOR.brine.base;
const FLIPPER = shade(BLUE, -0.25);
const PALE = 0xe6f4fc;
const DEEP = 0x2562ad;

/** Three whisker dots on each side of a muzzle. */
function whiskers(k: Kit, muzzle: { parent: THREE.Object3D; radii: V3; center?: V3 }, spread: number): void {
  for (const s of [-1, 1]) {
    for (const [x, y] of [[0.1, 0.04], [0.15, -0.02], [0.1, -0.08]]) {
      k.decal(muzzle, INK, s * x * spread, y * spread, [0.022, 0.022, 0.012]);
    }
  }
}

/** Brinny: a chubby blue sea pup with a white belly, flippers, a little back fin and a tail fin. */
export function brinny(k: Kit): THREE.Group {
  const g = new THREE.Group();
  k.ball(g, BLUE, [0, 0.45, -0.05], [0.5, 0.44, 0.5]);
  k.ball(g, PALE, [0, 0.4, 0.22], [0.34, 0.34, 0.3]);
  for (const s of [-1, 1]) {
    k.ball(g, FLIPPER, [s * 0.2, 0.05, 0.3], [0.14, 0.06, 0.2]);
    const flipper = k.group(g, s < 0 ? 'finL' : 'finR', [s * 0.46, 0.46, 0.12]);
    k.ball(flipper, FLIPPER, [s * 0.2, -0.1, 0], [0.26, 0.065, 0.14], { rot: [0, 0, -s * 0.5] });
  }
  const dorsal = k.group(g, 'finDorsal', [0, 0.8, -0.38], [-0.55, 0, 0]);
  k.cone(dorsal, FLIPPER, [0, 0, 0], 0.2, 0.3, { scale: [0.3, 1, 1] });

  const head = k.group(g, 'head', [0, 0.9, 0.1]);
  const skull: V3 = [0.5, 0.42, 0.44];
  k.ball(head, BLUE, [0, 0, 0], skull);
  const muzzle = { parent: head, radii: [0.27, 0.19, 0.2] as V3, center: [0, -0.13, 0.3] as V3 };
  k.ball(head, PALE, muzzle.center, muzzle.radii);
  k.ball(head, INK, [0, -0.05, 0.49], [0.065, 0.045, 0.045]);
  whiskers(k, muzzle, 1);
  k.eyes({ parent: head, radii: skull }, 0.2, 0.1, 0.1);
  k.cheeks({ parent: head, radii: skull }, 0.34, -0.06, 0.07);
  k.smile(muzzle, 0, -0.07, 0.15);
  for (const s of [-1, 1]) k.ball(head, BLUE, [s * 0.4, 0.28, -0.08], 0.1, { name: s < 0 ? 'earL' : 'earR' });

  const tail = k.group(g, 'tailFin', [0, 0.16, -0.5]);
  k.ball(tail, BLUE, [0, 0.06, -0.08], [0.1, 0.1, 0.2]);
  for (const s of [-1, 1]) k.ball(tail, FLIPPER, [s * 0.13, 0.22, -0.2], [0.15, 0.045, 0.1], { rot: [0, 0, s * 0.5] });
  return g;
}

/** Brinemaw: brinny grown big and wide, with a broad smiling head, a ridge of back fins and large flippers. */
export function brinemaw(k: Kit): THREE.Group {
  const g = new THREE.Group();
  k.ball(g, DEEP, [0, 0.74, -0.1], [0.78, 0.68, 0.7]);
  k.ball(g, PALE, [0, 0.66, 0.33], [0.54, 0.5, 0.36]);
  for (const s of [-1, 1]) {
    k.ball(g, FLIPPER, [s * 0.4, 0.1, 0.4], [0.24, 0.1, 0.3]);
    const flipper = k.group(g, s < 0 ? 'finL' : 'finR', [s * 0.74, 0.86, 0.1]);
    k.ball(flipper, FLIPPER, [s * 0.34, -0.14, 0], [0.42, 0.09, 0.2], { rot: [0, 0, -s * 0.45] });
  }
  [[1.6, -0.02, 0.24], [1.42, -0.3, 0.26], [1.22, -0.55, 0.24], [1.0, -0.76, 0.2]].forEach(([y, z, h], i) => {
    const fin = k.group(g, `finDorsal${i}`, [0, y, z], [-0.7, 0, 0]);
    k.cone(fin, BLUE, [0, 0, 0], 0.22, h, { scale: [0.3, 1, 1] });
  });

  const head = k.group(g, 'head', [0, 1.2, 0.22]);
  const skull: V3 = [0.76, 0.5, 0.56];
  k.ball(head, DEEP, [0, 0, 0], skull);
  const muzzle = { parent: head, radii: [0.55, 0.3, 0.36] as V3, center: [0, -0.17, 0.25] as V3 };
  k.ball(head, PALE, muzzle.center, muzzle.radii);
  k.ball(head, INK, [0, 0.03, 0.58], [0.1, 0.05, 0.05]);
  whiskers(k, muzzle, 2.2);
  k.eyes({ parent: head, radii: skull }, 0.3, 0.1, 0.12);
  k.cheeks({ parent: head, radii: skull }, 0.5, -0.12, 0.09);
  k.smile(muzzle, 0, -0.1, 0.5);
  for (const s of [-1, 1]) {
    k.cone(head, 0xffffff, [s * 0.22, -0.17, 0.57], 0.03, 0.07, { rot: [Math.PI, 0, 0] });
    k.ball(head, DEEP, [s * 0.58, 0.38, -0.12], 0.14, { name: s < 0 ? 'earL' : 'earR' });
  }

  const tail = k.group(g, 'tailFin', [0, 0.4, -0.78]);
  k.ball(tail, DEEP, [0, 0.1, -0.1], [0.16, 0.16, 0.26]);
  for (const s of [-1, 1]) k.ball(tail, BLUE, [s * 0.22, 0.3, -0.28], [0.26, 0.06, 0.16], { rot: [0, 0, s * 0.5] });
  return g;
}

const SKIN = 0xf3e6d4;
const SKIN_DARK = 0xd8bfa6;
const SEAM = 0xcfeaf8;
const SHELL_DARK = shade(BLUE, -0.3);

/** Tidecap: a stub-footed limpet peeking out from under a ridged cone shell. */
export function tidecap(k: Kit): THREE.Group {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    k.ball(g, SKIN_DARK, [s * 0.3, 0.09, 0.28], [0.17, 0.1, 0.2]);
    k.ball(g, SKIN_DARK, [s * 0.34, 0.09, -0.22], [0.16, 0.1, 0.18]);
  }
  const head = k.group(g, 'head', [0, 0.44, 0.1]);
  const face: V3 = [0.46, 0.36, 0.44];
  const surf = { parent: head, radii: face };
  k.ball(head, SKIN, [0, 0, 0], face);
  k.eyes(surf, 0.17, 0.0, 0.1);
  k.cheeks(surf, 0.3, -0.11, 0.065);
  k.smile(surf, 0, -0.13, 0.15);
  for (const s of [-1, 1]) {
    const feeler = k.group(g, s < 0 ? 'tendrilL' : 'tendrilR', [s * 0.4, 0.42, 0.28]);
    k.bar(feeler, SKIN, [0, 0, 0], [s * 0.22, 0.06, 0.08], 0.05, 0.03);
    k.ball(feeler, BLUE, [s * 0.24, 0.07, 0.09], 0.07, { seg: 6 });
  }

  // the shell: a faceted cone tipped back off the face, with a thick lip, ridges and growth rings
  const shell = k.group(g, 'shell', [0, 0.67, -0.04], [-0.16, 0, 0]);
  const sides = 9;
  const flat = { rot: [Math.PI / 2, 0, 0] as V3 };
  k.cone(shell, BLUE, [0, 0, 0], 0.7, 0.72, { seg: sides });
  k.torus(shell, SEAM, [0, 0.02, 0], 0.68, 0.085, Math.PI * 2, { ...flat, seg: sides });
  for (const [y, r] of [[0.24, 0.47], [0.46, 0.25]]) k.torus(shell, SEAM, [0, y, 0], r, 0.03, Math.PI * 2, { ...flat, seg: sides });
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    k.bar(shell, SHELL_DARK, [Math.sin(a) * 0.7, 0.02, Math.cos(a) * 0.7], [0, 0.73, 0], 0.06, 0.025);
  }
  const knob = k.group(shell, 'crest', [0, 0.68, 0]);
  k.ball(knob, SEAM, [0, 0.06, 0], 0.12, { seg: 7 });
  k.cone(knob, SHELL_DARK, [0.02, 0.14, 0], 0.07, 0.13, { rot: [0, 0, -0.35] });
  g.scale.setScalar(0.89);
  return g;
}

/** Bulwhelk: tidecap grown into a walking bulwark, under a spiked whelk spiral with a lip arched over its face. */
export function bulwhelk(k: Kit): THREE.Group {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    k.ball(g, SKIN_DARK, [s * 0.46, 0.13, 0.42], [0.26, 0.14, 0.3]);
    k.ball(g, SKIN_DARK, [s * 0.52, 0.13, -0.38], [0.24, 0.14, 0.28]);
  }
  k.ball(g, SKIN, [0, 0.36, 0], [0.66, 0.28, 0.66]);

  const head = k.group(g, 'head', [0, 0.58, 0.5]);
  const face: V3 = [0.46, 0.36, 0.38];
  const surf = { parent: head, radii: face };
  k.ball(head, SKIN, [0, 0, 0], face);
  k.eyes(surf, 0.18, 0.03, 0.095);
  k.cheeks(surf, 0.31, -0.09, 0.06);
  k.smile(surf, 0, -0.12, 0.2);
  for (const s of [-1, 1]) {
    k.box(head, SHELL_DARK, [s * 0.18, 0.19, 0.31], [0.2, 0.05, 0.05], { rot: [0, 0, s * 0.28] }); // set brows
    const feeler = k.group(g, s < 0 ? 'tendrilL' : 'tendrilR', [s * 0.42, 0.5, 0.64]);
    k.bar(feeler, SKIN, [0, 0, 0], [s * 0.32, -0.04, 0.1], 0.07, 0.04);
    k.ball(feeler, BLUE, [s * 0.35, -0.04, 0.11], 0.1, { seg: 6 });
  }
  k.torus(g, SEAM, [0, 0.62, 0.52], 0.52, 0.09, Math.PI);

  // three whorls and a tip, each leaning a little further to one side
  const whorls = [[0, 0.9, -0.16, 0.8, 0.44], [0.07, 1.24, -0.24, 0.6, 0.34], [0.14, 1.49, -0.3, 0.42, 0.25]];
  for (const [x, y, z, r, h] of whorls) {
    k.ball(g, BLUE, [x, y, z], [r, h, r * 0.9], { seg: 12 });
    k.torus(g, SEAM, [x, y + h * 0.45, z], r * 0.85, 0.045, Math.PI * 2, { rot: [Math.PI / 2, 0, 0], scale: [1, 0.9, 1] });
  }
  k.cone(g, SHELL_DARK, [0.19, 1.65, -0.33], 0.23, 0.28, { rot: [0, 0, -0.25] });
  for (const a of [-1.75, -0.95, 0.95, 1.75, Math.PI]) {
    k.cone(g, SHELL_DARK, [Math.sin(a) * 0.74, 0.92, Math.cos(a) * 0.66 - 0.16], 0.13, 0.3, { quat: aim(Math.sin(a), 0.35, Math.cos(a)) });
  }
  return g;
}

const AQUA = 0x63c9cf;
const AQUA_DEEP = 0x2c93a8;
const SAND = 0xf3ead2;
const FOAM = 0xf7fcff;
const WATER = TYPE_COLOR.brine.light;
const STONES = [0x8b97a6, 0xb3bcc4, 0x6d7a8a];

/** A river stone: a rounded lump in one of three greys. */
function stone(k: Kit, parent: THREE.Object3D, i: number, pos: V3, radii: V3): void {
  k.add(parent, k.geometry('stone', () => new THREE.DodecahedronGeometry(1, 0)), STONES[i % 3], pos, { scale: radii, rot: [i * 0.7, i * 1.3, 0] });
}

/** Beckling: a stream pup with pebbles down its back, a brook running between them, and a little spout for a tail. */
export function beckling(k: Kit): THREE.Group {
  const g = new THREE.Group();
  k.ball(g, AQUA, [0, 0.45, -0.14], [0.37, 0.3, 0.46]);
  k.ball(g, SAND, [0, 0.38, -0.02], [0.29, 0.25, 0.38]);
  for (const s of [-1, 1]) {
    for (const z of [0.16, -0.4]) {
      k.bar(g, AQUA, [s * 0.2, 0.36, z], [s * 0.22, 0.1, z + 0.02], 0.11, 0.095);
      k.ball(g, SAND, [s * 0.22, 0.07, z + 0.06], [0.12, 0.075, 0.15]);
    }
    // the banks of the brook
    [[0.12, 0.15], [-0.12, 0.17], [-0.36, 0.14]].forEach(([z, r], i) => stone(k, g, i + (s > 0 ? 1 : 0), [s * 0.21, 0.72 - i * 0.03, z], [r, r * 0.8, r]));
  }
  k.ball(g, WATER, [0, 0.76, -0.14], [0.12, 0.06, 0.44], { extra: glow(WATER, 0.45) });

  const head = k.group(g, 'head', [0, 0.88, 0.32]);
  const skull: V3 = [0.44, 0.36, 0.37];
  const surf = { parent: head, radii: skull };
  k.ball(head, AQUA, [0, 0, 0], skull);
  const muzzle = { parent: head, radii: [0.23, 0.15, 0.17] as V3, center: [0, -0.13, 0.27] as V3 };
  k.ball(head, SAND, muzzle.center, muzzle.radii);
  stone(k, head, 2, [0, -0.05, 0.43], [0.075, 0.055, 0.05]); // a pebble for a nose
  k.eyes(surf, 0.19, 0.07, 0.095);
  k.cheeks(surf, 0.31, -0.08, 0.06);
  k.smile(muzzle, 0, -0.05, 0.15);
  k.ball(head, WATER, [0, 0.33, -0.08], [0.11, 0.07, 0.24], { extra: glow(WATER, 0.45) });
  stone(k, head, 0, [-0.17, 0.33, 0.0], [0.12, 0.1, 0.12]);
  stone(k, head, 1, [0.17, 0.33, -0.02], [0.13, 0.11, 0.12]);
  for (const s of [-1, 1]) {
    // ears like hanging drops
    const ear = k.group(head, s < 0 ? 'earL' : 'earR', [s * 0.36, 0.2, -0.04]);
    k.drop(ear, BLUE, [s * 0.18, -0.42, 0], 0.15, 0.48, { rot: [0, 0, s * 0.42] });
  }

  const tail = k.group(g, 'tail', [0, 0.58, -0.54]);
  k.limb(tail, WATER, [[0, 0, 0], [0, 0.2, -0.17], [0, 0.44, -0.16]], 0.1, 0.065, { extra: glow(WATER, 0.45) });
  for (const [x, z] of [[-1, 0], [1, 0], [0, -1]]) k.drop(tail, WATER, [x * 0.03, 0.45, -0.16 + z * 0.03], 0.075, 0.27, { quat: aim(x, 0.35, z), extra: glow(WATER, 0.45) });
  k.ball(tail, FOAM, [0, 0.5, -0.16], 0.085, { seg: 6 });
  return g;
}

/** Cataroar: beckling grown broad and heavy, with a ledge of rock over its brow and a mane of water falling from it. */
export function cataroar(k: Kit): THREE.Group {
  const g = new THREE.Group();
  k.ball(g, AQUA_DEEP, [0, 0.86, 0.1], [0.5, 0.48, 0.48]);
  k.ball(g, AQUA_DEEP, [0, 0.8, -0.48], [0.43, 0.41, 0.46]);
  k.ball(g, SAND, [0, 0.74, 0.22], [0.36, 0.38, 0.4]);
  for (const s of [-1, 1]) {
    for (const z of [0.3, -0.62]) {
      k.bar(g, AQUA_DEEP, [s * 0.31, 0.74, z], [s * 0.35, 0.16, z + 0.04], 0.2, 0.16);
      k.ball(g, SAND, [s * 0.36, 0.11, z + 0.12], [0.21, 0.12, 0.26]);
    }
  }
  [[-0.2, -0.3, 0.2], [0.2, -0.34, 0.22], [0, -0.52, 0.2], [-0.22, -0.68, 0.17], [0.22, -0.72, 0.16]]
    .forEach(([x, z, r], i) => stone(k, g, i, [x, 1.16 - Math.abs(z + 0.4) * 0.25, z], [r, r * 0.75, r]));

  const head = k.group(g, 'head', [0, 1.36, 0.5]);
  const skull: V3 = [0.5, 0.42, 0.42];
  const surf = { parent: head, radii: skull };
  k.ball(head, AQUA, [0, 0, 0], skull);
  const muzzle = { parent: head, radii: [0.32, 0.2, 0.22] as V3, center: [0, -0.15, 0.31] as V3 };
  k.ball(head, SAND, muzzle.center, muzzle.radii);
  stone(k, head, 2, [0, -0.03, 0.52], [0.1, 0.07, 0.06]);
  k.eyes(surf, 0.21, 0.07, 0.085);
  k.cheeks(surf, 0.35, -0.08, 0.06);
  k.smile(muzzle, 0, -0.06, 0.26);
  for (const s of [-1, 1]) k.cone(head, FOAM, [s * 0.13, -0.19, 0.5], 0.03, 0.08, { rot: [Math.PI, 0, 0] });

  // the ledge, then the falls: sheets of water hanging from its edge all round but the face, white where they break
  stone(k, head, 0, [0, 0.42, 0.06], [0.42, 0.17, 0.4]);
  stone(k, head, 1, [-0.4, 0.34, -0.04], [0.26, 0.15, 0.28]);
  stone(k, head, 2, [0.4, 0.34, -0.04], [0.26, 0.15, 0.28]);
  const sheets = 11;
  for (let i = 0; i < sheets; i++) {
    const a = 0.85 + (i / (sheets - 1)) * (Math.PI * 2 - 1.7); // the angle from straight ahead
    const color = [BLUE, WATER][i % 2];
    const long = 0.4 + (i % 2) * 0.06;
    const sheet = k.group(head, `tendrilFall${i}`, [Math.sin(a) * 0.52, 0.32, Math.cos(a) * 0.44 - 0.06], [0, a, 0]);
    k.ball(sheet, color, [0, -long * 0.93, long * 0.36], [0.25, long, 0.09], { rot: [-0.38, 0, 0], extra: glow(color, 0.5) });
    k.ball(sheet, FOAM, [0, -long * 1.72, long * 0.7], [0.19, 0.09, 0.11], { seg: 7 });
  }

  head.scale.setScalar(1.1);

  const tail = k.group(g, 'tail', [0, 0.86, -0.86]);
  k.limb(tail, AQUA_DEEP, [[0, 0, 0], [0, -0.06, -0.26], [0, 0.16, -0.46]], 0.12, 0.08);
  stone(k, tail, 1, [0, 0.24, -0.5], [0.15, 0.13, 0.15]);
  for (const [x, z] of [[-1, 0], [1, 0], [0, -1]]) k.drop(tail, WATER, [x * 0.06, 0.28, -0.5 + z * 0.06], 0.09, 0.32, { quat: aim(x, 0.8, z), extra: glow(WATER, 0.45) });
  g.scale.setScalar(0.98);
  return g;
}

/** Glimbuoy: a living glass float in a knotted net, with a light inside and paddle fins. */
export function glimbuoy(k: Kit): THREE.Group {
  const g = new THREE.Group();
  const ROPE = 0xd9b985;
  const KNOT = 0xa87c48;
  const LIGHT = 0xaef6e0;
  const CY = 0.85;
  const R = 0.55;

  const float = k.group(g, 'float', [0, CY, 0]);
  k.add(float, k.geometry('glimmer', () => new THREE.IcosahedronGeometry(1, 0)), LIGHT, [0, -0.04, -0.08], {
    scale: [0.24, 0.28, 0.24], extra: glow(LIGHT, 0.2),
  });
  k.ball(float, TYPE_COLOR.brine.light, [0, 0, 0], R, { seg: 14, extra: { transparent: true, opacity: 0.6, depthWrite: false } });
  const glass = { parent: float, radii: [R, R, R] as V3 };
  k.eyes(glass, 0.19, 0.06, 0.1);
  k.cheeks(glass, 0.32, -0.08, 0.065);
  k.smile(glass, 0, -0.11, 0.17);

  // the net: ropes down the sides and back, two round the top and bottom, and a knot at every crossing
  const turns = [0, Math.PI / 4, -Math.PI / 4];
  for (const turn of turns) k.torus(float, ROPE, [0, 0, 0], R + 0.012, 0.022, Math.PI * 2, { rot: [0, turn, 0], seg: 20 });
  for (const y of [-0.34, 0.34]) {
    const r = Math.sqrt((R + 0.012) ** 2 - y * y);
    k.torus(float, ROPE, [0, y, 0], r, 0.022, Math.PI * 2, { rot: [Math.PI / 2, 0, 0], seg: 20 });
    for (const turn of turns) {
      for (const s of [-1, 1]) k.ball(float, KNOT, [s * Math.cos(turn) * r, y, -s * Math.sin(turn) * r], 0.05, { seg: 5 });
    }
  }
  const loop = k.group(float, 'crest', [0, R, 0]);
  k.ball(loop, KNOT, [0, 0.01, 0], 0.09, { seg: 6 });
  k.torus(loop, ROPE, [0, 0.17, 0], 0.12, 0.034);
  k.ball(float, KNOT, [0, -R, 0], 0.08, { seg: 6 });
  for (const s of [-1, 1]) {
    const end = k.group(float, s < 0 ? 'tendrilL' : 'tendrilR', [s * 0.04, -R, 0]);
    k.bar(end, ROPE, [0, 0, 0], [s * 0.12, -0.2, 0], 0.022, 0.018);
    k.ball(end, SHELL_DARK, [s * 0.13, -0.23, 0], 0.055, { seg: 6 });

    const fin = k.group(g, s < 0 ? 'finL' : 'finR', [s * R, CY - 0.06, 0]);
    k.bar(fin, KNOT, [0, 0, 0], [s * 0.22, -0.03, 0], 0.05, 0.035);
    k.ball(fin, DEEP, [s * 0.38, -0.05, 0], [0.22, 0.17, 0.045], { rot: [0, 0, -s * 0.2] });
    k.bar(fin, SEAM, [s * 0.2, -0.03, 0.035], [s * 0.52, -0.08, 0.035], 0.016, 0.012);
  }
  const rudder = k.group(g, 'finTail', [0, CY - 0.08, -R]);
  k.ball(rudder, DEEP, [0, 0, -0.16], [0.045, 0.2, 0.18]);
  g.userData.float = 0.07;
  return g;
}
