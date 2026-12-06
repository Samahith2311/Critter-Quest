import * as Phaser from 'phaser';
import { bridge } from '../bridge';
import type { Location } from '../logic/world';

/** Phaser's 'world' stop: the 3D world draws the overworld now, so this only hands over to it. */
export class WorldBridge extends Phaser.Scene {
  constructor() {
    super('world');
  }

  create(where: Partial<Location> & { message?: string }): void {
    bridge.enterWorld(where);
  }
}
