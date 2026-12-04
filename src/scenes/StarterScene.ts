import * as Phaser from 'phaser';
import { playBlip, playConfirm } from '../audio/sound';
import { input } from '../input';
import { chooseStarter, STARTERS } from '../logic/collection';
import { player, SPECIES } from '../logic/creature';
import { moveCursor } from '../logic/menu';
import { START } from '../logic/world';
import { colour } from './dialog';
import { centerText, write } from './text';

export class StarterScene extends Phaser.Scene {
  private cursor = 0;
  private asking = false; // waiting for yes or no

  constructor() {
    super('starter');
  }

  create(): void {
    this.cursor = 0;
    this.asking = false;
    this.draw();
  }

  update(): void {
    const direction = input.takePressed('left') ? 'left' : input.takePressed('right') ? 'right' : null;
    const confirm = input.takePressed('confirm');
    const cancel = input.takePressed('cancel');

    if (this.asking && confirm) {
      chooseStarter(player, STARTERS[this.cursor]);
      playConfirm();
      this.scene.start('world', { ...START, message: 'Take good care of each other. Press X or B for your menu.' });
      return;
    }
    if (this.asking && cancel) this.asking = false;
    else if (!this.asking && confirm) this.asking = true;
    else if (!this.asking && direction) this.cursor = moveCursor(this.cursor, direction, STARTERS.length, STARTERS.length);
    else return;
    playBlip();
    this.draw();
  }

  private draw(): void {
    this.children.removeAll(true);
    const chosen = SPECIES[STARTERS[this.cursor]];
    centerText(this, 12, 'CHOOSE A CRITTER');
    STARTERS.forEach((id, i) => this.add.image(8 + i * 48, 32, `critter-${id}`).setOrigin(0).setScale(3));
    this.add.graphics().fillStyle(colour(0)).fillRect(8 + this.cursor * 48, 84, 48, 2);
    write(this, 8, 94, `${chosen.name} - ${chosen.type}`);
    if (this.asking) {
      write(this, 8, 114, `TAKE ${chosen.name}?`);
      write(this, 8, 130, 'Z/A: YES   X/B: NO');
    } else write(this, 8, 130, 'Z OR A: PICK');
  }
}
