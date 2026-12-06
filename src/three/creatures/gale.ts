import * as THREE from 'three';
import { TYPE_COLOR } from '../../art/palette';
import { Kit, aim, type V3 } from './parts';

const SKY = TYPE_COLOR.gale.base;
const SKY_DARK = 0x62c0e0;
const FLUFF = 0xf7fbff;
const BEAK = 0xffb02e;
const GOLD = 0xf2c740;
const LEG = 0xe6bd66;

/** Pipwing: a small round fluffy bird, sky blue and white, with big wings, a tiny beak and a head tuft. */
export function pipwing(k: Kit): THREE.Group {
  const g = new THREE.Group();
  k.ball(g, SKY, [0, 0.5, -0.04], [0.46, 0.44, 0.44]);
  k.ball(g, FLUFF, [0, 0.44, 0.2], [0.32, 0.32, 0.26]);
  for (const s of [-1, 1]) {
    k.bar(g, BEAK, [s * 0.14, 0.1, 0.12], [s * 0.14, 0.04, 0.14], 0.025, 0.03);
    k.ball(g, BEAK, [s * 0.14, 0.025, 0.2], [0.08, 0.03, 0.11]);
    const wing = k.group(g, s < 0 ? 'wingL' : 'wingR', [s * 0.4, 0.62, -0.02]);
    k.ball(wing, SKY_DARK, [s * 0.2, -0.1, 0], [0.34, 0.08, 0.23], { rot: [0, 0, -s * 0.45] });
    k.ball(wing, FLUFF, [s * 0.42, -0.24, 0.0], [0.12, 0.05, 0.15], { rot: [0, 0, -s * 0.45] });
  }
  const tail = k.group(g, 'tail', [0, 0.42, -0.38]);
  for (const a of [-0.35, 0, 0.35]) k.cone(tail, a ? FLUFF : SKY_DARK, [0, 0, 0], 0.07, 0.26, { rot: [-1.9, a, 0] });

  const head = k.group(g, 'head', [0, 0.98, 0.06]);
  const skull: V3 = [0.44, 0.38, 0.38];
  k.ball(head, SKY, [0, 0, 0], skull);
  const face = { parent: head, radii: [0.3, 0.2, 0.26] as V3, center: [0, -0.1, 0.14] as V3 };
  k.ball(head, FLUFF, face.center, face.radii);
  k.cone(head, BEAK, [0, -0.06, 0.37], 0.07, 0.15, { rot: [Math.PI / 2, 0, 0] });
  k.eyes({ parent: head, radii: skull }, 0.18, 0.05, 0.1);
  k.cheeks({ parent: head, radii: skull }, 0.31, -0.08, 0.06);
  for (const [name, x, tilt, h] of [['crestC', 0, 0, 0.24], ['crestL', -0.08, 0.4, 0.18], ['crestR', 0.08, -0.4, 0.18]] as const) {
    k.cone(head, SKY_DARK, [x, 0.33, -0.02], 0.06, h, { name, rot: [-0.45, 0, tilt] });
  }
  return g;
}

/** Galecrest: pipwing grown tall and elegant, with a long neck, a gold-tipped crest, big wings and long tail feathers. */
export function galecrest(k: Kit): THREE.Group {
  const g = new THREE.Group();
  k.ball(g, FLUFF, [0, 0.74, -0.1], [0.4, 0.36, 0.54], { rot: [-0.3, 0, 0] });
  k.ball(g, FLUFF, [0, 0.84, 0.28], [0.32, 0.34, 0.28]);
  k.ball(g, SKY, [0, 0.93, -0.2], [0.36, 0.15, 0.44], { rot: [-0.3, 0, 0] });
  for (const s of [-1, 1]) {
    k.bar(g, LEG, [s * 0.12, 0.54, 0], [s * 0.12, 0.07, 0.05], 0.045, 0.03);
    k.ball(g, LEG, [s * 0.12, 0.03, 0.12], [0.09, 0.03, 0.15]);
    const wing = k.group(g, s < 0 ? 'wingL' : 'wingR', [s * 0.38, 0.88, -0.05]);
    k.ball(wing, SKY, [s * 0.24, -0.26, -0.02], [0.42, 0.09, 0.36], { rot: [0, 0, -s * 0.9] });
    k.ball(wing, FLUFF, [s * 0.36, -0.44, -0.02], [0.32, 0.07, 0.28], { rot: [0, 0, -s * 1.0] });
    for (const z of [-0.12, 0, 0.12]) k.cone(wing, SKY, [s * 0.5, -0.66, z], 0.06, 0.3, { quat: aim(s * 0.55, -1, 0) });
  }
  k.limb(g, FLUFF, [[0, 0.93, 0.3], [0, 1.2, 0.44], [0, 1.4, 0.42]], 0.13, 0.085);

  k.ball(g, SKY, [0, 1.0, 0.36], [0.2, 0.08, 0.2], { rot: [0.4, 0, 0] });
  const tail = k.group(g, 'tail', [0, 0.78, -0.42]);
  [-2, -1, 0, 1, 2].forEach((i) => {
    const feather = k.group(tail, `tailFeather${i + 2}`, [0, 0, 0], [-0.3, i * 0.26, 0]);
    k.ball(feather, i % 2 ? FLUFF : SKY, [0, 0, -0.34], [0.075, 0.025, 0.36]);
    k.ball(feather, GOLD, [0, 0, -0.7], [0.05, 0.03, 0.045], { seg: 6 });
  });

  const head = k.group(g, 'head', [0, 1.5, 0.42]);
  const skull: V3 = [0.28, 0.25, 0.25];
  k.ball(head, FLUFF, [0, 0, 0], skull);
  k.cone(head, BEAK, [0, -0.05, 0.22], 0.06, 0.28, { rot: [Math.PI / 2, 0, 0] });
  k.eyes({ parent: head, radii: skull }, 0.13, 0.05, 0.075);
  k.cheeks({ parent: head, radii: skull }, 0.21, -0.06, 0.045);
  for (const [name, x, tilt, h] of [['crestC', 0, 0, 0.27], ['crestL', -0.07, 0.45, 0.22], ['crestR', 0.07, -0.45, 0.22]] as const) {
    const crest = k.group(head, name, [x, 0.17, -0.04], [-0.55, 0, tilt]);
    k.cone(crest, SKY, [0, 0, 0], 0.055, h);
    k.cone(crest, GOLD, [0, h, 0], 0.05, 0.08);
  }
  g.scale.setScalar(0.96);
  return g;
}
