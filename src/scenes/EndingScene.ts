import * as Phaser from 'phaser';
import { playJingle } from '../audio/sound';
import { input } from '../input';
import { player, SPECIES } from '../logic/creature';
import type { Location } from '../logic/world';
import { GAME_TITLE } from '../title';
import { centerText } from './text';

/** Shown once, when the Gale Badge is won. Then play carries on where it stopped. */
export class EndingScene extends Phaser.Scene {
  private from!: Location;

  constructor() {
    super('ending');
  }

  create(from: Location): void {
    this.from = from;
    centerText(this, 12, 'YOU DID IT!', 2);
    centerText(this, 40, 'THE GALE BADGE IS YOURS.');
    centerText(this, 52, 'MOSSWICK CHEERS FOR YOU.');
    centerText(this, 76, `CAUGHT ${player.caught.length} OF ${Object.keys(SPECIES).length}`);
    centerText(this, 98, 'THANKS FOR PLAYING');
    centerText(this, 108, GAME_TITLE.toUpperCase());
    centerText(this, 124, 'Z OR A: KEEP PLAYING');
    playJingle();
  }

  update(): void {
    if (input.takePressed('confirm')) this.scene.start('world', this.from);
  }
}
