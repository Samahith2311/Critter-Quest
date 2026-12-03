import * as Phaser from 'phaser';
import { playCancel, playConfirm } from '../audio/sound';
import { input, type Button } from '../input';
import { GAME_HEIGHT, GAME_WIDTH } from '../screen';
import { centerText } from './text';

const BUTTONS: Button[] = ['up', 'down', 'left', 'right', 'confirm', 'cancel'];

/** Phase 1 placeholder for the overworld: a control tester. */
export class StartScene extends Phaser.Scene {
  private critter!: Phaser.GameObjects.Image;
  private held!: Phaser.GameObjects.BitmapText;

  constructor() {
    super('start');
  }

  create(): void {
    centerText(this, 8, 'OVERWORLD COMES');
    centerText(this, 18, 'IN PHASE 2');
    this.critter = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'title-critter');
    this.held = this.add.bitmapText(8, 116, 'font', '');
    centerText(this, 130, 'X OR B: BACK');
  }

  update(): void {
    const dx = Number(input.isDown('right')) - Number(input.isDown('left'));
    const dy = Number(input.isDown('down')) - Number(input.isDown('up'));
    this.critter.x = Phaser.Math.Clamp(this.critter.x + dx, 8, GAME_WIDTH - 8);
    this.critter.y = Phaser.Math.Clamp(this.critter.y + dy, 36, 104);
    this.held.setText(`HELD: ${BUTTONS.filter((b) => input.isDown(b)).join(' ').toUpperCase()}`);

    if (input.takePressed('confirm')) playConfirm();
    if (input.takePressed('cancel')) {
      playCancel();
      this.scene.start('title');
    }
  }
}
