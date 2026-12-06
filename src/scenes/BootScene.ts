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
    // index.json lists the PNGs in the folder (made by vite.config.ts), so only files that exist are requested.
    const folder = `${import.meta.env.BASE_URL}art/creatures/`;
    this.load.json('creature-art', `${folder}index.json`);
    this.load.once('filecomplete-json-creature-art', (_key: string, _type: string, files: unknown) => {
      const present = new Set(Array.isArray(files) ? files : []);
      for (const id of CREATURE_IDS) {
        for (const view of ['front', 'back'] as const) {
          if (present.has(`${id}-${view}.png`)) this.load.image(critterKey(id, view), `${folder}${id}-${view}.png`);
        }
      }
    });
    this.load.on('loaderror', () => undefined); // a broken picture falls back to the drawn one
  }

  create(): void {
    createFont(this);
    createCreatureTextures(this);
    this.scene.start('title');
  }
}
