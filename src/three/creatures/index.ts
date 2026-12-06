import * as THREE from 'three';
import { SPECIES } from '../../logic/creature';
import { CreatureModel } from '../creature';
import { buildProcedural } from './models';

export const CREATURE_IDS = Object.keys(SPECIES);

/** `.glb` files found in public/models/, loaded once by `loadModelLibrary`, keyed by creature id. */
const library = new Map<string, THREE.Object3D>();

/**
 * Loads any `<id>.glb` files from public/models/ (the list comes from /models/index.json, made by vite.config.ts), so
 * better models can be dropped in later. A missing or broken file falls back to the generated model.
 */
export async function loadModelLibrary(): Promise<void> {
  let names: string[] = [];
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}models/index.json`);
    const listed: unknown = response.ok ? await response.json() : [];
    names = Array.isArray(listed) ? listed.filter((n): n is string => typeof n === 'string' && n.endsWith('.glb')) : [];
  } catch {
    return;
  }
  const wanted = names.filter((name) => CREATURE_IDS.includes(name.slice(0, -4)));
  if (!wanted.length) return;
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  const loader = new GLTFLoader();
  await Promise.all(wanted.map(async (name) => {
    try {
      const gltf = await loader.loadAsync(`${import.meta.env.BASE_URL}models/${name}`);
      library.set(name.slice(0, -4), gltf.scene);
    } catch {
      /* a broken file falls back to the generated model */
    }
  }));
}

/** Scales and centres a loaded model so it stands on y = 0, about 1.6 units tall, like the generated ones. */
function normalise(source: THREE.Object3D): THREE.Group {
  const clone = source.clone(true);
  clone.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.material) mesh.material = Array.isArray(mesh.material) ? mesh.material.map((m) => m.clone()) : mesh.material.clone();
  });
  const box = new THREE.Box3().setFromObject(clone);
  const size = box.getSize(new THREE.Vector3());
  const scale = 1.6 / Math.max(size.y, 0.001);
  const wrapper = new THREE.Group();
  clone.scale.setScalar(scale);
  clone.position.set(-((box.min.x + box.max.x) / 2) * scale, -box.min.y * scale, -((box.min.z + box.max.z) / 2) * scale);
  wrapper.add(clone);
  return wrapper;
}

/** A ready-to-animate creature: the loaded `.glb` when there is one, otherwise the generated model. */
export function buildCreature(id: string): CreatureModel {
  const loaded = library.get(id);
  return loaded ? new CreatureModel(id, normalise(loaded), false) : new CreatureModel(id, buildProcedural(id));
}

export const hasLoadedModel = (id: string): boolean => library.has(id);
