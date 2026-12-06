import { describe, expect, it } from 'vitest';
import { FONT_CHARS, GLYPHS, glyphPixel } from './font';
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
