import * as Phaser from 'phaser';
import { CREATURE_IDS } from '../art/creatures';
import { critterKey, createCreatureTextures } from './art';
import { createFont } from './text';

/**
 * Loads creature pictures from public/art/creatures/<id>-front.png and <id>-back.png when those files exist,
 * and draws any that are missing, so better art can be dropped in later without touching code.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  preload(): void {
    this.load.on('loaderror', () => undefined); // a missing file is normal: the generated art is used
    const folder = `${import.meta.env.BASE_URL}art/creatures/`;
    for (const id of CREATURE_IDS) {
      for (const view of ['front', 'back'] as const) this.load.image(critterKey(id, view), `${folder}${id}-${view}.png`);
    }
  }

  create(): void {
    createFont(this);
    createCreatureTextures(this);
    this.scene.start('title');
  }
}
