import { describe, expect, it } from 'vitest';
import { MAPS } from '../logic/world';
import { OUTFITS, THEMES, TILE_SIZE, drawBackground, drawPerson, drawPlatform, drawTile, drawTitleBackdrop, themeFor, type PersonFrame, type Theme } from './tiles';
import type { Pixels } from './pixels';
import tilesSource from './tiles.ts?raw';

const FRAMES: PersonFrame[] = ['down-0', 'down-1', 'up-0', 'up-1', 'side-0', 'side-1'];
const same = (a: Pixels, b: Pixels) => a.width === b.width && a.height === b.height && a.data.every((c, i) => c === b.data[i]);
const colors = (p: Pixels) => new Set(p.data);
const channels = (c: number) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
/** Mean absolute channel difference between two lines of pixels. */
function lineDiff(p: Pixels, a: [number, number][], b: [number, number][]): number {
  let total = 0;
  a.forEach(([x, y], i) => {
    const ca = channels(p.get(x, y) ?? 0), cb = channels(p.get(b[i][0], b[i][1]) ?? 0);
    total += (Math.abs(ca[0] - cb[0]) + Math.abs(ca[1] - cb[1]) + Math.abs(ca[2] - cb[2])) / 3;
  });
  return total / a.length;
}
const column = (x: number): [number, number][] => Array.from({ length: TILE_SIZE }, (_, y) => [x, y]);
const row = (y: number): [number, number][] => Array.from({ length: TILE_SIZE }, (_, x) => [x, y]);

describe('themes', () => {
  it('maps every map id to its own theme and unknown ids to the town', () => {
    for (const id of Object.keys(MAPS)) expect(THEMES, id).toContain(themeFor(id));
    expect(Object.keys(MAPS).map(themeFor)).toEqual(Object.keys(MAPS));
    expect(themeFor('nowhere')).toBe('town');
    expect(new Set(THEMES).size).toBe(5);
  });
});

describe('tiles', () => {
  const used = [...new Set(Object.values(MAPS).flatMap((map) => map.rows.join('')))].join('');
  const chars = [...new Set([...used, ...'.,;TWRHDSFBPM'])];

  it('has art for every character the maps use, in every theme, 16x16 and fully opaque', () => {
    for (const ch of '.,;TWRHDSFBPM') expect(used, ch).toContain(ch);
    for (const theme of THEMES) {
      for (const ch of chars) {
        const tile = drawTile(ch, theme);
        expect([tile.width, tile.height], `${theme} ${ch}`).toEqual([TILE_SIZE, TILE_SIZE]);
        expect(tile.filled, `${theme} ${ch}`).toBe(TILE_SIZE * TILE_SIZE);
      }
    }
  });

  it('draws the outdoor tiles with at least five colours', () => {
    for (const theme of THEMES) for (const ch of 'TWRHS;,.') expect(colors(drawTile(ch, theme)).size, `${theme} ${ch}`).toBeGreaterThanOrEqual(5);
  });

  it('gives each theme its own look', () => {
    for (const ch of '.,;TWRHDSFBPM') {
      const pictures = THEMES.map((theme) => drawTile(ch, theme));
      pictures.forEach((a, i) => pictures.slice(i + 1).forEach((b, j) => expect(same(a, b), `${ch} ${THEMES[i]} vs ${THEMES[i + j + 1]}`).toBe(false)));
    }
  });

  it('is the same every time, and a variant only changes the ground speckle', () => {
    for (const theme of THEMES) for (const ch of chars) expect(same(drawTile(ch, theme), drawTile(ch, theme)), `${theme} ${ch}`).toBe(true);
    expect(same(drawTile('.', 'town', 0), drawTile('.', 'town', 1))).toBe(false);
    expect(same(drawTile('.', 'town', 1), drawTile('.', 'town', 5))).toBe(true);
    expect(same(drawTile('T', 'town', 0), drawTile('T', 'town', 3))).toBe(true);
  });

  it('tiles ground, path, tall grass and water without a visible seam', () => {
    for (const theme of THEMES) {
      for (const ch of '.,;W') {
        const tile = drawTile(ch, theme);
        const inner = (lineDiff(tile, column(1), column(2)) + lineDiff(tile, row(1), row(2))) / 2;
        const seams = Math.max(lineDiff(tile, column(15), column(0)), lineDiff(tile, row(15), row(0)));
        expect(seams, `${theme} ${ch}`).toBeLessThan(Math.max(30, inner * 2.5));
      }
    }
  });
});

describe('people', () => {
  it('are 16x16 with a transparent background, and all six frames differ', () => {
    for (const [name, outfit] of Object.entries(OUTFITS)) {
      const pictures = FRAMES.map((frame) => drawPerson(frame, outfit));
      for (const person of pictures) {
        expect([person.width, person.height], name).toEqual([16, 16]);
        expect(person.get(0, 0), name).toBeNull();
        expect(person.get(15, 15), name).toBeNull();
        expect(person.filled, name).toBeGreaterThan(60);
        expect(person.filled, name).toBeLessThan(200);
      }
      pictures.forEach((a, i) => pictures.slice(i + 1).forEach((b) => expect(same(a, b), name).toBe(false)));
    }
  });

  it('look different for different outfits and have a dark outline', () => {
    const outfits = Object.entries(OUTFITS);
    for (const frame of FRAMES) {
      const pictures = outfits.map(([, outfit]) => drawPerson(frame, outfit));
      pictures.forEach((a, i) => pictures.slice(i + 1).forEach((b, j) => expect(same(a, b), `${frame} ${outfits[i][0]} vs ${outfits[i + j + 1][0]}`).toBe(false)));
    }
    const hero = drawPerson('down-0', OUTFITS.hero);
    const edge = hero.data.filter((c, i) => c !== null && [-1, 1, -16, 16].some((d) => hero.data[i + d] === null));
    expect(edge.length).toBeGreaterThan(20);
    expect(edge.filter((c) => c !== null && (c & 255) < 90 && ((c >> 16) & 255) < 90).length).toBeGreaterThan(edge.length / 2);
  });

  it('gives the hero a red cap', () => {
    const top = drawPerson('down-0', OUTFITS.hero);
    expect(top.get(7, 1)).toBe(OUTFITS.hero.accent);
    expect(top.get(7, 3)).toBe(OUTFITS.hero.accent);
  });

  it('keeps the picture of an outfit copied from the table', () => {
    expect(same(drawPerson('down-0', { ...OUTFITS.villager }), drawPerson('down-0', OUTFITS.villager))).toBe(true);
  });
});

describe('scenes', () => {
  it('has a fully opaque 160x108 backdrop for every theme, the same every time', () => {
    for (const theme of THEMES) {
      const bg = drawBackground(theme);
      expect([bg.width, bg.height], theme).toEqual([160, 108]);
      expect(bg.filled, theme).toBe(160 * 108);
      expect(same(bg, drawBackground(theme)), theme).toBe(true);
    }
  });

  it('has no big flat areas in the backdrops', () => {
    for (const theme of THEMES) {
      const bg = drawBackground(theme);
      expect(colors(bg).size, theme).toBeGreaterThan(40);
      for (let y = 0; y < 108; y += 12) {
        for (let x = 0; x < 160; x += 20) {
          const block = new Set<number | null>();
          for (let j = 0; j < 12; j++) for (let i = 0; i < 20; i++) block.add(bg.get(x + i, y + j));
          if (block.size < 2) throw new Error(`${theme}: flat 20x12 block at ${x},${y}`);
        }
      }
    }
  });

  it('looks different for every theme', () => {
    const pictures = THEMES.map(drawBackground);
    pictures.forEach((a, i) => pictures.slice(i + 1).forEach((b) => expect(same(a, b)).toBe(false)));
  });

  it('has a 56x14 platform that is transparent around the oval', () => {
    for (const theme of THEMES as Theme[]) {
      const platform = drawPlatform(theme);
      expect([platform.width, platform.height], theme).toEqual([56, 14]);
      for (const [x, y] of [[0, 0], [55, 0], [0, 13], [55, 13], [2, 1], [53, 1]]) expect(platform.get(x, y), `${theme} ${x},${y}`).toBeNull();
      expect(platform.get(28, 5), theme).not.toBeNull();
      expect(platform.filled, theme).toBeGreaterThan(300);
      expect(colors(platform).size, theme).toBeGreaterThanOrEqual(5);
      expect(same(platform, drawPlatform(theme)), theme).toBe(true);
    }
    expect(same(drawPlatform('town'), drawPlatform('hall'))).toBe(false);
  });

  it('has a fully opaque 160x144 title backdrop', () => {
    const title = drawTitleBackdrop();
    expect([title.width, title.height]).toEqual([160, 144]);
    expect(title.filled).toBe(160 * 144);
    expect(colors(title).size).toBeGreaterThan(40);
    expect(same(title, drawTitleBackdrop())).toBe(true);
  });
});

describe('originality', () => {
  it('names nothing from another franchise in the source', () => {
    const source = tilesSource.toLowerCase();
    for (const word of [['poke', 'mon'], ['ninten', 'do'], ['pika', 'chu']].map((parts) => parts.join(''))) expect(source).not.toContain(word);
  });
});
