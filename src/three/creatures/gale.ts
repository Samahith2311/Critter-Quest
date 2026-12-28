import * as THREE from 'three';
import { TYPE_COLOR } from '../../palette';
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

const CORAL = 0xff8466;
const THROAT = 0x3d6d9c;
const TONGUE = 0xf6a0aa;

/** A windsock's open end, facing +z: a coloured ring round a dark throat with a little tongue. */
function ringMouth(k: Kit, parent: THREE.Object3D, y: number, z: number, radius: number): void {
  k.torus(parent, CORAL, [0, y, z], radius, radius * 0.17, Math.PI * 2, { seg: 16 });
  k.ball(parent, THROAT, [0, y, z - 0.01], [radius * 0.88, radius * 0.88, 0.03], { seg: 14 });
  k.ball(parent, TONGUE, [0, y - radius * 0.46, z + 0.01], [radius * 0.4, radius * 0.2, 0.035]);
}

/** An eye on its own round bump, so it can sit above a mouth that takes up the whole face. */
function eyeBump(k: Kit, parent: THREE.Object3D, name: string, pos: V3, size: number): void {
  const bump = k.group(parent, name, pos);
  k.ball(bump, FLUFF, [0, 0, 0], size);
  k.eye({ parent: bump, radii: [size, size, size] }, 0, 0, size * 0.58);
}

/** Whiffet: a small living windsock, ring mouth first, trailing ribbons, with a bead swinging under it. */
export function whiffet(k: Kit): THREE.Group {
  const g = new THREE.Group();
  const CY = 0.78;
  // bands of the sock, each narrower than the one in front
  for (const [color, z, front, back, length] of [[SKY, 0.12, 0.5, 0.42, 0.3], [FLUFF, -0.17, 0.42, 0.31, 0.28], [SKY, -0.45, 0.31, 0.19, 0.28], [FLUFF, -0.69, 0.19, 0.1, 0.2]]) {
    k.cyl(g, color, [0, CY, z], front, back, length, { rot: [Math.PI / 2, 0, 0], seg: 12 });
  }
  ringMouth(k, g, CY, 0.28, 0.44);
  for (const s of [-1, 1]) {
    eyeBump(k, g, s < 0 ? 'earL' : 'earR', [s * 0.25, CY + 0.51, 0.18], 0.21);
    k.ball(g, TONGUE, [s * 0.44, CY - 0.08, 0.35], [0.085, 0.06, 0.035]); // cheeks
    const fin = k.group(g, s < 0 ? 'finL' : 'finR', [s * 0.42, CY, -0.05]);
    k.ball(fin, FLUFF, [s * 0.17, -0.03, 0], [0.2, 0.04, 0.1], { rot: [0, 0, -s * 0.25] });
  }
  const bridle = k.group(g, 'tendril', [0, 0.2, 0.32]);
  for (const s of [-1, 1]) k.bar(bridle, SKY_DARK, [s * 0.3, 0.19, 0], [0, -0.1, 0.02], 0.014, 0.014);
  k.ball(bridle, CORAL, [0, -0.13, 0.02], 0.075, { seg: 7 });

  const tail = k.group(g, 'tail', [0, CY, -0.78]);
  for (const [dx, dy, color] of [[-0.62, -0.24, CORAL], [0, 0.4, FLUFF], [0.62, -0.24, CORAL]]) {
    for (let i = 1; i <= 3; i++) {
      k.ball(tail, color, [(dx * i) / 3, (dy * i) / 3 + (i % 2 ? 0.05 : -0.03), -i * 0.13], [0.11, 0.035, 0.12], { seg: 6 });
    }
  }
  g.scale.setScalar(0.92);
  g.userData.float = 0.08;
  return g;
}

const COPPER = 0xc9794a;
const COPPER_DARK = 0x8f5233;
const VERDIGRIS = 0x67bfa6;

/** A flat arrow lying along -z: a rod and a broad thin head, as on a weathervane. */
function arrow(k: Kit, parent: THREE.Object3D, length: number, size: number): void {
  k.bar(parent, COPPER, [0, 0, 0], [0, 0, -length], 0.035, 0.03);
  k.cone(parent, COPPER, [0, 0, -length], size, size * 1.5, { rot: [-Math.PI / 2, 0, 0], scale: [0.2, 1, 1], seg: 4 });
}

/** A copper seam running over a round part from front to back, where its two pressed halves meet. */
function seam(k: Kit, parent: THREE.Object3D, pos: V3, [, ry, rz]: V3): void {
  k.torus(parent, COPPER, pos, 1, 0.07, Math.PI * 2, { rot: [0, Math.PI / 2, 0], scale: [rz, ry, 0.35], seg: 14 });
}

/** A copper breastplate with an eight-pointed gold compass rose on it. */
function breastplate(k: Kit, parent: THREE.Object3D, [x, y, z]: V3, [rx, ry, rz]: V3): void {
  k.ball(parent, COPPER, [x, y, z], [rx, ry, rz]);
  for (let i = 0; i < 4; i++) {
    k.ball(parent, GOLD, [x, y, z + rz], [0.035, ry * (i % 2 ? 0.52 : 0.68), 0.03], { rot: [0, 0, (i * Math.PI) / 4], seg: 4 });
  }
}

/** Swivane: a weathervane bird of blue enamel and copper, balanced on one pole leg with a compass cross and an arrow tail. */
export function swivane(k: Kit): THREE.Group {
  const g = new THREE.Group();
  // one foot, one leg, and the four compass arms
  k.cyl(g, COPPER_DARK, [0, 0.05, 0], 0.2, 0.27, 0.1);
  k.ball(g, VERDIGRIS, [0, 0.11, 0], [0.15, 0.06, 0.15], { seg: 7 });
  k.bar(g, COPPER, [0, 0.1, 0], [0, 0.66, 0], 0.05, 0.045);
  k.bar(g, COPPER_DARK, [-0.36, 0.36, 0], [0.36, 0.36, 0], 0.025, 0.025);
  k.bar(g, COPPER_DARK, [0, 0.36, -0.36], [0, 0.36, 0.36], 0.025, 0.025);
  for (const [x, z] of [[-0.38, 0], [0.38, 0], [0, -0.38], [0, 0.38]]) k.ball(g, GOLD, [x, 0.36, z], 0.065, { seg: 6 });

  k.ball(g, SKY, [0, 0.82, -0.04], [0.33, 0.27, 0.4]);
  seam(k, g, [0, 0.82, -0.04], [0.33, 0.27, 0.4]);
  breastplate(k, g, [0, 0.78, 0.12], [0.22, 0.19, 0.27]);
  for (const s of [-1, 1]) {
    // cut from sheet metal: three thin blades to a wing, held out from the body
    const wing = k.group(g, s < 0 ? 'wingL' : 'wingR', [s * 0.3, 0.9, -0.04]);
    for (const [i, color] of [[0, SKY_DARK], [1, FLUFF], [2, VERDIGRIS]]) {
      k.cone(wing, color, [0, 0.02 - i * 0.08, -i * 0.04], 0.09, 0.36 - i * 0.07, { quat: aim(s, 0.35 - i * 0.3, -0.5), scale: [1, 1, 0.25], seg: 4 });
    }
    k.ball(wing, GOLD, [0, 0, 0.02], 0.05, { seg: 6 });
  }
  const tail = k.group(g, 'tail', [0, 0.86, -0.38], [0.18, 0, 0]);
  arrow(k, tail, 0.3, 0.23);

  const head = k.group(g, 'head', [0, 1.2, 0.12]);
  const skull: V3 = [0.37, 0.32, 0.33];
  const face = { parent: head, radii: skull };
  k.ball(head, SKY, [0, 0, 0], skull);
  seam(k, head, [0, 0, 0], skull);
  k.cone(head, COPPER, [0, -0.04, 0.3], 0.075, 0.2, { rot: [Math.PI / 2, 0, 0], seg: 4 });
  k.eyes(face, 0.17, 0.06, 0.095);
  k.cheeks(face, 0.28, -0.07, 0.055);
  // a comb of flat copper points
  for (const [name, z, h, tilt] of [['crestA', 0.12, 0.17, 0.25], ['crestB', -0.02, 0.22, -0.1], ['crestC', -0.16, 0.17, -0.5]] as const) {
    k.cone(head, COPPER, [0, 0.27 - Math.abs(z) * 0.3, z], 0.1, h, { name, rot: [tilt, 0, 0], scale: [0.3, 1, 1], seg: 4 });
  }
  return g;
}

/** Vanemast: swivane grown into a tall mast on three struts, with two wheels of turning vanes, sail wings and a long double arrow. */
export function vanemast(k: Kit): THREE.Group {
  const g = new THREE.Group();
  for (const a of [0, 2.1, -2.1]) {
    const [x, z] = [Math.sin(a) * 0.4, Math.cos(a) * 0.4];
    k.bar(g, COPPER_DARK, [0, 0.36, 0], [x, 0.05, z], 0.05, 0.045);
    k.ball(g, VERDIGRIS, [x, 0.045, z], [0.1, 0.045, 0.1], { seg: 7 });
  }
  k.bar(g, COPPER, [0, 0.24, 0], [0, 1.3, 0], 0.075, 0.06);
  // two wheels of vanes, the lower one wider
  for (const [tier, y, reach, size] of [[0, 0.46, 0.5, 0.19], [1, 0.8, 0.36, 0.15]]) {
    const wheel = k.group(g, `finWheel${tier}`, [0, y, 0], [0, tier * 0.785 + 0.4, 0]);
    k.ball(wheel, GOLD, [0, 0, 0], 0.11, { seg: 7 });
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const [x, z] = [Math.sin(a), Math.cos(a)];
      k.bar(wheel, COPPER_DARK, [0, 0, 0], [x * reach, 0, z * reach], 0.026, 0.022);
      k.ball(wheel, i % 2 ? FLUFF : SKY, [x * reach, 0, z * reach], [size, size * 0.8, 0.03], { rot: [0, a + Math.PI / 2, 0.35], seg: 7 });
    }
  }

  k.ball(g, SKY, [0, 1.2, -0.06], [0.28, 0.26, 0.38]);
  seam(k, g, [0, 1.2, -0.06], [0.28, 0.26, 0.38]);
  breastplate(k, g, [0, 1.17, 0.1], [0.2, 0.19, 0.25]);
  for (const s of [-1, 1]) {
    // sails on a yard, longest at the top
    const wing = k.group(g, s < 0 ? 'wingL' : 'wingR', [s * 0.22, 1.32, -0.06]);
    k.bar(wing, COPPER, [0, 0, 0], [s * 0.72, 0.2, -0.04], 0.035, 0.02);
    for (const [i, color] of [[0, FLUFF], [1, SKY], [2, FLUFF], [3, SKY_DARK]]) {
      const x = 0.12 + i * 0.17;
      k.cone(wing, color, [s * x, x * 0.28, -0.03], 0.13, 0.34 + i * 0.05, { rot: [Math.PI, 0, s * 0.18], scale: [1, 1, 0.22], seg: 5 });
    }
  }
  const tail = k.group(g, 'tail', [0, 1.22, -0.38], [0.22, 0, 0]);
  arrow(k, tail, 0.42, 0.24);
  k.cone(tail, VERDIGRIS, [0, 0, -0.14], 0.15, 0.22, { rot: [-Math.PI / 2, 0, 0], scale: [0.2, 1, 1], seg: 4 });

  const head = k.group(g, 'head', [0, 1.6, 0.12]);
  const skull: V3 = [0.31, 0.27, 0.28];
  const face = { parent: head, radii: skull };
  k.ball(head, SKY, [0, 0, 0], skull);
  seam(k, head, [0, 0, 0], skull);
  k.cone(head, COPPER, [0, -0.03, 0.25], 0.07, 0.26, { rot: [Math.PI / 2, 0, 0], seg: 4 });
  k.eyes(face, 0.14, 0.05, 0.08);
  k.cheeks(face, 0.23, -0.06, 0.045);
  for (const [name, z, h, tilt] of [['crestA', 0.12, 0.22, 0.2], ['crestB', 0, 0.3, -0.15], ['crestC', -0.13, 0.26, -0.5], ['crestD', -0.22, 0.2, -0.9]] as const) {
    k.cone(head, name === 'crestB' ? GOLD : COPPER, [0, 0.23 - Math.abs(z) * 0.35, z], 0.095, h, { name, rot: [tilt, 0, 0], scale: [0.3, 1, 1], seg: 4 });
  }
  g.scale.setScalar(0.94);
  return g;
}

/** Billowyrm: whiffet grown into a long wyrm that ripples in an S, with sails, horns and streaming ribbons. */
export function billowyrm(k: Kit): THREE.Group {
  const g = new THREE.Group();
  const spine = new THREE.CatmullRomCurve3([
    [0.9, 0.46, -0.62], [0.5, 0.2, -0.48], [-0.1, 0.22, -0.36], [-0.56, 0.5, -0.3],
    [-0.42, 0.88, -0.22], [0.04, 1.02, -0.18], [0.15, 1.28, -0.12], [0, 1.46, -0.07],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const path = spine.getSpacedPoints(14).map((p): V3 => [p.x, p.y, p.z]);
  const width = (i: number): number => 0.09 + i * 0.017;
  // a tapering body in bands, two stretches to a colour
  path.slice(1).forEach((to, i) => {
    const color = Math.floor(i / 2) % 2 ? FLUFF : SKY;
    k.bar(g, color, path[i], to, width(i), width(i + 1));
    k.ball(g, color, to, width(i + 1) * 0.94, { seg: 8 }); // a touch narrow, so the joints do not show as lumps
  });

  const head = k.group(g, 'head', [0, 1.5, 0.16]);
  k.cyl(head, SKY, [0, 0, 0], 0.42, 0.3, 0.34, { rot: [Math.PI / 2, 0, 0], seg: 12 });
  ringMouth(k, head, 0, 0.18, 0.42);
  for (const s of [-1, 1]) {
    k.cone(head, FLUFF, [s * 0.16, 0.34, 0.2], 0.045, 0.14, { rot: [Math.PI, 0, 0] }); // fangs
    eyeBump(k, head, s < 0 ? 'earL' : 'earR', [s * 0.23, 0.42, 0.06], 0.15);
    k.cone(head, CORAL, [s * 0.34, 0.26, -0.08], 0.075, 0.34, { quat: aim(s * 0.9, 0.7, -0.4) });
    const whisker = k.group(head, s < 0 ? 'tendrilL' : 'tendrilR', [s * 0.46, -0.06, 0.14]);
    k.bar(whisker, FLUFF, [0, 0, 0], [s * 0.26, -0.1, -0.04], 0.035, 0.022);
    k.bar(whisker, FLUFF, [s * 0.26, -0.1, -0.04], [s * 0.38, -0.34, -0.1], 0.022, 0.008);

    const wing = k.group(g, s < 0 ? 'wingL' : 'wingR', [s * 0.24, 1.0, -0.2]);
    k.cone(wing, FLUFF, [0, 0, 0], 0.23, 0.72, { quat: aim(s, 0.3, -0.2), scale: [1, 1, 0.18] });
    k.cone(wing, CORAL, [0, -0.06, 0.02], 0.14, 0.52, { quat: aim(s, -0.15, -0.2), scale: [1, 1, 0.18] });
  }
  const crest = k.group(head, 'crest', [0, 0.38, -0.12]);
  k.cone(crest, SKY_DARK, [0, 0, 0], 0.12, 0.3, { rot: [-0.7, 0, 0], scale: [0.3, 1, 1] });

  const tail = k.group(g, 'tail', path[0]);
  for (const [dx, dy, color] of [[0.34, 0.36, CORAL], [0.44, 0.04, FLUFF], [0.3, -0.26, CORAL]]) {
    for (let i = 1; i <= 3; i++) {
      k.ball(tail, color, [(dx * i) / 3, (dy * i) / 3 + (i % 2 ? 0.04 : -0.03), -i * 0.06], [0.11, 0.04, 0.07], { seg: 6 });
    }
  }
  g.scale.setScalar(0.94);
  g.userData.float = 0.08;
  return g;
}
