export const GAME_WIDTH = 160;
export const GAME_HEIGHT = 144;

/** CSS zoom that gives every game pixel a whole number of device pixels. */
export function pixelZoom(viewWidth: number, viewHeight: number, dpr: number): number {
  const fit = Math.min((viewWidth * dpr) / GAME_WIDTH, (viewHeight * dpr) / GAME_HEIGHT);
  return Math.max(1, Math.floor(fit + 1e-6)) / dpr;
}
