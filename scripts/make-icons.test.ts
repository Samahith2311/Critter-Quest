// Draws the home-screen icons from the first starter. Run with:  ICONS=1 npx vitest run scripts/make-icons.test.ts
// (It is a test only so vitest can load the TypeScript art code; it does nothing unless ICONS is set.)
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { it } from 'vitest';
import { drawCreature } from '../src/art/creatures';
import { COLOR, ramp } from '../src/art/palette';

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

function png(size: number): Buffer {
  const sprite = drawCreature('kindlet', 'front');
  const cell = (size * 0.78) / sprite.width; // leaves a margin for rounded or masked icons
  const margin = (size - cell * sprite.width) / 2;
  const top = ramp(COLOR.sky).light;
  const bottom = COLOR.grass;
  const rows: Buffer[] = [];
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(1 + size * 3);
    for (let x = 0; x < size; x++) {
      const px = Math.floor((x - margin) / cell);
      const py = Math.floor((y - margin) / cell);
      const color = sprite.get(px, py) ?? (y < size * 0.72 ? top : bottom);
      row.set([(color >> 16) & 255, (color >> 8) & 255, color & 255], 1 + x * 3);
    }
    rows.push(row);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(rows))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

it.runIf(process.env.ICONS)('writes the icons', () => {
  for (const [name, size] of [['icon-192', 192], ['icon-512', 512], ['apple-touch-icon', 180]] as const) {
    writeFileSync(`public/${name}.png`, png(size));
  }
});
