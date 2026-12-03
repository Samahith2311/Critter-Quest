import { describe, expect, it } from 'vitest';
import { FONT_CHARS, GLYPHS, glyphPixel } from './font';
import { TITLE_CRITTER } from './sprites';

describe('font', () => {
  it('has a 7-row glyph for every character', () => {
    for (const ch of FONT_CHARS) expect(GLYPHS[ch], ch).toMatch(/^[0-9a-v]{7}$/);
  });

  it('reads the leftmost column from the high bit', () => {
    expect(glyphPixel('L', 0, 0)).toBe(true);
    expect(glyphPixel('L', 4, 0)).toBe(false);
    expect(glyphPixel('L', 4, 6)).toBe(true);
  });
});

describe('sprites', () => {
  it('uses only the four shades and transparency, in equal rows', () => {
    for (const row of TITLE_CRITTER) {
      expect(row).toHaveLength(TITLE_CRITTER[0].length);
      expect(row).toMatch(/^[.0-3]+$/);
    }
  });
});
