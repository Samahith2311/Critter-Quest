import * as Phaser from 'phaser';
import { CHAR_HEIGHT, CHAR_WIDTH, FONT_CHARS, FONT_KEY, FONT_LIGHT, glyphPixel } from '../art/font';
import { PALETTE } from '../art/palette';
import { GAME_WIDTH } from '../screen';

export function centerText(scene: Phaser.Scene, y: number, text: string, scale = 1, font = FONT_KEY): Phaser.GameObjects.BitmapText {
  const x = Math.floor((GAME_WIDTH - text.length * CHAR_WIDTH * scale) / 2);
  return scene.add.bitmapText(x, y, font, text).setScale(scale);
}

/** Text with a dark shadow so it reads on any background. */
export function shadowText(scene: Phaser.Scene, y: number, text: string, scale = 1): void {
  const x = Math.floor((GAME_WIDTH - text.length * CHAR_WIDTH * scale) / 2);
  scene.add.bitmapText(x + scale, y + scale, FONT_KEY, text).setScale(scale);
  scene.add.bitmapText(x, y, FONT_LIGHT, text).setScale(scale);
}

export function write(scene: Phaser.Scene, x: number, y: number, text: string): void {
  scene.add.bitmapText(x, y, FONT_KEY, text.toUpperCase());
}

/** Draws the glyphs into a texture and registers it as a bitmap font. Uppercase only. */
function registerFont(scene: Phaser.Scene, key: string, color: string): void {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, FONT_CHARS.length * CHAR_WIDTH, CHAR_HEIGHT)!;
  texture.context.fillStyle = color;
  [...FONT_CHARS].forEach((ch, i) => {
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 5; x++) {
        if (glyphPixel(ch, x, y)) texture.context.fillRect(i * CHAR_WIDTH + x, y, 1, 1);
      }
    }
  });
  texture.refresh();
  scene.cache.bitmapFont.add(
    key,
    Phaser.GameObjects.RetroFont.Parse(scene, {
      image: key,
      width: CHAR_WIDTH,
      height: CHAR_HEIGHT,
      chars: FONT_CHARS,
      charsPerRow: FONT_CHARS.length,
    } as Phaser.Types.GameObjects.BitmapText.RetroFontConfig),
  );
}

/** The dark and the light version of the pixel font. */
export function createFont(scene: Phaser.Scene): void {
  registerFont(scene, FONT_KEY, PALETTE[0]);
  registerFont(scene, FONT_LIGHT, PALETTE[3]);
}
