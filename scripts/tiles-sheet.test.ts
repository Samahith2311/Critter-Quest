// Contact sheets of the generated art, for looking at it. Only runs when ART_OUT is set:
//   ART_OUT=/some/dir/art.png npx vitest run scripts/tiles-sheet.test.ts
// Writes art.png (tiles and people), art-scenes.png (backdrops, platforms, title) and art-maps.png (every map drawn).
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { describe, it } from 'vitest';
import { MAPS } from '../src/logic/world';
import { OUTFITS, THEMES, TILE_SIZE, drawBackground, drawPerson, drawPlatform, drawTile, drawTitleBackdrop, themeFor, type PersonFrame, type Theme } from '../src/art/tiles';
import { Pixels } from '../src/art/pixels';

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf: Buffer) => (buf.reduce((c, byte) => crcTable[(c ^ byte) & 255] ^ (c >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0;
const chunk = (type: string, data: Buffer) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc(body), body.length + 4);
  return out;
};

function png(sheet: Pixels): Buffer {
  const rows: Buffer[] = [];
  for (let y = 0; y < sheet.height; y++) {
    const row = Buffer.alloc(1 + sheet.width * 3);
    for (let x = 0; x < sheet.width; x++) {
      const c = sheet.get(x, y) ?? 0xff00ff;
      row.set([(c >> 16) & 255, (c >> 8) & 255, c & 255], 1 + x * 3);
    }
    rows.push(row);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(sheet.width, 0);
  header.writeUInt32BE(sheet.height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(rows))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Draws `art` scaled up by `scale` at (x, y); transparent pixels show the checkerboard behind. */
function put(sheet: Pixels, art: Pixels, x: number, y: number, scale: number, flip = false): void {
  for (let j = 0; j < art.height; j++) {
    for (let i = 0; i < art.width; i++) {
      const c = art.get(flip ? art.width - 1 - i : i, j);
      if (c !== null) sheet.rect(x + i * scale, y + j * scale, scale, scale, c);
    }
  }
}

const GAP = 6;
const BACK = 0x40404a;
const newSheet = (w: number, h: number) => new Pixels(w, h).rect(0, 0, w, h, BACK);

describe.skipIf(!process.env.ART_OUT)('art contact sheets', () => {
  const out = process.env.ART_OUT ?? '';
  const sibling = (suffix: string) => out.replace(/\.png$/, `${suffix}.png`);

  it('tiles and people', () => {
    const chars = '.,;TWRHDSFBPM'.split('');
    const scale = Number(process.env.ART_SCALE ?? 3), cell = TILE_SIZE * scale + GAP;
    const sheet = newSheet(chars.length * cell + GAP, THEMES.length * cell + 8 * cell + GAP);
    THEMES.forEach((theme, row) => chars.forEach((ch, col) => put(sheet, drawTile(ch, theme), GAP + col * cell, GAP + row * cell, scale)));
    const frames: PersonFrame[] = ['down-0', 'down-1', 'up-0', 'up-1', 'side-0', 'side-1'];
    const y0 = GAP + THEMES.length * cell + GAP;
    Object.values(OUTFITS).forEach((outfit, row) => {
      sheet.rect(0, y0 + row * cell, sheet.width, cell, 0x6a9a58);
      frames.forEach((f, col) => put(sheet, drawPerson(f, outfit), GAP + col * cell, y0 + row * cell, scale));
      put(sheet, drawPerson('side-0', outfit), GAP + 6 * cell, y0 + row * cell, scale, true);
    });
    writeFileSync(out, png(sheet));
  });

  it('backdrops, platforms and the title', () => {
    const scale = 3;
    const bgW = 160 * scale, bgH = 108 * scale;
    const sheet = newSheet(2 * bgW + 3 * GAP, 3 * (bgH + GAP) + GAP + 144 * scale + GAP);
    THEMES.forEach((theme, i) => {
      const x = GAP + (i % 2) * (bgW + GAP), y = GAP + Math.floor(i / 2) * (bgH + GAP);
      put(sheet, drawBackground(theme), x, y, scale);
      put(sheet, drawPlatform(theme), x + 8, y + 200, scale);
      put(sheet, drawPlatform(theme), x + 260, y + 60, 2);
    });
    put(sheet, drawTitleBackdrop(), bgW + 2 * GAP + 60, 3 * (bgH + GAP) + GAP - bgH + 40, 1);
    put(sheet, drawTitleBackdrop(), GAP, 3 * (bgH + GAP) + GAP, scale);
    writeFileSync(sibling('-scenes'), png(sheet));
  });

  it('maps', () => {
    const scale = 2, ids = Object.keys(MAPS);
    const place = (sheet: Pixels, id: string, ox: number, oy: number) => {
      const map = MAPS[id], theme: Theme = themeFor(id);
      map.rows.forEach((row, y) => [...row].forEach((ch, x) => put(sheet, drawTile(ch, theme, x * 3 + y * 5), ox + x * 16 * scale, oy + y * 16 * scale, scale)));
      const outfits = [OUTFITS.villager, OUTFITS.villagerAlt, OUTFITS.keeper, OUTFITS.leader, OUTFITS.villager];
      map.npcs.forEach((n, i) => {
        const outfit = n.role === 'nurse' ? OUTFITS.nurse : n.role === 'clerk' ? OUTFITS.clerk : outfits[i % outfits.length];
        put(sheet, drawPerson('down-0', outfit), ox + n.x * 16 * scale, oy + n.y * 16 * scale, scale);
      });
    };
    const widths = ids.map((id) => MAPS[id].rows[0].length * 16 * scale);
    const sheet = newSheet(widths.reduce((a, b) => a + b + GAP, GAP), Math.max(...ids.map((id) => MAPS[id].rows.length * 16 * scale)) + 2 * GAP);
    let x = GAP;
    ids.forEach((id, i) => { place(sheet, id, x, GAP); x += widths[i] + GAP; });
    put(sheet, drawPerson('down-0', OUTFITS.hero), GAP + 7 * 32, GAP + 8 * 32, scale);
    writeFileSync(sibling('-maps'), png(sheet));
  });
});
