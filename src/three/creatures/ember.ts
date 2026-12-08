import * as THREE from 'three';
import { TYPE_COLOR } from '../../palette';
import { Kit, aim, glow, type V3 } from './parts';

const ORANGE = TYPE_COLOR.ember.base;
const CREAM = 0xfbe9c6;
const CHAR = 0x655e78;
const YELLOW = 0xffc93c;

/** A glowing flame tuft: a yellow tongue in front of an orange one. Parts are named flame* so they flicker. */
function flame(k: Kit, parent: THREE.Object3D, name: string, pos: V3, size: number, fan = false): THREE.Group {
  const g = k.group(parent, name, pos);
  k.drop(g, ORANGE, [0, 0, -0.02 * size], 0.2 * size, 0.66 * size, { extra: glow(ORANGE, 0.35) });
  k.drop(g, YELLOW, [0, 0, 0.04 * size], 0.13 * size, 0.46 * size, { extra: glow(YELLOW, 0.3) });
  if (fan) {
    for (const s of [-1, 1]) {
      k.drop(g, ORANGE, [s * 0.1 * size, 0, -0.03 * size], 0.14 * size, 0.46 * size, { rot: [0, 0, -s * 0.5], extra: glow(ORANGE, 0.35) });
    }
  }
  return g;
}

/** The coal gem on the chest: a glowing gem in a dark setting. */
function gem(k: Kit, parent: THREE.Object3D, pos: V3, size: number): void {
  k.ball(parent, CHAR, [pos[0], pos[1], pos[2] - 0.02 * size], [0.13 * size, 0.13 * size, 0.045 * size]);
  k.add(parent, k.geometry('gem', () => new THREE.IcosahedronGeometry(1, 0)), 0xff6a2a, [pos[0], pos[1], pos[2] + 0.01 * size], {
    scale: [0.09 * size, 0.1 * size, 0.07 * size],
    extra: glow(0xff6a2a, 0.2),
  });
}

/** Kindlet: a small cream-and-orange pup with big ears, flame tufts and a coal on its chest. */
export function kindlet(k: Kit): THREE.Group {
  const g = new THREE.Group();
  k.ball(g, ORANGE, [0, 0.36, -0.02], [0.33, 0.31, 0.3]);
  k.ball(g, CREAM, [0, 0.33, 0.12], [0.23, 0.24, 0.2]);
  gem(k, g, [0, 0.4, 0.3], 1);
  for (const s of [-1, 1]) {
    k.ball(g, CHAR, [s * 0.16, 0.06, 0.04], [0.1, 0.065, 0.14]);
    k.ball(g, CHAR, [s * 0.14, 0.06, 0.27], [0.08, 0.06, 0.09]);
    k.ball(g, ORANGE, [s * 0.3, 0.34, 0.12], [0.07, 0.13, 0.08], { rot: [0, 0, -s * 0.4] });
  }

  const head = k.group(g, 'head', [0, 0.8, 0.04]);
  const skull: V3 = [0.45, 0.36, 0.37];
  k.ball(head, ORANGE, [0, 0, 0], skull);
  const face = { parent: head, radii: [0.34, 0.22, 0.3] as V3, center: [0, -0.13, 0.1] as V3 };
  k.ball(head, CREAM, face.center, face.radii);
  for (const s of [-1, 1]) k.cone(head, CREAM, [s * 0.36, -0.12, 0.06], 0.08, 0.17, { rot: [0, 0, s * -1.35] });
  k.ball(head, CHAR, [0, -0.07, 0.39], [0.055, 0.04, 0.04]);
  k.eyes({ parent: head, radii: skull }, 0.17, 0.07, 0.085);
  k.cheeks(face, 0.25, 0.02, 0.055);
  k.smile(face, 0, -0.07, 0.15);
  for (const s of [-1, 1]) {
    const ear = k.group(head, s < 0 ? 'earL' : 'earR', [s * 0.27, 0.26, -0.02], [0, 0, -s * 0.3]);
    k.cone(ear, ORANGE, [0, 0, 0], 0.15, 0.27);
    k.cone(ear, CHAR, [0, 0, 0.06], 0.085, 0.18);
    k.drop(ear, YELLOW, [0, 0.24, 0], 0.07, 0.2, { name: s < 0 ? 'flameEarL' : 'flameEarR', extra: glow(YELLOW, 0.3) });
  }

  const tail = k.group(g, 'tail', [0, 0.26, -0.26]);
  k.ball(tail, ORANGE, [0, 0.08, -0.1], [0.15, 0.17, 0.2]);
  k.ball(tail, ORANGE, [0, 0.28, -0.2], [0.2, 0.24, 0.2]);
  k.ball(tail, CREAM, [0, 0.4, -0.22], [0.13, 0.12, 0.13]);
  flame(k, tail, 'flameTail', [0, 0.46, -0.22], 0.7, true);
  return g;
}

/** Bonfang: kindlet grown into a lean, proud wolf with a fire mane and a big flame tail. */
export function bonfang(k: Kit): THREE.Group {
  const g = new THREE.Group();
  const chest = { parent: g, radii: [0.4, 0.42, 0.44] as V3, center: [0, 0.88, 0.2] as V3 };
  k.ball(g, CHAR, chest.center, chest.radii);
  const rump = { parent: g, radii: [0.36, 0.35, 0.44] as V3, center: [0, 0.82, -0.38] as V3 };
  k.ball(g, CHAR, rump.center, rump.radii);
  k.ball(g, CHAR, [0, 0.8, -0.08], [0.36, 0.35, 0.4]);
  k.ball(g, CREAM, [0, 0.76, 0.54], [0.22, 0.29, 0.13]);
  gem(k, g, [0, 0.8, 0.68], 1.3);
  for (const [x, y, z] of [[0.35, 0.4, 0.2], [0.4, 0.2, -0.1]]) {
    for (const s of [-1, 1]) k.decal(chest, ORANGE, s * x, y, [0.11, 0.045, 0.03], z);
  }
  for (const s of [-1, 1]) {
    k.decal(rump, ORANGE, s * 0.4, 0.25, [0.14, 0.05, 0.03], -0.1);
    k.decal(rump, ORANGE, s * 0.4, 0.05, [0.12, 0.045, 0.03], -0.1);
    k.bar(g, CHAR, [s * 0.22, 0.72, 0.3], [s * 0.21, 0.4, 0.35], 0.14, 0.1);
    k.bar(g, CHAR, [s * 0.21, 0.4, 0.35], [s * 0.2, 0.12, 0.42], 0.1, 0.085);
    k.ball(g, ORANGE, [s * 0.2, 0.07, 0.48], [0.11, 0.075, 0.15]);
    k.ball(g, CHAR, [s * 0.3, 0.68, -0.45], [0.17, 0.27, 0.27]);
    k.bar(g, CHAR, [s * 0.27, 0.5, -0.5], [s * 0.23, 0.12, -0.42], 0.12, 0.085);
    k.ball(g, ORANGE, [s * 0.23, 0.07, -0.34], [0.11, 0.075, 0.15]);
  }
  k.limb(g, CHAR, [[0, 0.95, 0.3], [0, 1.08, 0.45]], 0.24, 0.22);

  // a collar of flames around the neck
  const n = 10;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const back = Math.sin(a) < 0;
    const color = i % 2 ? YELLOW : ORANGE;
    k.drop(g, color, [Math.cos(a) * 0.2, 1.02, 0.4 + Math.sin(a) * 0.2], back ? 0.15 : 0.13, back ? 0.5 : 0.4, {
      name: `flameMane${i}`,
      quat: aim(Math.cos(a), back ? 0.9 : 0.6, Math.sin(a)),
      extra: glow(color, 0.35),
    });
  }

  const head = k.group(g, 'head', [0, 1.3, 0.58]);
  const skull: V3 = [0.4, 0.34, 0.38];
  k.ball(head, CHAR, [0, 0, 0], skull);
  const muzzle = { parent: head, radii: [0.15, 0.12, 0.24] as V3, center: [0, -0.09, 0.27] as V3 };
  k.ball(head, CREAM, muzzle.center, muzzle.radii);
  k.ball(head, CHAR, [0, -0.03, 0.5], [0.06, 0.05, 0.05]);
  k.decal({ parent: head, radii: skull }, ORANGE, 0, 0.2, [0.09, 0.06, 0.03], 0.2);
  k.eyes({ parent: head, radii: skull }, 0.16, 0.06, 0.075);
  k.cheeks({ parent: head, radii: skull }, 0.26, -0.04, 0.05);
  k.smile(muzzle, 0, -0.04, 0.15);
  for (const s of [-1, 1]) {
    const ear = k.group(head, s < 0 ? 'earL' : 'earR', [s * 0.2, 0.22, -0.06], [0, 0, -s * 0.3]);
    k.cone(ear, CHAR, [0, 0, 0], 0.12, 0.3);
    k.cone(ear, ORANGE, [0, 0, 0.05], 0.07, 0.2);
    k.drop(ear, YELLOW, [0, 0.27, 0], 0.07, 0.2, { name: s < 0 ? 'flameEarL' : 'flameEarR', extra: glow(YELLOW, 0.3) });
  }

  const tail = k.group(g, 'tail', [0, 0.85, -0.7]);
  k.limb(tail, CHAR, [[0, 0, 0], [0, 0.12, -0.25], [0, 0.3, -0.4]], 0.11, 0.16);
  k.ball(tail, ORANGE, [0, 0.33, -0.43], [0.15, 0.12, 0.15]);
  flame(k, tail, 'flameTail', [0, 0.38, -0.44], 1.1, true);
  return g;
}

/** Lanterlo: a floating lantern spirit with a live flame in a gold cage, a handle and ribbons. */
export function lanterlo(k: Kit): THREE.Group {
  const g = new THREE.Group();
  const GOLD = 0xf2c740;
  const PURPLE = 0xb989e6;
  const RIBBON = 0xc269d6;
  const CY = 0.95;
  const lamp = k.group(g, 'lamp', [0, CY, 0]);
  const profile = [[0, -0.5], [0.3, -0.48], [0.5, -0.32], [0.57, 0], [0.5, 0.34], [0.3, 0.5], [0, 0.54]].map(([x, y]) => new THREE.Vector2(x, y));
  k.add(lamp, k.geometry('glass', () => new THREE.LatheGeometry(profile, 10)), PURPLE, [0, 0, 0], {
    extra: { transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide },
  });
  for (const [y, r] of [[-0.32, 0.51], [0, 0.585], [0.34, 0.51]]) k.torus(lamp, GOLD, [0, y, 0], r, 0.025, Math.PI * 2, { rot: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 6; i++) k.torus(lamp, GOLD, [0, 0, 0], 1, 0.045, Math.PI, { rot: [0, (i * Math.PI) / 3, -Math.PI / 2], scale: [0.55, 0.6, 0.6], seg: 10 });

  // the flame
  const core = k.group(lamp, 'flameCore', [0, -0.34, 0]);
  k.drop(core, ORANGE, [0, 0, 0], 0.26, 0.66, { extra: glow(ORANGE, 0), seg: 8 });
  k.drop(core, YELLOW, [0, 0.0, 0.03], 0.17, 0.46, { extra: glow(YELLOW, 0), seg: 8, name: 'flameInner' });

  // the face on the glass
  const glass = { parent: lamp, radii: [0.57, 0.52, 0.57] as V3 };
  k.eyes(glass, 0.2, 0.1, 0.085);
  k.cheeks(glass, 0.34, 0.0, 0.06);
  k.smile(glass, 0, -0.02, 0.18);

  // cap, handle and base
  k.cyl(g, GOLD, [0, CY + 0.52, 0], 0.26, 0.34, 0.1);
  k.cone(g, GOLD, [0, CY + 0.55, 0], 0.3, 0.2);
  k.torus(g, GOLD, [0, CY + 0.88, 0], 0.17, 0.032, Math.PI * 2, { seg: 10 });
  k.cone(g, GOLD, [0, CY - 0.5, 0], 0.3, 0.17, { rot: [Math.PI, 0, 0] });
  k.ball(g, GOLD, [0, CY - 0.7, 0], 0.06, { seg: 6 });

  // ribbon tendrils
  [-0.2, -0.07, 0.07, 0.2].forEach((x, i) => {
    const s = i % 2 ? 1 : -1;
    const t = k.group(g, `tendril${i}`, [x, CY - 0.52, (i % 2 ? 0.07 : -0.07)]);
    k.ball(t, RIBBON, [0, -0.1, 0], [0.05, 0.11, 0.014], { rot: [0, 0, s * 0.12] });
    k.ball(t, RIBBON, [s * 0.03, -0.25, 0], [0.045, 0.1, 0.014], { rot: [0, 0, -s * 0.15] });
    k.ball(t, GOLD, [s * 0.03, -0.35, 0], 0.035, { seg: 6 });
  });
  g.scale.setScalar(0.9);
  g.userData.float = 0.07;
  return g;
}

const FLINT = 0x6f7690;
const FLINT_LIGHT = 0xa9b0c4;
const SPARK = 0xffe066;

/** A chipped flint: a four-sided shard with its base at `pos`, pointing along `dir`. */
function shard(k: Kit, parent: THREE.Object3D, color: number, pos: V3, radius: number, height: number, dir: V3): void {
  k.cone(parent, color, pos, radius, height, { seg: 4, quat: aim(...dir) });
}

/** A struck spark in the air. Named flame* so it flickers. */
function spark(k: Kit, parent: THREE.Object3D, name: string, pos: V3, size: number): void {
  const holder = k.group(parent, name, pos);
  k.add(holder, k.geometry('spark', () => new THREE.OctahedronGeometry(1, 0)), SPARK, [0, 0, 0], {
    scale: [size, size * 1.8, size], extra: glow(SPARK, 0.2),
  });
}

/** Flintling: a squat digger with big claws and a back of flint stones that strike sparks. */
export function flintling(k: Kit): THREE.Group {
  const g = new THREE.Group();
  k.ball(g, ORANGE, [0, 0.46, -0.08], [0.52, 0.42, 0.5]);
  k.ball(g, CREAM, [0, 0.36, 0.14], [0.38, 0.28, 0.34]);
  for (const s of [-1, 1]) {
    k.ball(g, CHAR, [s * 0.34, 0.09, -0.3], [0.14, 0.09, 0.17]);
    k.ball(g, CHAR, [s * 0.48, 0.15, 0.3], [0.19, 0.14, 0.17]);
    for (const j of [-1, 0, 1]) k.cone(g, CREAM, [s * 0.48 + j * 0.1, 0.12, 0.43], 0.045, 0.2, { quat: aim(j * 0.15, -0.35, 1) });
  }

  const head = k.group(g, 'head', [0, 0.68, 0.28]);
  const skull: V3 = [0.36, 0.3, 0.3];
  const surf = { parent: head, radii: skull };
  k.ball(head, ORANGE, [0, 0, 0], skull);
  const snout = { parent: head, radii: [0.17, 0.12, 0.16] as V3, center: [0, -0.09, 0.25] as V3 };
  k.ball(head, CREAM, snout.center, snout.radii);
  k.ball(head, CHAR, [0, -0.03, 0.41], [0.075, 0.055, 0.05]);
  k.eyes(surf, 0.17, 0.08, 0.085);
  k.cheeks(surf, 0.27, -0.05, 0.055);
  k.smile(snout, 0, -0.05, 0.12);
  for (const s of [-1, 1]) k.ball(head, CHAR, [s * 0.31, 0.19, -0.08], 0.1, { name: s < 0 ? 'earL' : 'earR' });

  shard(k, g, FLINT, [0, 0.78, -0.2], 0.2, 0.52, [0, 1, -0.2]);
  for (const s of [-1, 1]) {
    shard(k, g, FLINT_LIGHT, [s * 0.27, 0.72, -0.14], 0.16, 0.4, [s * 0.7, 1, -0.1]);
    shard(k, g, FLINT, [s * 0.18, 0.64, -0.42], 0.16, 0.36, [s * 0.4, 0.8, -0.8]);
  }
  spark(k, g, 'flameSpark0', [0.12, 1.4, -0.3], 0.07);
  spark(k, g, 'flameSpark1', [-0.58, 1.12, -0.16], 0.055);
  spark(k, g, 'flameSpark2', [0.6, 1.02, -0.18], 0.045);

  const tail = k.group(g, 'tail', [0, 0.34, -0.54]);
  k.limb(tail, ORANGE, [[0, 0, 0], [0, 0.04, -0.18]], 0.1, 0.07);
  shard(k, tail, FLINT_LIGHT, [0, 0.04, -0.2], 0.1, 0.24, [0, 0.4, -1]);
  g.scale.setScalar(0.9);
  return g;
}

/** Flintmail: flintling grown upright and armoured, with layered stone plates, huge claws and a crest of flints. */
export function flintmail(k: Kit): THREE.Group {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    k.bar(g, CHAR, [s * 0.3, 0.6, -0.04], [s * 0.34, 0.14, 0.04], 0.2, 0.17);
    k.ball(g, CHAR, [s * 0.36, 0.11, 0.14], [0.23, 0.11, 0.28]);
  }
  k.ball(g, ORANGE, [0, 0.86, 0], [0.56, 0.56, 0.48]);
  k.ball(g, FLINT, [0, 0.96, -0.24], [0.66, 0.62, 0.46]);
  // overlapping plates down the front
  for (const [y, z, w] of [[0.99, 0.35, 0.38], [0.8, 0.38, 0.35], [0.61, 0.33, 0.3]]) k.ball(g, FLINT_LIGHT, [0, y, z], [w, 0.12, 0.16]);
  shard(k, g, FLINT, [0, 1.5, -0.3], 0.18, 0.44, [0, 1, -0.35]);
  shard(k, g, FLINT, [0, 1.18, -0.64], 0.18, 0.38, [0, 0.5, -1]);
  shard(k, g, FLINT, [0, 0.8, -0.66], 0.16, 0.32, [0, 0, -1]);

  for (const s of [-1, 1]) {
    shard(k, g, FLINT_LIGHT, [s * 0.34, 1.42, -0.3], 0.16, 0.4, [s * 0.7, 1, -0.3]);
    shard(k, g, FLINT, [s * 0.58, 1.08, -0.32], 0.16, 0.38, [s, 0.4, -0.4]);
    k.add(g, k.geometry('pauldron', () => new THREE.IcosahedronGeometry(1, 0)), FLINT_LIGHT, [s * 0.58, 1.15, 0.04], { scale: [0.26, 0.22, 0.27] });
    k.bar(g, ORANGE, [s * 0.56, 1.06, 0.06], [s * 0.78, 0.62, 0.22], 0.15, 0.13);
    k.ball(g, CHAR, [s * 0.82, 0.52, 0.28], [0.22, 0.19, 0.21]);
    for (const j of [-1, 0, 1]) k.cone(g, CREAM, [s * 0.82 + j * 0.12, 0.46, 0.43], 0.06, 0.3, { quat: aim(j * 0.2, -0.7, 0.7) });
  }

  const head = k.group(g, 'head', [0, 1.44, 0.22]);
  const skull: V3 = [0.34, 0.3, 0.3];
  const surf = { parent: head, radii: skull };
  k.ball(head, ORANGE, [0, 0, 0], skull);
  k.ball(head, FLINT, [0, 0.17, -0.05], [0.35, 0.18, 0.3]); // a stone cap
  shard(k, head, FLINT_LIGHT, [0, 0.27, 0.08], 0.09, 0.26, [0, 1, 0.45]);
  const snout = { parent: head, radii: [0.18, 0.12, 0.15] as V3, center: [0, -0.11, 0.25] as V3 };
  k.ball(head, CREAM, snout.center, snout.radii);
  k.ball(head, CHAR, [0, -0.06, 0.4], [0.075, 0.055, 0.05]);
  k.eyes(surf, 0.16, 0.02, 0.075);
  k.cheeks(surf, 0.26, -0.09, 0.05);
  k.smile(snout, 0, -0.05, 0.13);

  spark(k, g, 'flameSpark0', [0.24, 1.94, -0.36], 0.07);
  spark(k, g, 'flameSpark1', [-0.72, 1.6, -0.34], 0.065);
  spark(k, g, 'flameSpark2', [0.92, 1.34, -0.34], 0.05);
  spark(k, g, 'flameSpark3', [-0.34, 1.86, -0.4], 0.045);

  const tail = k.group(g, 'tail', [0, 0.5, -0.52]);
  k.limb(tail, ORANGE, [[0, 0, 0], [0, -0.16, -0.3]], 0.17, 0.1);
  k.add(tail, k.geometry('club', () => new THREE.DodecahedronGeometry(1, 0)), FLINT, [0, -0.18, -0.42], { scale: [0.2, 0.18, 0.2] });
  g.scale.setScalar(0.92);
  return g;
}
