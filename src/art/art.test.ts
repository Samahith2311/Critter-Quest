import { describe, expect, it } from 'vitest';
import { FONT_CHARS, GLYPHS, glyphPixel } from './font';
import { TITLE_CRITTER } from './sprites';
import { MAPS } from '../logic/world';
import { PEOPLE, TILES } from './tiles';
import { GAME_TITLE } from '../title';

describe('game title', () => {
  it('fits the title screen: two lines of 13 characters the font can show', () => {
    const words = GAME_TITLE.toUpperCase().split(' ');
    expect(words.length).toBeLessThanOrEqual(2);
    for (const word of words) {
      expect(word.length, word).toBeLessThanOrEqual(13);
      for (const ch of word) expect(FONT_CHARS, word).toContain(ch);
    }
  });
});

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

function expectGrid(grid: string[], size: number, shades: RegExp, name: string): void {
  expect(grid, name).toHaveLength(size);
  for (const row of grid) {
    expect(row, name).toHaveLength(size);
    expect(row, name).toMatch(shades);
  }
}

describe('sprites', () => {
  it('uses only the four shades and transparency, in equal rows', () => {
    expectGrid(TITLE_CRITTER, 16, /^[.0-3]+$/, 'title critter');
    for (const [name, grid] of Object.entries(PEOPLE)) expectGrid(grid, 16, /^[.0-3]+$/, name);
  });

  it('draws opaque 8x8 or 16x16 tiles', () => {
    for (const [name, grid] of Object.entries(TILES)) expectGrid(grid, grid.length === 8 ? 8 : 16, /^[0-3]+$/, name);
  });

  it('has art for every tile the maps use', () => {
    for (const map of Object.values(MAPS)) {
      for (const tile of map.rows.join('')) expect(TILES[tile], tile).toBeDefined();
    }
  });
});
