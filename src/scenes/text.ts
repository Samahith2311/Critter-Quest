import * as Phaser from 'phaser';
import { CHAR_HEIGHT, CHAR_WIDTH, FONT_CHARS, FONT_KEY, glyphPixel } from '../art/font';
import { PALETTE } from '../art/palette';
import { GAME_WIDTH } from '../screen';

export function centerText(scene: Phaser.Scene, y: number, text: string, scale = 1): Phaser.GameObjects.BitmapText {
  const x = Math.floor((GAME_WIDTH - text.length * CHAR_WIDTH * scale) / 2);
  return scene.add.bitmapText(x, y, FONT_KEY, text).setScale(scale);
}

export function write(scene: Phaser.Scene, x: number, y: number, text: string): void {
  scene.add.bitmapText(x, y, FONT_KEY, text.toUpperCase());
}

/** Draws the glyphs into a texture and registers it as a bitmap font. Uppercase only. */
export function createFont(scene: Phaser.Scene): void {
  if (scene.textures.exists(FONT_KEY)) return;
  const texture = scene.textures.createCanvas(FONT_KEY, FONT_CHARS.length * CHAR_WIDTH, CHAR_HEIGHT)!;
  texture.context.fillStyle = PALETTE[0];
  [...FONT_CHARS].forEach((ch, i) => {
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 5; x++) {
        if (glyphPixel(ch, x, y)) texture.context.fillRect(i * CHAR_WIDTH + x, y, 1, 1);
      }
    }
  });
  texture.refresh();
  scene.cache.bitmapFont.add(
    FONT_KEY,
    Phaser.GameObjects.RetroFont.Parse(scene, {
      image: FONT_KEY,
      width: CHAR_WIDTH,
      height: CHAR_HEIGHT,
      chars: FONT_CHARS,
      charsPerRow: FONT_CHARS.length,
    } as Phaser.Types.GameObjects.BitmapText.RetroFontConfig),
  );
}
