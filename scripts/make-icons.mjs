// Draws the home-screen icons from the title critter, so no art is stored twice.
// Run `node scripts/make-icons.mjs` after changing src/art/sprites.ts or palette.ts.
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const palette = [...readFileSync('src/art/palette.ts', 'utf8').matchAll(/'(#[0-9a-f]{6})'/g)].map((m) => m[1]);
const grid = [...readFileSync('src/art/sprites.ts', 'utf8').split('export const TITLE_CRITTER = [')[1].split('];')[0].matchAll(/'([.0-3]{16})'/g)].map((m) => m[1]);
if (palette.length !== 4 || grid.length !== 16) throw new Error('could not read the palette or the title critter');

const rgb = (hex) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => (buf.reduce((c, byte) => crcTable[(c ^ byte) & 255] ^ (c >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0;
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc(body), body.length + 4);
  return out;
};

function png(size) {
  const cell = Math.floor((size * 0.7) / 16); // leaves a margin for rounded or masked icons
  const margin = Math.floor((size - cell * 16) / 2);
  const rows = [];
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(1 + size * 3); // first byte is the filter type, 0 = none
    for (let x = 0; x < size; x++) {
      const shade = grid[Math.floor((y - margin) / cell)]?.[Math.floor((x - margin) / cell)];
      const [r, g, b] = rgb(palette[shade && shade !== '.' && y >= margin && x >= margin ? Number(shade) : 1]);
      row.set([r, g, b], 1 + x * 3);
    }
    rows.push(row);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 2, 0, 0, 0], 8); // 8-bit RGB
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(rows))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

for (const [name, size] of [['icon-192', 192], ['icon-512', 512], ['apple-touch-icon', 180]]) {
  writeFileSync(`public/${name}.png`, png(size));
}
