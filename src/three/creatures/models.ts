import * as THREE from 'three';
import { beckling, brinemaw, brinny, bulwhelk, cataroar, glimbuoy, tidecap } from './brine';
import { bonfang, flintling, flintmail, huffkin, huffurnace, kindlet, lanterlo } from './ember';
import { billowyrm, galecrest, pipwing, swivane, vanemast, whiffet } from './gale';
import { cairngrove, cairnip, crooklume, mosshorn, mossop, rushstilt, sedgit } from './moss';
import { Kit } from './parts';

/**
 * The hand-built, low-poly creatures: simple Three.js shapes, no textures, no downloads.
 *
 * Contract for `buildProcedural(id)`: returns a Group with the feet on y = 0, centred on x and z, facing +z (toward the
 * camera in the gallery), about 1.2 to 2.0 units tall. Materials are `lambert()` ones (or others with an `emissive`) so
 * the hit flash works, and parts are named so they animate by themselves (see CreatureModel in ../creature.ts): the name
 * prefixes tail, wing, ear, flame, sprout, leaf, crest, fin, antler, tendril and head. Left parts sit at negative x.
 * A hovering creature sets `userData.float`.
 */
const BUILDERS: Record<string, (kit: Kit) => THREE.Group> = {
  kindlet, bonfang, brinny, brinemaw, mossop, mosshorn, pipwing, galecrest, lanterlo,
  tidecap, bulwhelk, sedgit, rushstilt, whiffet, billowyrm, flintling, flintmail, glimbuoy,
  huffkin, huffurnace, beckling, cataroar, cairnip, cairngrove, swivane, vanemast, crooklume,
};

/** Stands the model on y = 0 (unless it floats) and centres it on x and z. */
function settle(built: THREE.Group): THREE.Group {
  const outer = new THREE.Group();
  outer.add(built);
  built.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(built, true);
  const float = built.userData.float as number | undefined;
  built.position.set(-(box.min.x + box.max.x) / 2, float === undefined ? -box.min.y : 0.1 - box.min.y, -(box.min.z + box.max.z) / 2);
  if (float !== undefined) outer.userData.float = float;
  return outer;
}

export function buildProcedural(id: string): THREE.Group {
  if (!Object.hasOwn(BUILDERS, id)) throw new Error(`No model for creature "${id}"`);
  return settle(BUILDERS[id](new Kit()));
}
