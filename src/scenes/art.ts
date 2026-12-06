import type * as Phaser from 'phaser';
import { paintPixels } from '../art/canvas';
import { CREATURE_IDS, drawCreature, type CreatureView } from '../art/creatures';
import type { Pixels } from '../art/pixels';

/** Where a creature's sprite lives in the texture cache. */
export const critterKey = (id: string, view: CreatureView = 'front'): string => `critter-${id}-${view}`;

/** Turns drawn pixels into a texture, unless one with that key is already there. */
export function pixelTexture(scene: Phaser.Scene, key: string, image: Pixels): void {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, image.width, image.height)!;
  paintPixels(texture.context, image);
  texture.refresh();
}

/** Fills in a generated sprite for every creature view that has no PNG loaded from public/art/creatures/. */
export function createCreatureTextures(scene: Phaser.Scene): void {
  for (const id of CREATURE_IDS) {
    for (const view of ['front', 'back'] as const) pixelTexture(scene, critterKey(id, view), drawCreature(id, view));
  }
}
