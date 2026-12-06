import * as THREE from 'three';
import { TYPE_COLOR } from '../../art/palette';
import { SPECIES } from '../../logic/creature';
import { lambert } from '../people';

/**
 * PLACEHOLDER: one plain blob per species, so the gallery and the game run until the real models are written.
 *
 * Contract for `buildProcedural(id)`: returns a Group with the feet on y = 0, centred on x and z, facing +z (toward the
 * camera in the gallery), about 1.4 to 1.8 units tall. Use `lambert()` (or any material with an `emissive`) so the hit
 * flash works, and name parts so they animate by themselves (see CreatureModel in ../creature.ts).
 */
export function buildProcedural(id: string): THREE.Group {
  const type = TYPE_COLOR[SPECIES[id].type];
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 1), lambert(type.base));
  body.position.y = 0.65;
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), lambert(0x1b1f33));
  eyeL.position.set(-0.2, 0.8, 0.52);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.2;
  group.add(body, eyeL, eyeR);
  return group;
}
