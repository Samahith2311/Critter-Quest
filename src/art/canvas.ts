import { css } from './palette';
import type { Pixels } from './pixels';

/** Paints a Pixels image onto a 2D canvas with its top-left corner at (left, top). */
export function paintPixels(context: CanvasRenderingContext2D, image: Pixels, left = 0, top = 0): void {
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      const color = image.get(x, y);
      if (color === null) continue;
      context.fillStyle = css(color);
      context.fillRect(left + x, top + y, 1, 1);
    }
  }
}
