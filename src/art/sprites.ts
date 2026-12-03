import type * as Phaser from 'phaser';
import { PALETTE } from './palette';

// Each character is a palette index; '.' is transparent.
export const TITLE_CRITTER = [
  '..00........00..',
  '.0220......0220.',
  '.02220....02220.',
  '.02220000002220.',
  '..022222222220..',
  '.02222222222220.',
  '.02230222203220.',
  '.02200222200220.',
  '.02222200222220.',
  '..022333333220..',
  '...0233333320...',
  '..022333333220..',
  '..012333333210..',
  '..012233332210..',
  '...0000220000...',
  '...000....000...',
];

export function drawGrid(context: CanvasRenderingContext2D, rows: string[], left = 0, top = 0): void {
  rows.forEach((row, y) => {
    [...row].forEach((shade, x) => {
      if (shade === '.') return;
      context.fillStyle = PALETTE[Number(shade)];
      context.fillRect(left + x, top + y, 1, 1);
    });
  });
}

export function createSprite(scene: Phaser.Scene, key: string, rows: string[]): void {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, rows[0].length, rows.length)!;
  drawGrid(texture.context, rows);
  texture.refresh();
}
