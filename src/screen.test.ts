import { describe, expect, it } from 'vitest';
import { pixelZoom } from './screen';

describe('pixelZoom', () => {
  it('uses the largest whole multiple that fits', () => {
    expect(pixelZoom(1920, 1080, 1)).toBe(7);
    expect(pixelZoom(480, 432, 1)).toBe(3);
  });

  it('keeps a whole number of device pixels per game pixel on dense screens', () => {
    const zoom = pixelZoom(390, 600, 3);
    expect(zoom * 3).toBeCloseTo(7);
    expect(160 * zoom).toBeLessThanOrEqual(390);
  });

  it('never goes below one device pixel', () => {
    expect(pixelZoom(100, 100, 1)).toBe(1);
  });
});
