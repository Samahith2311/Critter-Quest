import * as Phaser from 'phaser';
import { playBlip, playBump, playConfirm } from '../audio/sound';
import { input } from '../input';
import { ITEMS, player } from '../logic/creature';
import { moveCursor } from '../logic/menu';
import { buy } from '../logic/shop';
import type { Location } from '../logic/world';
import { write } from './text';

const IDS = Object.keys(ITEMS);
const WHY = { poor: 'NOT ENOUGH COINS.', full: 'YOU CARRY ENOUGH.' };

/** The shop counter: buy one item at a time. */
export class ShopScene extends Phaser.Scene {
  private from!: Location;
  private cursor = 0;
  private note = '';

  constructor() {
    super('shop');
  }

  create(from: Location): void {
    this.from = from;
    this.cursor = 0;
    this.note = 'WHAT WILL YOU TAKE?';
    this.draw();
  }

  update(): void {
    const direction = input.takePressed('up') ? 'up' : input.takePressed('down') ? 'down' : null;
    if (input.takePressed('cancel')) {
      playBlip();
      this.scene.start('world', this.from);
    } else if (direction) {
      this.cursor = moveCursor(this.cursor, direction, IDS.length, 1);
      this.draw();
    } else if (input.takePressed('confirm')) {
      const id = IDS[this.cursor];
      const problem = buy(player, id);
      this.note = problem ? WHY[problem] : `YOU GOT A ${ITEMS[id].name}!`;
      if (problem) playBump();
      else playConfirm();
      this.draw();
    }
  }

  private draw(): void {
    this.children.removeAll(true);
    write(this, 8, 4, 'SHOP');
    write(this, 84, 4, `COINS ${player.money}`);
    IDS.forEach((id, i) => {
      const { name, price } = ITEMS[id];
      write(this, 2, 24 + i * 14, `${i === this.cursor ? '>' : ' '}${name.padEnd(10)}${String(price).padStart(3)}`);
      write(this, 112, 24 + i * 14, `HAVE ${player.bag[id] ?? 0}`);
    });
    write(this, 8, 110, this.note);
    write(this, 8, 134, 'Z OR A: BUY  X OR B: BACK');
  }
}
