import type * as Phaser from 'phaser';
import { FONT_KEY } from '../art/font';
import { PALETTE } from '../art/palette';
import { paginate } from '../logic/world';
import { GAME_HEIGHT, GAME_WIDTH } from '../screen';

const HEIGHT = 36;
const TOP = GAME_HEIGHT - HEIGHT;

export const colour = (shade: number) => Number.parseInt(PALETTE[shade].slice(1), 16);

/** The framed panel along the bottom of the screen. */
export function drawBox(scene: Phaser.Scene): Phaser.GameObjects.Graphics {
  const box = scene.add.graphics();
  box.fillStyle(colour(0)).fillRect(0, TOP, GAME_WIDTH, HEIGHT);
  box.fillStyle(colour(1)).fillRect(1, TOP + 1, GAME_WIDTH - 2, HEIGHT - 2);
  box.fillStyle(colour(3)).fillRect(2, TOP + 2, GAME_WIDTH - 4, HEIGHT - 4);
  return box;
}

/** Two-line text box fixed to the bottom of the screen. */
export class Dialog {
  private pages: string[][] = [];
  private box: Phaser.GameObjects.Graphics;
  private lines: Phaser.GameObjects.BitmapText[];

  constructor(scene: Phaser.Scene) {
    this.box = drawBox(scene);
    this.lines = [TOP + 8, TOP + 20].map((y) => scene.add.bitmapText(8, y, FONT_KEY, ''));
    for (const part of [this.box, ...this.lines]) part.setScrollFactor(0).setDepth(10);
    this.render();
  }

  get open(): boolean {
    return this.pages.length > 0;
  }

  show(text: string): void {
    this.pages = paginate(text.toUpperCase());
    this.render();
  }

  advance(): void {
    this.pages.shift();
    this.render();
  }

  private render(): void {
    this.box.setVisible(this.open);
    this.lines.forEach((line, i) => line.setText(this.pages[0]?.[i] ?? '').setVisible(this.open));
  }
}
