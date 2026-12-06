import * as THREE from 'three';
import { TYPE_COLOR, shade } from '../../art/palette';
import { INK, Kit, type V3 } from './parts';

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
