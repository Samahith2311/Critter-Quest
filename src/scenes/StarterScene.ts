import * as Phaser from 'phaser';
import { playBlip, playConfirm } from '../audio/sound';
import { input } from '../input';
import { chooseStarter, STARTERS } from '../logic/collection';
import { player, SPECIES } from '../logic/creature';
import { moveCursor } from '../logic/menu';
import { START } from '../logic/world';
import { TYPE_COLOR } from '../art/palette';
import { critterKey } from './art';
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
    const g = this.add.graphics();
    g.fillStyle(TYPE_COLOR[chosen.type].light, 0.55).fillRoundedRect(8 + this.cursor * 48, 28, 48, 56, 4);
    g.fillStyle(TYPE_COLOR[chosen.type].base).fillRect(8 + this.cursor * 48, 84, 48, 3);
    STARTERS.forEach((id, i) => this.add.image(8 + i * 48, 32, critterKey(id)).setOrigin(0).setDisplaySize(48, 48));
    write(this, 8, 94, `${chosen.name} - ${chosen.type}`);
    if (this.asking) {
      write(this, 8, 114, `TAKE ${chosen.name}?`);
      write(this, 8, 130, 'Z/A: YES   X/B: NO');
    } else write(this, 8, 130, 'Z OR A: PICK');
  }
}
