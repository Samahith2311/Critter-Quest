import { describe, expect, it } from 'vitest';
import { ramp, shade } from './palette';
import { Pixels, round, seeded } from './pixels';

describe('Pixels', () => {
  it('starts transparent and clips drawing to the image', () => {
    const image = new Pixels(4, 4);
    expect(image.filled).toBe(0);
    image.rect(-2, -2, 4, 4, 0xff0000).set(9, 9, 1);
    expect(image.filled).toBe(4);
    expect(image.get(1, 1)).toBe(0xff0000);
    expect(image.get(2, 2)).toBeNull();
  });

  it('draws ellipses, polygons and lines that stay inside their bounds', () => {
    const disc = new Pixels(16, 16).ellipse(8, 8, 4, 4, 1);
    expect(disc.get(8, 8)).toBe(1);
    expect(disc.get(0, 0)).toBeNull();
    const triangle = new Pixels(16, 16).polygon([[2, 2], [13, 2], [8, 13]], 2);
    expect(triangle.get(8, 4)).toBe(2);
    expect(triangle.get(2, 12)).toBeNull();
    const line = new Pixels(16, 16).line(0, 0, 15, 15, 3, 2);
    expect(line.get(7, 7)).toBe(3);
    expect(line.get(15, 0)).toBeNull();
  });

  it('outlines only the transparent pixels beside the shape', () => {
    const image = new Pixels(5, 5).set(2, 2, 7).outline(9);
    expect(image.filled).toBe(5);
    expect(image.get(2, 2)).toBe(7);
    expect(image.get(1, 1)).toBeNull();
  });

  it('mirrors the left half and keeps the picture symmetric', () => {
    const image = new Pixels(6, 2).set(0, 0, 5).set(2, 1, 6).mirrorLeftToRight();
    expect(image.get(5, 0)).toBe(5);
    expect(image.get(3, 1)).toBe(6);
  });

  it('blits without copying transparent pixels, and paints under existing ones', () => {
    const base = new Pixels(3, 1).set(0, 0, 1);
    base.blit(new Pixels(3, 1).set(1, 0, 2), 0, 0).under(0, 0, 9).under(2, 0, 8);
    expect([base.get(0, 0), base.get(1, 0), base.get(2, 0)]).toEqual([1, 2, 8]);
  });
});

describe('shading helpers', () => {
  it('shade moves toward black or white', () => {
    expect(shade(0x808080, -1)).toBe(0);
    expect(shade(0x808080, 1)).toBe(0xffffff);
    expect(shade(0x123456, 0)).toBe(0x123456);
  });

  it('round shading is lighter on the top left than the bottom right', () => {
    const { light, base, dark } = ramp(0x40a060);
    const paint = round(0x40a060, 10, 10, 8, 8) as (x: number, y: number) => number;
    expect(paint(5, 5)).toBe(light);
    expect(paint(10, 10)).toBe(base);
    expect(paint(15, 15)).toBe(dark);
  });

  it('seeded numbers repeat for the same seed and differ for another', () => {
    expect([seeded(5)(), seeded(5)()]).toEqual([seeded(5)(), seeded(5)()]);
    expect(seeded(1)()).not.toBe(seeded(2)());
    const next = seeded(3);
    for (let i = 0; i < 50; i++) expect(next()).toBeGreaterThanOrEqual(0);
  });
});
