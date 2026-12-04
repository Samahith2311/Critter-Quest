import * as Phaser from 'phaser';
import { CREATURE_ART, mirror } from '../art/creatures';
import { createSprite, TITLE_CRITTER } from '../art/sprites';
import { audioRunning, playConfirm, playJingle } from '../audio/sound';
import { input } from '../input';
import { GAME_WIDTH } from '../screen';
import { GAME_TITLE } from '../title';
import { centerText, createFont } from './text';

export class TitleScene extends Phaser.Scene {
  private heard = false;

  constructor() {
    super('title');
  }

  create(): void {
    createFont(this);
    createSprite(this, 'title-critter', TITLE_CRITTER);
    for (const [id, half] of Object.entries(CREATURE_ART)) createSprite(this, `critter-${id}`, mirror(half));

    // One word per line; art.test.ts checks that the title fits.
    GAME_TITLE.toUpperCase().split(' ').forEach((word, i) => centerText(this, 10 + i * 20, word, 2));
    this.add.image(GAME_WIDTH / 2, 74, 'title-critter').setScale(2);
    const prompt = centerText(this, 112, 'PRESS Z OR A');
    this.time.addEvent({ delay: 500, loop: true, callback: () => prompt.setVisible(!prompt.visible) });

    // While audio is locked the jingle waits, and the first press only unlocks it.
    this.heard = audioRunning();
    playJingle();
  }

  update(): void {
    if (!input.takePressed('confirm')) return;
    if (!this.heard) {
      this.heard = true;
      return;
    }
    playConfirm();
    this.scene.start('starter');
  }
}
