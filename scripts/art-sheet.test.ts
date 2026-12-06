// Contact sheet of every creature, front and back, for eyeballing the art.
// Run: ART_OUT=path/to/sheet.png npx vitest run scripts/art-sheet.test.ts
// Optional: ART_SCALE=4 (pixel size), ART_IDS=kindlet,bonfang (only these), ART_COLS=3 (species per row).
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { describe, it } from 'vitest';
import { CREATURE_IDS, CREATURE_SIZE, drawCreature } from '../src/art/creatures';

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf: Buffer): number => (buf.reduce((c, byte) => crcTable[(c ^ byte) & 255] ^ (c >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0;
const chunk = (type: string, data: Buffer): Buffer => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc(body), body.length + 4);
  return out;
};
function png(width: number, height: number, rgb: Uint8Array): Buffer {
  const rows: Buffer[] = [];
  for (let y = 0; y < height; y++) {
    const row = Buffer.alloc(1 + width * 3);
    row.set(rgb.subarray(y * width * 3, (y + 1) * width * 3), 1);
    rows.push(row);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(rows))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const DIGITS = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111'];

describe('art sheet', () => {
  it.runIf(Boolean(process.env.ART_OUT))('writes a contact sheet PNG', () => {
    const scale = Number(process.env.ART_SCALE ?? 4);
    const ids = process.env.ART_IDS ? process.env.ART_IDS.split(',') : CREATURE_IDS;
    const perRow = Number(process.env.ART_COLS ?? 3);
    const cell = CREATURE_SIZE * scale;
    const rowsCount = Math.ceil(ids.length / perRow);
    const width = perRow * 2 * cell;
    const height = rowsCount * cell;
    const out = new Uint8Array(width * height * 3);
    const put = (x: number, y: number, color: number) => {
      const i = (y * width + x) * 3;
      out[i] = (color >> 16) & 255;
      out[i + 1] = (color >> 8) & 255;
      out[i + 2] = color & 255;
    };
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) put(x, y, (Math.floor(x / cell) + Math.floor(y / cell)) % 2 === 0 ? 0x8a8a8a : 0x929292);
    ids.forEach((id, index) => {
      (['front', 'back'] as const).forEach((view, v) => {
        const pixels = drawCreature(id, view);
        const ox = ((index % perRow) * 2 + v) * cell;
        const oy = Math.floor(index / perRow) * cell;
        for (let y = 0; y < CREATURE_SIZE; y++) {
          for (let x = 0; x < CREATURE_SIZE; x++) {
            const color = pixels.get(x, y);
            if (color === null) continue;
            for (let j = 0; j < scale; j++) for (let i = 0; i < scale; i++) put(ox + x * scale + i, oy + y * scale + j, color);
          }
        }
        // label: the species number, drawn in the corner of the front view
        if (v === 0) {
          [...String(index + 1)].forEach((digit, d) => {
            const bits = DIGITS[Number(digit)];
            for (let k = 0; k < 15; k++) {
              if (bits[k] === '1') for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) put(ox + 4 + (d * 4 + (k % 3)) * 3 + i, oy + 4 + Math.floor(k / 3) * 3 + j, 0x101010);
            }
          });
        }
      });
    });
    writeFileSync(process.env.ART_OUT as string, png(width, height, out));
  });
});
