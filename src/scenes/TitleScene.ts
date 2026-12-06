import * as Phaser from 'phaser';
import { CREATURE_ART, mirror } from '../art/creatures';
import { createSprite, TITLE_CRITTER } from '../art/sprites';
import { audioRunning, playConfirm, playJingle } from '../audio/sound';
import { input } from '../input';
import { player, resetPlayer } from '../logic/creature';
import { loadGame, readSave, browserStore } from '../logic/save';
import { GAME_WIDTH } from '../screen';
import { GAME_TITLE } from '../title';
import { centerText, createFont } from './text';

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
    createFont(this);
    createSprite(this, 'title-critter', TITLE_CRITTER);
    for (const [id, half] of Object.entries(CREATURE_ART)) createSprite(this, `critter-${id}`, mirror(half));

    // One word per line; art.test.ts checks that the title fits.
    GAME_TITLE.toUpperCase().split(' ').forEach((word, i) => centerText(this, 10 + i * 20, word, 2));
    this.add.image(GAME_WIDTH / 2, 74, 'title-critter').setScale(2);
    this.prompt = centerText(this, 112, 'PRESS Z OR A');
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
    this.choices = ['CONTINUE', 'NEW GAME'].map((label, i) => centerText(this, 104 + i * 12, `${i === this.cursor ? '>' : ' '}${label}`));
  }
}
