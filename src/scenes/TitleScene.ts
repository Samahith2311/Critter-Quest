import * as Phaser from 'phaser';
import { drawTitleBackdrop } from '../art/tiles';
import { audioRunning, playConfirm, playJingle } from '../audio/sound';
import { input } from '../input';
import { STARTERS } from '../logic/collection';
import { player, resetPlayer } from '../logic/creature';
import { loadGame, readSave, browserStore } from '../logic/save';
import { GAME_TITLE } from '../title';
import { critterKey, pixelTexture } from './art';
import { FONT_LIGHT } from '../art/font';
import { centerText, shadowText } from './text';

export class TitleScene extends Phaser.Scene {
  private heard = false;
  private saved = false; // a valid save exists
  private choosing = false; // picking CONTINUE or NEW GAME
  private cursor = 0;
  private prompt!: Phaser.GameObjects.BitmapText;
  private choices: Phaser.GameObjects.BitmapText[] = [];

  constructor() {
    super('title');
  }

  create(): void {
    pixelTexture(this, 'title-bg', drawTitleBackdrop());
    this.add.image(0, 0, 'title-bg').setOrigin(0);

    // One word per line; art.test.ts checks that the title fits.
    GAME_TITLE.toUpperCase().split(' ').forEach((word, i) => shadowText(this, 8 + i * 20, word, 2));
    STARTERS.forEach((id, i) => this.add.image(8 + i * 48, 60, critterKey(id)).setOrigin(0).setDisplaySize(48, 48));
    this.prompt = centerText(this, 118, 'PRESS Z OR A', 1, FONT_LIGHT);
    this.time.addEvent({ delay: 500, loop: true, callback: () => this.prompt.setVisible(!this.prompt.visible && !this.choosing) });
    this.saved = readSave(browserStore()) !== null;
    this.choosing = false;
    this.cursor = 0;

    // While audio is locked the jingle waits, and the first press only unlocks it.
    this.heard = audioRunning();
    playJingle();
  }

  update(): void {
    if (this.choosing && (input.takePressed('up') || input.takePressed('down'))) {
      this.cursor = 1 - this.cursor;
      this.drawChoices();
    }
    if (!input.takePressed('confirm')) return;
    if (!this.heard) {
      this.heard = true;
      return;
    }
    playConfirm();
    if (this.saved && !this.choosing) {
      this.choosing = true;
      this.prompt.setVisible(false);
      this.drawChoices();
      return;
    }
    const where = this.choosing && this.cursor === 0 ? loadGame(browserStore(), player) : null;
    if (where) {
      this.scene.start('world', where);
    } else {
      resetPlayer();
      this.scene.start('starter');
    }
  }

  private drawChoices(): void {
    this.choices.forEach((text) => text.destroy());
    this.choices = ['CONTINUE', 'NEW GAME'].map((label, i) => centerText(this, 112 + i * 12, `${i === this.cursor ? '>' : ' '}${label}`, 1, FONT_LIGHT));
  }
}
