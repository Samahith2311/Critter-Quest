// Original, procedurally drawn map tiles, people, battle backdrops and the title scene.
// Pure code (no Phaser): scenes/art.ts turns the Pixels into textures. Everything is seeded, so it is the same every run.
import { COLOR, rgb, shade, type Rgb } from './palette';
import { Pixels, round, seeded } from './pixels';

export type Theme = 'town' | 'route' | 'hall' | 'rest' | 'shop';
export const THEMES: Theme[] = ['town', 'route', 'hall', 'rest', 'shop'];
/** The art theme of a map id (the keys of maps.json). Unknown ids look like the town. */
export const themeFor = (mapId: string): Theme => (THEMES as string[]).includes(mapId) ? (mapId as Theme) : 'town';

export const TILE_SIZE = 16;
const S = TILE_SIZE;

// ---------------------------------------------------------------- helpers

const mix = (a: Rgb, b: Rgb, t: number): Rgb => {
  const ch = (shift: number) => Math.round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};
const hashOf = (text: string): number => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
};
const pick = <T>(rng: () => number, list: readonly T[]): T => list[Math.floor(rng() * list.length)];
const int = (rng: () => number, n: number): number => Math.floor(rng() * n);
const blank = (color: Rgb): Pixels => new Pixels(S, S).rect(0, 0, S, S, color);
/** Sets a pixel with wrap-around, so ground details never break the seam between two neighbouring tiles. */
const wset = (p: Pixels, x: number, y: number, color: Rgb): void => void p.set(((x % S) + S) % S, ((y % S) + S) % S, color);

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Ordered-dither threshold 0..1 for a pixel: pixel art uses this instead of smooth blends. */
const bayer = (x: number, y: number): number => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

/** A vertical gradient in flat bands, with the band edges dithered. */
function bands(p: Pixels, x: number, y: number, w: number, h: number, colors: Rgb[]): void {
  const n = colors.length;
  for (let j = 0; j < h; j++) {
    const f = ((j + 0.5) / h) * n;
    const i = Math.min(n - 1, Math.floor(f));
    const frac = f - i;
    for (let k = 0; k < w; k++) {
      const next = colors[Math.min(n - 1, i + 1)];
      p.set(x + k, y + j, i < n - 1 && frac > 0.55 && (frac - 0.55) / 0.45 > bayer(x + k, y + j) ? next : colors[i]);
    }
  }
}

/** Lightens or tints pixels around a point with a dithered falloff (lamps, torches, the sun). */
function glow(p: Pixels, cx: number, cy: number, radius: number, color: Rgb, strength: number): void {
  for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y++) {
    for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x++) {
      const base = p.get(x, y);
      if (base === null) continue;
      const t = (1 - Math.hypot(x - cx, y - cy) / radius) * strength;
      if (t > 0 && t > bayer(x, y) * strength) p.set(x, y, mix(base, color, Math.min(0.55, t + 0.15)));
    }
  }
}

// ---------------------------------------------------------------- themes

interface Look {
  grass: Rgb; flowers: Rgb[]; flowerCount: number;
  tall: Rgb; path: Rgb; water: Rgb; leaf: Rgb; trunk: Rgb;
  roof: Rgb; wall: Rgb; trim: Rgb; wood: Rgb; stone: Rgb; glass: Rgb;
  floor: 'flags' | 'checker' | 'planks'; floorA: Rgb; floorB: Rgb;
  inWall: Rgb; inAccent: Rgb; pillar: Rgb; mat: Rgb;
}

const LOOKS: Record<Theme, Look> = {
  town: {
    grass: rgb('#62c14b'), flowers: [rgb('#fbf8ee'), rgb('#f2c740')], flowerCount: 1,
    tall: rgb('#3f9d3a'), path: rgb('#e2c68d'), water: rgb('#3d8fe0'), leaf: rgb('#3fae42'), trunk: rgb('#7a4b2a'),
    roof: rgb('#d8473c'), wall: rgb('#f3e6c6'), trim: rgb('#3d6fcf'), wood: rgb('#9b6a3c'), stone: rgb('#a7aebd'), glass: rgb('#8fd0f0'),
    floor: 'flags', floorA: rgb('#e6d3a4'), floorB: rgb('#d6c18c'),
    inWall: rgb('#c8a070'), inAccent: rgb('#d8473c'), pillar: rgb('#d9dfe9'), mat: rgb('#c0463c'),
  },
  route: {
    grass: rgb('#3f9f3a'), flowers: [rgb('#fbf8ee'), rgb('#f2c740'), rgb('#f08ab0'), rgb('#8fb8f2')], flowerCount: 3,
    tall: rgb('#2d8a3a'), path: rgb('#c9a46a'), water: rgb('#2f86d0'), leaf: rgb('#2f8a38'), trunk: rgb('#6e4527'),
    roof: rgb('#b8503c'), wall: rgb('#e8dcb8'), trim: rgb('#2f7a4a'), wood: rgb('#8a5a32'), stone: rgb('#98a095'), glass: rgb('#9fd8e8'),
    floor: 'flags', floorA: rgb('#b8a478'), floorB: rgb('#a8946a'),
    inWall: rgb('#8a7a58'), inAccent: rgb('#3f9a3c'), pillar: rgb('#c4c8b8'), mat: rgb('#3f8a4a'),
  },
  hall: {
    grass: rgb('#5aa890'), flowers: [rgb('#fbf8ee')], flowerCount: 0,
    tall: rgb('#348a74'), path: rgb('#b4bccf'), water: rgb('#3a6fc8'), leaf: rgb('#3a8a7a'), trunk: rgb('#5a4a5a'),
    roof: rgb('#3d6fcf'), wall: rgb('#cdd6e8'), trim: rgb('#d8473c'), wood: rgb('#6a5a78'), stone: rgb('#8e9ab4'), glass: rgb('#a8d4f8'),
    floor: 'checker', floorA: rgb('#9aa8c8'), floorB: rgb('#7a89b0'),
    inWall: rgb('#3a4a7c'), inAccent: rgb('#d8473c'), pillar: rgb('#dfe6f4'), mat: rgb('#c8403a'),
  },
  rest: {
    grass: rgb('#8fd49a'), flowers: [rgb('#fbf8ee'), rgb('#f08ab0')], flowerCount: 2,
    tall: rgb('#58b878'), path: rgb('#f2d8d6'), water: rgb('#6cb4ee'), leaf: rgb('#6ac27e'), trunk: rgb('#a0704a'),
    roof: rgb('#e8708f'), wall: rgb('#fff0ee'), trim: rgb('#e5483a'), wood: rgb('#b07a4c'), stone: rgb('#cfc4cc'), glass: rgb('#b8e4f8'),
    floor: 'checker', floorA: rgb('#fdf1ee'), floorB: rgb('#f7c3d0'),
    inWall: rgb('#f4aec2'), inAccent: rgb('#e5483a'), pillar: rgb('#fff4f2'), mat: rgb('#e5738f'),
  },
  shop: {
    grass: rgb('#7fb84a'), flowers: [rgb('#f2c740'), rgb('#fbf8ee')], flowerCount: 1,
    tall: rgb('#4f9a3a'), path: rgb('#d9b36a'), water: rgb('#3f8fdb'), leaf: rgb('#58a83a'), trunk: rgb('#7a4e2a'),
    roof: rgb('#3f9a5a'), wall: rgb('#f5e0a0'), trim: rgb('#f2c740'), wood: rgb('#8a5a2c'), stone: rgb('#b0a890'), glass: rgb('#a8dcea'),
    floor: 'planks', floorA: rgb('#c58c52'), floorB: rgb('#a9733f'),
    inWall: rgb('#e8c868'), inAccent: rgb('#4cae5a'), pillar: rgb('#d8c8a0'), mat: rgb('#4cae5a'),
  },
};

// ---------------------------------------------------------------- ground tiles

function drawGrass(look: Look, theme: Theme, variant: number): Pixels {
  const g = look.grass;
  const dark = shade(g, -0.13), light = shade(g, 0.15), deep = shade(g, -0.27), glint = shade(g, 0.36);
  const p = blank(g);
  const rng = seeded(hashOf(`grass${theme}${variant}`));
  for (let i = 0; i < 6; i++) { const x = int(rng, S), y = int(rng, S); wset(p, x, y, light); wset(p, x + 1, y, light); }
  for (let i = 0; i < 6; i++) { const x = int(rng, S), y = int(rng, S); wset(p, x, y, dark); wset(p, x + 1, y + 1, dark); }
  for (let i = 0; i < 3; i++) { const x = int(rng, S), y = int(rng, S); wset(p, x, y, glint); }
  for (let i = 0; i < 3; i++) {
    const x = int(rng, S), y = int(rng, S); // a small tuft of blades
    wset(p, x, y, deep); wset(p, x - 1, y - 1, dark); wset(p, x + 1, y - 1, dark); wset(p, x, y - 1, light);
  }
  const flowers = look.flowerCount > 1 ? look.flowerCount : variant % 2 === 1 ? look.flowerCount : 0;
  for (let i = 0; i < flowers; i++) {
    const x = 2 + int(rng, 12), y = 2 + int(rng, 12), petal = pick(rng, look.flowers);
    if (look.flowerCount > 1) {
      wset(p, x - 1, y, petal); wset(p, x + 1, y, petal); wset(p, x, y - 1, petal); wset(p, x, y + 1, petal);
      wset(p, x, y, petal === COLOR.white ? COLOR.gold : COLOR.white);
    } else {
      wset(p, x, y, petal); wset(p, x, y + 1, deep);
    }
  }
  return p;
}

function drawPath(look: Look, theme: Theme, variant: number): Pixels {
  const c = look.path;
  const dark = shade(c, -0.13), light = shade(c, 0.15), deep = shade(c, -0.28), glint = shade(c, 0.35);
  const p = blank(c);
  const rng = seeded(hashOf(`path${theme}${variant}`));
  for (let i = 0; i < 12; i++) wset(p, int(rng, S), int(rng, S), rng() < 0.5 ? dark : light);
  for (let i = 0; i < 4; i++) wset(p, int(rng, S), int(rng, S), glint);
  for (let i = 0; i < 4; i++) { // pebbles: lit top, shaded bottom, a little cast shadow
    const x = int(rng, S), y = int(rng, S);
    wset(p, x, y, glint); wset(p, x + 1, y, light);
    wset(p, x, y + 1, dark); wset(p, x + 1, y + 1, deep); wset(p, x + 2, y + 1, dark);
  }
  for (let i = 0; i < 2; i++) { const y = int(rng, S), x = int(rng, S); wset(p, x, y, deep); wset(p, x + 1, y, deep); wset(p, x + 2, y, dark); }
  return p;
}

function drawTallGrass(look: Look, theme: Theme): Pixels {
  const t = look.tall;
  const dark = shade(t, -0.22), deep = shade(t, -0.42), light = shade(t, 0.2), tip = shade(t, 0.42);
  const p = blank(dark);
  const rng = seeded(hashOf(`tall${theme}`));
  for (let i = 0; i < 8; i++) wset(p, int(rng, S), int(rng, S), deep);
  const tuft = (x: number, y: number, body: Rgb, edge: Rgb, top: Rgb) => {
    for (let k = 0; k < 6; k++) wset(p, x, y - k, k > 4 ? top : k > 1 ? body : edge); // centre blade
    for (const side of [-1, 1]) {
      wset(p, x + side, y, edge); wset(p, x + side, y - 1, body); wset(p, x + side, y - 2, body);
      wset(p, x + side * 2, y - 3, top);
    }
  };
  for (const x of [0, 4, 8, 12]) tuft(x + 2, 7, shade(t, -0.05), dark, light);
  for (const x of [0, 4, 8, 12]) tuft(x, 15, t, shade(t, -0.12), tip);
  return p;
}

function drawWater(look: Look, theme: Theme): Pixels {
  const w = look.water;
  const deep = shade(w, -0.2), darker = shade(w, -0.34), light = shade(w, 0.28), foam = shade(w, 0.62);
  const p = blank(w);
  const rng = seeded(hashOf(`water${theme}`));
  for (let i = 0; i < 10; i++) { const x = int(rng, S), y = int(rng, S); wset(p, x, y, deep); wset(p, x + 1, y, deep); }
  for (let i = 0; i < 4; i++) {
    const y = 1 + i * 4, x = (i * 7 + 2) % S, len = 4 + (i % 2);
    for (let k = 0; k < len; k++) wset(p, x + k, y, k === 0 || k === len - 1 ? light : foam);
    for (let k = 1; k < len - 1; k++) wset(p, x + k + 1, y + 1, deep);
    wset(p, x + len, y + 1, darker);
  }
  for (let i = 0; i < 3; i++) wset(p, int(rng, S), int(rng, S), foam);
  return p;
}

// ---------------------------------------------------------------- trees, roofs, walls, doors, signs

function drawTree(look: Look, theme: Theme): Pixels {
  const leaf = look.leaf;
  const grass = drawGrass(look, theme, 0);
  const rng = seeded(hashOf(`tree${theme}`));
  const outline = shade(leaf, -0.62);
  const shadow = shade(look.grass, -0.3);
  grass.ellipse(7.5, 14, 6, 1.6, shadow);
  // trunk
  const wood = look.trunk;
  grass.rect(6, 11, 4, 5, (x) => (x < 7 ? shade(wood, 0.18) : x > 8 ? shade(wood, -0.3) : wood));
  grass.set(5, 15, shade(wood, -0.2)); grass.set(10, 15, shade(wood, -0.3));
  grass.rect(6, 15, 4, 1, (x) => (x < 7 ? wood : shade(wood, -0.35)));
  // canopy: three lobes shaded as one round shape
  const canopy = new Pixels(S, S);
  const paint = round(leaf, 7.5, 5, 8, 7);
  canopy.ellipse(7.5, 6, 7.5, 5.6, paint);
  canopy.ellipse(3.5, 8.5, 3.6, 3.2, paint);
  canopy.ellipse(11.5, 8.5, 4, 3.2, paint);
  canopy.ellipse(7.5, 3, 5, 3.2, paint);
  const lightLeaf = shade(leaf, 0.42), darkLeaf = shade(leaf, -0.5);
  for (let i = 0; i < 9; i++) { // leaf clusters
    const x = 1 + int(rng, 14), y = 1 + int(rng, 11);
    const onLit = x + y < 14;
    const color = onLit ? lightLeaf : darkLeaf;
    if (canopy.get(x, y) !== null && canopy.get(x + 1, y) !== null) { canopy.set(x, y, color); canopy.set(x + 1, y, color); }
    if (canopy.get(x, y + 1) !== null && onLit) canopy.set(x, y + 1, shade(leaf, 0.2));
  }
  canopy.outline(outline);
  return grass.blit(canopy);
}

function drawRoof(look: Look, theme: Theme): Pixels {
  const base = look.roof;
  const p = blank(shade(base, -0.4));
  const rng = seeded(hashOf(`roof${theme}`));
  for (let row = 0; row < 4; row++) { // rows of shingles, each row shifted half a shingle
    const offset = (row % 2) * 4;
    for (let seg = 0; seg < 2; seg++) {
      const tone = pick(rng, [shade(base, 0.08), base, shade(base, -0.07)]);
      for (let dx = 0; dx < 8; dx++) {
        for (let dy = 0; dy < 4; dy++) {
          let color = dy === 0 ? shade(tone, 0.2) : dy === 1 ? shade(tone, 0.07) : dy === 3 ? shade(tone, -0.3) : tone;
          if (dx === 7 && dy < 2) color = shade(tone, -0.25);
          if (dy === 3 && (dx < 2 || dx > 5)) color = shade(base, -0.55); // scalloped bottom edge: the row below shows through
          if (dy === 2 && (dx === 0 || dx === 7)) color = shade(tone, -0.3);
          if (dx === 2 && dy === 1) color = shade(tone, 0.3);
          wset(p, seg * 8 + offset + dx, row * 4 + dy, color);
        }
      }
    }
  }
  return p;
}

function sidingWall(look: Look, theme: Theme): Pixels {
  const w = look.wall;
  const p = blank(w);
  const rng = seeded(hashOf(`wall${theme}`));
  for (let y = 2; y < 13; y++) if ((y - 2) % 3 === 2) p.rect(0, y, S, 1, shade(w, -0.1));
  for (let i = 0; i < 8; i++) p.set(int(rng, S), 2 + int(rng, 10), shade(w, rng() < 0.5 ? -0.06 : 0.06));
  p.rect(0, 0, S, 1, shade(w, -0.5)); // shadow under the roof's edge
  p.rect(0, 1, S, 1, shade(w, -0.3));
  p.rect(0, 2, S, 1, shade(w, -0.12));
  // stone foundation
  const stone = look.stone;
  p.rect(0, 13, S, 3, stone);
  p.rect(0, 13, S, 1, shade(stone, 0.2));
  p.rect(0, 15, S, 1, shade(stone, -0.3));
  for (const x of [3, 11]) p.rect(x, 14, 1, 1, shade(stone, -0.25));
  p.rect(7, 13, 1, 1, shade(stone, -0.25));
  p.set(5, 14, shade(stone, 0.12)); p.set(13, 14, shade(stone, 0.12));
  return p;
}

function drawHouseWall(look: Look, theme: Theme): Pixels {
  const p = sidingWall(look, theme);
  const frame = look.wood, trim = look.trim;
  p.rect(1, 3, 2, 8, trim); p.rect(13, 3, 2, 8, trim); // shutters
  p.rect(1, 3, 1, 8, shade(trim, 0.2)); p.rect(14, 3, 1, 8, shade(trim, -0.3));
  for (const y of [5, 7, 9]) { p.rect(1, y, 2, 1, shade(trim, -0.2)); p.rect(13, y, 2, 1, shade(trim, -0.25)); }
  p.rect(3, 3, 10, 8, shade(frame, -0.35)); // frame
  p.rect(3, 3, 10, 1, shade(frame, 0.2));
  p.rect(4, 4, 8, 6, frame);
  const glass = look.glass;
  for (const [x, y, w, h] of [[4, 4, 3, 2], [9, 4, 3, 2], [4, 7, 3, 3], [9, 7, 3, 3]] as const) {
    p.rect(x, y, w, h, (px, py) => (py === y + h - 1 ? shade(glass, -0.22) : px + py < x + y + 2 ? shade(glass, 0.45) : glass));
    p.set(x, y, COLOR.white);
  }
  p.rect(7, 4, 2, 6, shade(frame, 0.1));
  p.rect(4, 6, 8, 1, shade(frame, 0.1));
  p.rect(2, 11, 12, 1, shade(frame, 0.25)); // sill
  p.rect(3, 12, 10, 1, shade(frame, -0.2));
  const rng = seeded(hashOf(`box${theme}`));
  for (let x = 4; x < 12; x++) p.set(x, 11, shade(look.leaf, rng() < 0.5 ? 0.1 : -0.1));
  for (const x of [4, 6, 9, 11]) p.set(x, 11, pick(rng, look.flowers.length > 1 ? look.flowers : [rgb('#f08ab0'), COLOR.gold]));
  return p;
}

function drawDoor(look: Look, theme: Theme): Pixels {
  const p = sidingWall(look, theme);
  const wood = look.wood, trim = look.trim;
  p.rect(2, 2, 12, 14, shade(wood, -0.4)); // frame
  p.rect(2, 2, 12, 1, shade(wood, 0.1));
  p.rect(3, 3, 10, 13, wood);
  for (let x = 3; x < 13; x++) {
    const stripe = (x - 3) % 3 === 2;
    p.rect(x, 3, 1, 13, stripe ? shade(wood, -0.22) : x === 3 ? shade(wood, 0.16) : wood);
  }
  p.rect(4, 4, 8, 4, (x, y) => (y === 4 ? shade(wood, -0.3) : x === 4 ? shade(wood, -0.3) : shade(wood, 0.14))); // top panel
  p.rect(4, 9, 8, 5, (x, y) => (y === 9 ? shade(wood, -0.3) : x === 4 ? shade(wood, -0.3) : shade(wood, 0.1)));
  p.rect(2, 2, 1, 1, trim); p.rect(13, 2, 1, 1, trim);
  p.set(10, 9, COLOR.gold); p.set(10, 10, shade(COLOR.gold, -0.4)); // knob
  p.rect(1, 14, 14, 2, look.stone); // step
  p.rect(1, 14, 14, 1, shade(look.stone, 0.25));
  p.rect(1, 15, 14, 1, shade(look.stone, -0.3));
  return p;
}

function drawSign(look: Look, theme: Theme): Pixels {
  const p = drawGrass(look, theme, 0);
  const wood = look.wood;
  p.ellipse(7.5, 14, 5, 1.4, shade(look.grass, -0.3));
  p.rect(7, 8, 2, 7, (x) => (x === 7 ? shade(wood, 0.1) : shade(wood, -0.3)));
  const outline = shade(wood, -0.65);
  const board = new Pixels(S, S);
  board.rect(2, 2, 12, 7, (_x, y) => (y < 4 ? shade(wood, 0.3) : y > 6 ? shade(wood, -0.15) : shade(wood, 0.18)));
  board.rect(2, 2, 12, 1, shade(wood, 0.5));
  for (let y = 3; y < 8; y += 2) for (let x = 3; x < 13; x++) if ((x * 7 + y) % 5 !== 0) board.set(x, y, shade(wood, -0.5));
  for (const [x, y] of [[3, 2], [12, 2], [3, 8], [12, 8]] as const) board.set(x, y, shade(wood, -0.1));
  board.outline(outline);
  return p.blit(board);
}

// ---------------------------------------------------------------- interior tiles

function drawFloor(look: Look, theme: Theme): Pixels {
  const a = look.floorA, b = look.floorB;
  const p = blank(a);
  const rng = seeded(hashOf(`floor${theme}`));
  if (look.floor === 'checker') {
    for (let qy = 0; qy < 2; qy++) {
      for (let qx = 0; qx < 2; qx++) {
        const base = (qx + qy) % 2 === 0 ? a : b;
        p.rect(qx * 8, qy * 8, 8, 8, base);
        p.rect(qx * 8, qy * 8, 8, 1, shade(base, 0.2));
        p.rect(qx * 8, qy * 8, 1, 8, shade(base, 0.12));
        p.rect(qx * 8, qy * 8 + 7, 8, 1, shade(base, -0.22));
        p.rect(qx * 8 + 7, qy * 8, 1, 8, shade(base, -0.16));
        p.set(qx * 8 + 1, qy * 8 + 1, shade(base, 0.38));
        p.set(qx * 8 + 2 + int(rng, 4), qy * 8 + 2 + int(rng, 4), shade(base, 0.1));
        p.set(qx * 8 + 2 + int(rng, 4), qy * 8 + 2 + int(rng, 4), shade(base, -0.1));
      }
    }
  } else if (look.floor === 'planks') {
    for (let row = 0; row < 4; row++) {
      const base = [a, shade(a, 0.07), shade(a, -0.06), shade(a, 0.03)][row];
      const seam = (row * 5 + 3) % S;
      p.rect(0, row * 4, S, 4, base);
      p.rect(0, row * 4, S, 1, shade(base, 0.2));
      p.rect(0, row * 4 + 3, S, 1, shade(b, -0.3));
      p.rect(seam, row * 4, 1, 3, shade(b, -0.3));
      for (let i = 0; i < 3; i++) p.set(int(rng, S), row * 4 + 1 + int(rng, 2), shade(base, -0.13));
      p.set((seam + 5) % S, row * 4 + 1, shade(base, 0.12));
    }
  } else {
    // flagstones: four slabs with uneven seams
    p.rect(0, 0, S, S, a);
    const slabs: [number, number, number, number, Rgb][] = [[0, 0, 9, 7, a], [9, 0, 7, 9, b], [0, 7, 7, 9, b], [7, 9, 9, 7, a]];
    for (const [x, y, w, h, base] of slabs) {
      p.rect(x, y, w, h, base);
      p.rect(x, y, w, 1, shade(base, 0.18));
      p.rect(x, y, 1, h, shade(base, 0.1));
      p.rect(x, y + h - 1, w, 1, shade(base, -0.25));
      p.rect(x + w - 1, y, 1, h, shade(base, -0.2));
      p.set(x + 2 + int(rng, Math.max(1, w - 4)), y + 2 + int(rng, Math.max(1, h - 4)), shade(base, -0.1));
    }
  }
  return p;
}

function drawInnerWall(look: Look, theme: Theme): Pixels {
  const w = look.inWall;
  const rng = seeded(hashOf(`inwall${theme}`));
  const p = blank(w);
  if (theme === 'hall' || theme === 'route') {
    const mortar = shade(w, -0.42);
    p.rect(0, 0, S, S, mortar);
    for (let row = 0; row < 3; row++) {
      const off = (row % 2) * 4;
      for (let seg = 0; seg < 2; seg++) {
        const tone = shade(w, (rng() - 0.5) * 0.22);
        for (let dx = 0; dx < 7; dx++) {
          for (let dy = 0; dy < 4; dy++) {
            wset(p, seg * 8 + off + dx, row * 4 + dy, dy === 0 ? shade(tone, 0.22) : dy === 3 ? shade(tone, -0.2) : tone);
          }
        }
      }
    }
    p.rect(0, 12, S, 1, mortar);
    p.rect(0, 13, S, 2, look.inAccent);
    p.rect(0, 13, S, 1, shade(look.inAccent, 0.3));
    p.rect(0, 14, S, 1, shade(look.inAccent, -0.2));
    p.rect(0, 15, S, 1, shade(w, -0.6));
    for (const x of [2, 7, 12]) p.set(x, 13, COLOR.gold);
  } else if (theme === 'rest') {
    p.rect(0, 0, S, 11, w);
    for (const [x, y] of [[3, 2], [11, 7]] as const) { // a small heart on the wallpaper
      for (const [dx, dy] of [[0, 0], [2, 0], [-1, 1], [0, 1], [1, 1], [2, 1], [3, 1], [0, 2], [1, 2], [2, 2], [1, 3]] as const) p.set(x + dx, y + dy, shade(w, 0.45));
      p.set(x, y, COLOR.white);
    }
    p.rect(0, 0, S, 1, shade(w, 0.18));
    p.rect(0, 10, S, 1, shade(look.wood, 0.3)); // rail
    p.rect(0, 11, S, 1, look.wood);
    p.rect(0, 12, S, 4, look.floorA); // white wainscot
    p.rect(0, 12, S, 1, shade(look.floorA, -0.12));
    for (const x of [0, 8]) p.rect(x + 1, 13, 6, 2, shade(look.floorA, -0.08));
    p.rect(0, 15, S, 1, shade(look.wood, -0.1));
  } else if (theme === 'shop') {
    p.rect(0, 0, S, 9, w);
    for (let x = 0; x < S; x += 8) { p.rect(x + 2, 0, 2, 9, look.inAccent); p.rect(x + 2, 0, 1, 9, shade(look.inAccent, 0.2)); }
    p.rect(0, 9, S, 1, shade(look.wood, 0.3));
    p.rect(0, 10, S, 6, look.wood);
    for (const x of [0, 5, 10]) { p.rect(x, 10, 1, 6, shade(look.wood, -0.35)); p.rect(x + 1, 10, 1, 6, shade(look.wood, 0.14)); }
    p.rect(0, 15, S, 1, shade(look.wood, -0.4));
  } else {
    for (let row = 0; row < 4; row++) { // town: log wall
      p.rect(0, row * 4, S, 4, row % 2 === 0 ? w : shade(w, -0.07));
      p.rect(0, row * 4, S, 1, shade(w, 0.22));
      p.rect(0, row * 4 + 3, S, 1, shade(w, -0.42));
      for (let i = 0; i < 3; i++) p.set(int(rng, S), row * 4 + 1 + int(rng, 2), shade(w, -0.18));
    }
  }
  return p;
}

function drawPillar(look: Look, theme: Theme): Pixels {
  const p = drawFloor(look, theme);
  const c = look.pillar;
  p.ellipse(10, 14, 6, 1.5, shade(look.floorB, -0.4)); // cast shadow
  const col = new Pixels(S, S);
  col.rect(3, 0, 10, 3, (x, y) => (y === 0 ? shade(c, 0.3) : y === 2 ? shade(c, -0.3) : x < 5 ? shade(c, 0.12) : c)); // capital
  col.rect(5, 3, 6, 10, (x) => [shade(c, 0.35), shade(c, 0.2), c, c, shade(c, -0.2), shade(c, -0.38)][x - 5]);
  col.rect(7, 3, 1, 10, shade(c, -0.1));
  col.rect(3, 13, 10, 3, (x, y) => (y === 13 ? shade(c, 0.3) : y === 15 ? shade(c, -0.45) : x < 5 ? shade(c, 0.1) : shade(c, -0.12)));
  col.rect(5, 3, 6, 1, shade(c, -0.4));
  col.outline(shade(look.inWall, -0.45));
  return p.blit(col);
}

function drawHealer(look: Look, theme: Theme): Pixels {
  const p = drawFloor(look, theme);
  p.ellipse(8, 14, 6.5, 1.4, shade(look.floorB, -0.35));
  const m = new Pixels(S, S);
  const white = COLOR.white, pink = look.floorB;
  m.rect(2, 4, 12, 11, (x, y) => (y > 12 ? shade(white, -0.3) : x > 11 ? shade(white, -0.16) : x < 4 ? shade(white, 0.0) : shade(white, -0.04)));
  m.rect(3, 2, 10, 3, (_x, y) => (y === 2 ? shade(pink, 0.3) : pink));
  m.rect(3, 4, 10, 1, shade(pink, -0.25));
  m.set(5, 3, rgb('#4cd964')); m.set(8, 3, COLOR.gold); m.set(11, 3, COLOR.hp.bad);
  m.rect(4, 6, 8, 6, shade(white, -0.18));
  for (const [dx, dy] of [[0, 0], [1, 0], [3, 0], [4, 0], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [1, 2], [2, 2], [3, 2], [2, 3]] as const) {
    m.set(5 + dx, 7 + dy, look.inAccent);
  }
  m.set(5, 7, shade(look.inAccent, 0.3));
  m.rect(4, 12, 8, 1, look.wood);
  m.outline(shade(look.inAccent, -0.6));
  return p.blit(m);
}

function drawShelf(look: Look, theme: Theme): Pixels {
  const p = drawFloor(look, theme);
  const rng = seeded(hashOf(`shelf${theme}`));
  p.ellipse(8, 14.5, 7, 1.2, shade(look.floorB, -0.4));
  const wood = look.wood;
  const s = new Pixels(S, S);
  s.rect(1, 1, 14, 14, shade(wood, -0.38));
  const goods = [rgb('#e5483a'), rgb('#3d6fcf'), rgb('#4cae5a'), COLOR.gold, rgb('#b05ad0'), COLOR.white];
  for (const shelfY of [5, 9, 13]) {
    let x = 2;
    while (x < 13) {
      const w = 2 + int(rng, 2), h = 2 + int(rng, 2), color = pick(rng, goods);
      s.rect(x, shelfY - h, w, h, (px, py) => (py === shelfY - h ? shade(color, 0.3) : px === x ? shade(color, 0.14) : px === x + w - 1 ? shade(color, -0.3) : color));
      x += w + 1;
    }
    s.rect(1, shelfY, 14, 1, shade(wood, 0.12));
    if (shelfY < 13) s.rect(1, shelfY + 1, 14, 1, shade(wood, -0.55));
  }
  s.rect(1, 1, 14, 1, shade(wood, 0.25));
  s.rect(1, 14, 14, 1, shade(wood, -0.2));
  s.outline(shade(wood, -0.7));
  return p.blit(s);
}

function drawMat(look: Look, theme: Theme): Pixels {
  const p = drawFloor(look, theme);
  const c = look.mat;
  p.rect(0, 4, S, 12, c);
  p.rect(0, 4, S, 1, shade(c, 0.3));
  p.rect(0, 5, S, 1, shade(c, -0.25));
  for (let x = 0; x < S; x++) {
    p.set(x, 7, x % 4 < 2 ? COLOR.cream : shade(c, 0.2));
    p.set(x, 12, x % 4 < 2 ? shade(c, 0.2) : COLOR.cream);
    p.set(x, 9, shade(c, -0.18)); p.set(x, 10, shade(c, -0.18));
  }
  p.rect(0, 15, S, 1, shade(c, -0.35));
  p.rect(0, 3, S, 1, shade(look.floorB, -0.35)); // soft shadow above the mat
  return p;
}

/**
 * One 16x16, fully opaque tile. `tile` is a character from the maps (see world.ts); `theme` is the area's colour mood.
 * `variant` (any integer) picks a different ground speckle, so a caller can vary grass and paths by position.
 */
export function drawTile(tile: string, theme: Theme, variant = 0): Pixels {
  const look = LOOKS[theme];
  const v = Math.abs(Math.floor(variant)) % 4;
  switch (tile) {
    case '.': return drawGrass(look, theme, v);
    case ',': return drawPath(look, theme, v);
    case ';': return drawTallGrass(look, theme);
    case 'T': return drawTree(look, theme);
    case 'W': return drawWater(look, theme);
    case 'R': return drawRoof(look, theme);
    case 'H': return drawHouseWall(look, theme);
    case 'D': return drawDoor(look, theme);
    case 'S': return drawSign(look, theme);
    case 'F': return drawFloor(look, theme);
    case 'B': return drawInnerWall(look, theme);
    case 'P': return theme === 'rest' ? drawHealer(look, theme) : theme === 'shop' ? drawShelf(look, theme) : drawPillar(look, theme);
    case 'M': return drawMat(look, theme);
    default: return drawGrass(look, theme, v);
  }
}

// ---------------------------------------------------------------- people

export type PersonFrame = 'down-0' | 'down-1' | 'up-0' | 'up-1' | 'side-0' | 'side-1';
export interface Outfit { hair: number; skin: number; top: number; bottom: number; accent: number }

export const OUTFITS: Record<'hero' | 'villager' | 'villagerAlt' | 'keeper' | 'leader' | 'nurse' | 'clerk', Outfit> = {
  hero: { hair: rgb('#2d2a3a'), skin: COLOR.skin, top: rgb('#e8873a'), bottom: rgb('#3c5a4a'), accent: rgb('#2fb8a8') },
  villager: { hair: rgb('#a8742c'), skin: COLOR.skin, top: rgb('#78b84a'), bottom: rgb('#7a6240'), accent: rgb('#f2c740') },
  villagerAlt: { hair: rgb('#b8481e'), skin: rgb('#f6cfae'), top: rgb('#d8689e'), bottom: rgb('#8a5aa8'), accent: rgb('#7fb8f4') },
  keeper: { hair: rgb('#2a2a3c'), skin: rgb('#d9a07c'), top: rgb('#d8473c'), bottom: rgb('#3e4258'), accent: rgb('#f2c740') },
  leader: { hair: rgb('#cfd6e6'), skin: rgb('#e0a882'), top: rgb('#2f4ea8'), bottom: rgb('#232a4c'), accent: rgb('#f2c740') },
  nurse: { hair: rgb('#a8502a'), skin: COLOR.skin, top: rgb('#f4a0b8'), bottom: rgb('#f4f0ee'), accent: rgb('#e5483a') },
  clerk: { hair: rgb('#3c3a3a'), skin: rgb('#e8b690'), top: rgb('#f4eed6'), bottom: rgb('#5a6e3a'), accent: rgb('#3fa85a') },
};

type Rows = Record<number, string>;
// Letters: h hair, g hair light, s skin, d skin shade, e eye, t top, u top shade, b bottom, k shoe/belt,
// a accent, A accent shade, C accent light, w white. '.' is empty in a base picture and "keep" in an overlay.
const BASE: Record<PersonFrame, string[]> = {
  'down-0': [
    '................', '.....hhhhhh.....', '....hhhhhhhh....', '...hhghhhhhhh...', '...hhhhhhhhhh...',
    '...hhsssssshh...', '...hssessessh...', '....sssddsss....', '.....ttaatt.....', '...tttttttttt...',
    '...tuttttttut...', '...skkkkkkkks...', '....bbbbbbbb....', '....bbb..bbb....', '....kkk..kkk....', '................',
  ],
  'down-1': [
    '................', '.....hhhhhh.....', '....hhhhhhhh....', '...hhghhhhhhh...', '...hhhhhhhhhh...',
    '...hhsssssshh...', '...hssessessh...', '....sssddsss....', '.....ttaatt.....', '...tttttttttt...',
    '...tuttttttut...', '...skkkkkkkks...', '....bbbbbbbb....', '....bbb..kkk....', '....kkk.........', '................',
  ],
  'up-0': [
    '................', '.....hhhhhh.....', '....hhhhhhhh....', '...hhghhhhhhh...', '...hhhhhhhhhh...',
    '...hhhhhhhhhh...', '...hhhhhhhhhh...', '....hhhhhhhh....', '.....ttddtt.....', '...tttttttttt...',
    '...tuttttttut...', '...skkkkkkkks...', '....bbbbbbbb....', '....bbb..bbb....', '....kkk..kkk....', '................',
  ],
  'up-1': [
    '................', '.....hhhhhh.....', '....hhhhhhhh....', '...hhghhhhhhh...', '...hhhhhhhhhh...',
    '...hhhhhhhhhh...', '...hhhhhhhhhh...', '....hhhhhhhh....', '.....ttddtt.....', '...tttttttttt...',
    '...tuttttttut...', '...skkkkkkkks...', '....bbbbbbbb....', '....bbb..kkk....', '....kkk.........', '................',
  ],
  'side-0': [
    '................', '.....hhhhhh.....', '....hhhhhhhhh...', '...hhghhhhhhh...', '...hhhhhhhhhh...',
    '...sssshhhhhh...', '...ssessshhhh...', '....sdsssshh....', '.....ttattt.....', '....tttttttt....',
    '....ttuuuttt....', '....kkssskkk....', '.....bbbbbb.....', '.....bbbbbb.....', '...kkkkkkk......', '................',
  ],
  'side-1': [
    '................', '.....hhhhhh.....', '....hhhhhhhhh...', '...hhghhhhhhh...', '...hhhhhhhhhh...',
    '...sssshhhhhh...', '...ssessshhhh...', '....sdsssshh....', '.....ttattt.....', '....tttttttt....',
    '....ttuuuttt....', '....kkssskkk....', '.....bbbbbb.....', '....bb....bb....', '...kkk....kkk...', '................',
  ],
};

type Kind = keyof typeof OUTFITS;
type Facing = 'down' | 'up' | 'side';
/** Extra rows drawn over the base picture per outfit and facing: caps, headbands, aprons, capes. */
const OVERLAY: Record<Kind, Record<Facing, Rows>> = {
  hero: {
    down: { 1: '.....aaaaaa.....', 2: '....aaawwaaa....', 3: '...aaCaaaaaaa...', 4: '...AAAAAAAAAA...' },
    up: { 1: '.....aaaaaa.....', 2: '....aaaaaaaa....', 3: '...aaCaaaaaaa...', 4: '...aaaaaaaaaa...', 5: '...AAAAAAAAAA...' },
    side: { 1: '.....aaaaaa.....', 2: '....aaaaaaaaa...', 3: '...aaCaaaaaaa...', 4: '.AAAAAAaaaaaa...' },
  },
  villager: { down: {}, up: {}, side: {} },
  villagerAlt: {
    down: { 2: '..........aa....', 7: '...h........h...', 8: '....h......h....' },
    up: { 2: '..........aa....', 8: '....hhhhhhhh....', 9: '...thhhhhhhht...' },
    side: { 2: '..........aa....', 8: '........hhhh....', 9: '........hhhh....' },
  },
  keeper: {
    down: { 4: '...aaaaaaaaaa...' },
    up: { 4: '...aaaaaaaaaa...' },
    side: { 4: '...aaaaaaaaaa...' },
  },
  leader: {
    down: { 1: '....h.hhhh.h....', 8: '....aaaaaaaa....', 9: '...aattttttaa...' },
    up: { 1: '....h.hhhh.h....', 9: '..aaaaaaaaaaaa..', 10: '..aAaaaaaaaaAa..', 11: '..aaaaaaaaaaaa..', 12: '..AaaaaaaaaaaA..' },
    side: { 1: '....h.hhhh.h....', 8: '.....aaaaa......', 9: '.........aaaaa..', 10: '.........aAaaa..', 11: '.........aaaa...' },
  },
  nurse: {
    down: { 1: '.....wwwwww.....', 2: '....wwwaawww....', 9: '...tttwwwwttt...', 10: '...tutwaawtut...', 11: '...swwwwwwwws...' },
    up: { 1: '.....wwwwww.....', 2: '....wwwwwwww....', 10: '...tuttaattut...' },
    side: { 1: '.....wwwwww.....', 2: '....wwaawwwww...', 9: '....wwtttttt....', 10: '....wwuuuttt....' },
  },
  clerk: {
    down: { 8: '.....ttwwtt.....', 9: '...ttaaaaaatt...', 10: '...tuaaaaaaut...', 11: '...saaaaaaaas...', 12: '....aaaaaaaa....' },
    up: { 10: '...tuttaattut...' },
    side: { 9: '....aatttttt....', 10: '....aauuuttt....', 11: '....aaasssaaa...' },
  },
};

const kindOf = (outfit: Outfit): Kind => (Object.keys(OUTFITS) as Kind[]).find((k) => OUTFITS[k] === outfit) ?? 'villager';

export function drawPerson(frame: PersonFrame, outfit: Outfit): Pixels {
  const kind = kindOf(outfit);
  const facing = frame.split('-')[0] as Facing;
  const rows = BASE[frame].map((r) => r.split(''));
  for (const [row, text] of Object.entries(OVERLAY[kind][facing])) {
    text.split('').forEach((ch, x) => { if (ch !== '.') rows[Number(row)][x] = ch; });
  }
  const { hair, skin, top, bottom, accent } = outfit;
  const colors: Record<string, Rgb> = {
    h: hair, g: shade(hair, 0.28), s: skin, d: shade(skin, -0.16), e: COLOR.ink, w: COLOR.white,
    t: top, u: shade(top, -0.24), b: bottom, k: mix(bottom, COLOR.ink, 0.6),
    a: accent, A: shade(accent, -0.32), C: shade(accent, 0.38),
  };
  const p = new Pixels(S, S);
  rows.forEach((row, y) => row.forEach((ch, x) => { if (ch !== '.') p.set(x, y, colors[ch] ?? COLOR.ink); }));
  return p.outline(COLOR.outline);
}

// ---------------------------------------------------------------- scenery helpers

const W = 160;

function ellipseCloud(p: Pixels, cx: number, cy: number, s: number, light: Rgb, shadow: Rgb): void {
  const lobes: [number, number, number, number][] = [[0, 0, 11, 4], [-9, 2, 7, 3], [9, 2, 8, 3], [2, -3, 7, 4], [-4, -1, 6, 3]];
  for (const [dx, dy, rx, ry] of lobes) {
    p.ellipse(cx + dx * s, cy + dy * s, rx * s, ry * s, (_x, y) => (y > cy + 1.6 * s ? shadow : light));
  }
}

/** A band of rolling hills: the ridge height per column, filled down to `bottom`. */
function hills(p: Pixels, base: number, waves: [number, number, number][], bottom: number, body: Rgb, rim: Rgb, deep: Rgb): void {
  for (let x = 0; x < p.width; x++) {
    let h = base;
    for (const [amp, freq, phase] of waves) h += Math.sin(x * freq + phase) * amp;
    const top = Math.round(h);
    for (let y = top; y < bottom; y++) {
      const d = y - top;
      p.set(x, y, d === 0 ? rim : d < 3 ? mix(rim, body, d / 3) : y > bottom - 5 ? mix(body, deep, 0.5) : body);
    }
  }
}

function smallTree(p: Pixels, x: number, y: number, r: number, leaf: Rgb, trunk: Rgb): void {
  p.rect(x, y - 1, Math.max(1, Math.round(r / 3)), Math.max(2, Math.round(r * 0.9)), trunk);
  p.ellipse(x + 0.5, y - r + 0.5, r, r * 1.1, round(leaf, x, y - r, r, r * 1.1));
}

function tuft(p: Pixels, x: number, y: number, size: number, body: Rgb, light: Rgb, deep: Rgb): void {
  for (let k = 0; k < size; k++) { p.set(x, y - k, k === size - 1 ? light : body); p.set(x - 1 - (k > 0 ? 1 : 0), y - Math.max(0, k - 1), k > 1 ? light : body); p.set(x + 1 + (k > 0 ? 1 : 0), y - Math.max(0, k - 1), body); }
  p.set(x, y + 1, deep);
}

function perspectiveFloor(
  p: Pixels, top: number, horizon: number, k: number, tileW: number, tileD: number,
  colorAt: (row: number, col: number, edgeX: boolean, edgeY: boolean, near: number) => Rgb,
): void {
  const cell = (x: number, y: number): [number, number] => {
    const depth = k / (y - horizon);
    return [Math.floor(depth / tileD), Math.floor(((x - W / 2 + 0.5) * depth) / tileW)];
  };
  for (let y = top; y < p.height; y++) {
    for (let x = 0; x < p.width; x++) {
      const [row, col] = cell(x, y);
      const edgeX = cell(x - 1, y)[1] !== col;
      const edgeY = cell(x, y - 1)[0] !== row;
      p.set(x, y, colorAt(row, col, edgeX, edgeY, (y - top) / (p.height - top)));
    }
  }
}

function bricks(p: Pixels, y0: number, y1: number, base: Rgb, seed: number, brickH = 6, brickW = 14): void {
  const rng = seeded(seed);
  const mortar = shade(base, -0.4);
  for (let row = 0, y = y0; y < y1; row++, y += brickH) {
    const off = (row % 2) * (brickW / 2);
    for (let x = -off; x < p.width; x += brickW) {
      const tone = shade(base, (rng() - 0.5) * 0.2);
      for (let dy = 0; dy < brickH; dy++) {
        for (let dx = 0; dx < brickW; dx++) {
          const px = x + dx, py = y + dy;
          if (py >= y1) continue;
          const color = dx === brickW - 1 || dy === brickH - 1 ? mortar : dy === 0 ? shade(tone, 0.14) : dy === brickH - 2 ? shade(tone, -0.14) : tone;
          p.set(px, py, color);
        }
      }
    }
  }
}

function banner(p: Pixels, x: number, y: number, w: number, h: number, body: Rgb): void {
  const gold = COLOR.gold;
  const cx = x + w / 2;
  p.polygon([[x, y], [x + w, y], [x + w, y + h], [cx, y + h - 6], [x, y + h]], (px) => (px < x + 2 ? shade(body, 0.22) : px >= x + w - 3 ? shade(body, -0.25) : body));
  p.rect(x - 2, y, w + 4, 3, (_px, py) => (py === y ? shade(gold, 0.35) : py === y + 2 ? shade(gold, -0.4) : gold)); // rod
  p.rect(x + 1, y + 4, 1, h - 10, gold); p.rect(x + w - 2, y + 4, 1, h - 10, shade(gold, -0.3));
  const my = y + Math.floor(h / 2) - 2;
  p.polygon([[cx, my - 7], [cx + 5, my], [cx, my + 7], [cx - 5, my]], (_px, py) => (py < my ? shade(gold, 0.2) : shade(gold, -0.15)));
  p.polygon([[cx, my - 3], [cx + 2, my], [cx, my + 3], [cx - 2, my]], shade(body, -0.35));
  p.set(Math.floor(cx), my - 1, COLOR.white);
}

function column(p: Pixels, x: number, w: number, y0: number, y1: number, base: Rgb): void {
  const profile = [0.38, 0.28, 0.15, 0.05, 0, -0.08, -0.18, -0.3, -0.42];
  for (let i = 0; i < w; i++) {
    const t = profile[Math.min(profile.length - 1, Math.floor((i / w) * profile.length))];
    const flute = i % 5 === 2 ? -0.08 : 0;
    p.rect(x + i, y0, 1, y1 - y0, shade(base, t + flute));
  }
  p.rect(x - 2, y0, w + 4, 4, (px, py) => shade(base, py === y0 ? 0.4 : py === y0 + 3 ? -0.4 : px < x + w / 2 ? 0.12 : -0.12));
  p.rect(x - 3, y0 + 4, w + 6, 2, (px) => shade(base, px < x + w / 2 ? 0.0 : -0.3));
  p.rect(x - 3, y1 - 6, w + 6, 2, (px) => shade(base, px < x + w / 2 ? 0.2 : -0.2));
  p.rect(x - 4, y1 - 4, w + 8, 4, (px, py) => shade(base, py === y1 - 4 ? 0.35 : py === y1 - 1 ? -0.5 : px < x + w / 2 ? 0.05 : -0.22));
}

// ---------------------------------------------------------------- battle backdrops (160x108)

const BG_H = 108;

function skyAndClouds(p: Pixels, height: number, colors: Rgb[], seed: number, clouds: [number, number, number][]): void {
  bands(p, 0, 0, W, height, colors);
  const rng = seeded(seed);
  for (const [x, y, s] of clouds) ellipseCloud(p, x + int(rng, 3), y, s, COLOR.white, rgb('#c8e4f4'));
}

function outdoorBackground(theme: 'route' | 'town'): Pixels {
  const p = new Pixels(W, BG_H);
  const route = theme === 'route';
  skyAndClouds(
    p, route ? 56 : 66,
    route ? [rgb('#52acea'), rgb('#74c2f2'), rgb('#98d6f6'), rgb('#bce8fa'), rgb('#dff4fb')] : [rgb('#5fb4ec'), rgb('#80c8f2'), rgb('#a4dcf6'), rgb('#c8eefa'), rgb('#f2f6e4')],
    route ? 7 : 11,
    route ? [[22, 12, 1], [104, 8, 1.3], [66, 26, 0.8], [140, 30, 0.8]] : [[30, 10, 1.2], [112, 14, 1], [78, 28, 0.7]],
  );
  if (route) {
    hills(p, 50, [[4, 0.045, 0.5], [3, 0.11, 2]], 70, rgb('#7fc0a4'), rgb('#b4e0c4'), rgb('#6ab08e'));
    hills(p, 56, [[5, 0.06, 3], [2, 0.17, 1]], 76, rgb('#5faf68'), rgb('#9fdc7a'), rgb('#4a9a5c'));
    const rng = seeded(31);
    for (let x = 2; x < W; x += 5 + int(rng, 6)) { // a ragged tree line on the far hill
      const r = 3 + int(rng, 3);
      smallTree(p, x, 62 + int(rng, 4), r, rgb(rng() < 0.5 ? '#3f9a50' : '#348a48'), rgb('#5a4028'));
    }
  } else {
    hills(p, 54, [[3, 0.05, 1], [2, 0.14, 4]], 70, rgb('#86c48c'), rgb('#b8e4b0'), rgb('#76b47c'));
    const rng = seeded(41); // a row of cottages in the distance
    for (let x = 4; x < W - 14; x += 22 + int(rng, 10)) {
      const w = 15 + int(rng, 5), top = 50 + int(rng, 4);
      const roof = pick(rng, [COLOR.roofRed, COLOR.roofBlue, rgb('#d68a3a')]);
      p.rect(x, top + 6, w, 12, (px, py) => (py > top + 14 ? rgb('#a79a7c') : px > x + w - 4 ? rgb('#d9c9a2') : rgb('#f3e6c6')));
      p.polygon([[x - 2, top + 7], [x + w / 2, top - 2], [x + w + 2, top + 7]], (px) => (px > x + w / 2 ? shade(roof, -0.2) : roof));
      p.rect(x + 3, top + 9, 3, 4, rgb('#8fd0f0')); p.rect(x + w - 7, top + 9, 3, 4, rgb('#8fd0f0'));
      p.rect(x + Math.floor(w / 2) - 1, top + 11, 3, 7, rgb('#8a5a32'));
      p.rect(x + w - 5, top - 2, 3, 6, rgb('#a8604a'));
    }
    for (let x = 12; x < W; x += 29) smallTree(p, x, 68, 5, rgb('#3fae42'), rgb('#6a4a2a'));
  }
  // the field: mown stripes that fan out from the horizon
  const grassA = route ? rgb('#4aa83e') : rgb('#6cc84e'), grassB = route ? rgb('#3f9a38') : rgb('#5fbf4a');
  for (let y = 70; y < BG_H; y++) {
    for (let x = 0; x < W; x++) {
      const stripe = Math.floor((x - 80) / (4 + (y - 44) * 0.5));
      const base = Math.abs(stripe) % 2 === 0 ? grassA : grassB;
      const lit = (y - 70) % 12 < 2 ? 0.05 : 0;
      p.set(x, y, shade(base, lit + (y > 98 ? -0.08 : 0) - (y - 70) * 0.0016));
    }
  }
  p.rect(0, 70, W, 1, route ? rgb('#8fdc66') : rgb('#a8e47c'));
  if (!route) { // a tan cobbled path across the front
    for (let y = 86; y < BG_H; y++) {
      for (let x = 0; x < W; x++) {
        const row = Math.floor((y - 86) / 5), col = Math.floor((x + (row % 2) * 6) / 12);
        const edge = (y - 86) % 5 === 4 || (x + (row % 2) * 6) % 12 === 11;
        const tone = shade(rgb('#dcc08a'), ((col * 7 + row * 13) % 5 - 2) * 0.04);
        p.set(x, y, edge ? rgb('#b89a64') : (y - 86) % 5 === 0 ? shade(tone, 0.14) : tone);
      }
    }
    p.rect(0, 85, W, 1, rgb('#4a9a3a'));
  }
  const rng = seeded(route ? 53 : 59);
  for (let i = 0; i < 70; i++) { // tufts and flowers, bigger toward the front
    const y = 74 + int(rng, 32), x = int(rng, W);
    if (!route && y > 85) continue;
    const size = 1 + Math.floor((y - 74) / 11);
    tuft(p, x, y, size + 1, shade(grassB, -0.15), shade(grassA, 0.28), shade(grassB, -0.4));
  }
  for (let i = 0; i < (route ? 34 : 12); i++) {
    const y = 74 + int(rng, route ? 32 : 10), x = int(rng, W);
    const petal = pick(rng, [COLOR.white, COLOR.gold, rgb('#f08ab0'), rgb('#9bc2ff')]);
    p.set(x, y, petal); p.set(x + 1, y, petal); p.set(x, y + 1, petal); p.set(x + 1, y + 1, COLOR.gold);
  }
  // bushes tucked in the corners
  for (const [cx, cy, r] of [[4, 100, 11], [155, 98, 12], [143, 104, 8]] as const) {
    p.ellipse(cx, cy, r, r * 0.7, round(route ? rgb('#2f8a3a') : rgb('#3fae42'), cx, cy, r, r * 0.7));
  }
  return p;
}

type RoomKind = 'hall' | 'rest' | 'shop';

function roomBackground(kind: RoomKind): Pixels {
  const p = new Pixels(W, BG_H);
  const look = LOOKS[kind];
  const WALL_H = 44;
  const rng = seeded(hashOf(`room${kind}`));
  if (kind === 'hall') {
    bricks(p, 0, WALL_H, rgb('#34437a'), 77, 6, 14);
    p.rect(0, 0, W, 4, (_x, y) => shade(rgb('#34437a'), y === 3 ? 0.15 : -0.45)); // cornice
    p.rect(0, 36, W, 8, (_x, y) => shade(rgb('#6a789c'), y === 36 ? 0.2 : y > 41 ? -0.35 : 0)); // plinth
    // tall arched window in the middle
    p.rect(59, 8, 42, 34, (_x, y) => (y > 40 ? shade(rgb('#6a789c'), -0.4) : shade(rgb('#aeb8d4'), 0)));
    p.ellipse(80, 20, 20, 12, shade(rgb('#aeb8d4'), 0.05));
    bands(p, 62, 14, 36, 4, [rgb('#7ab8f0')]);
    p.ellipse(80, 20, 17, 10, rgb('#6aa8e8'));
    p.rect(63, 20, 34, 20, rgb('#6aa8e8'));
    bands(p, 63, 12, 34, 28, [rgb('#4a90e0'), rgb('#6aaaf0'), rgb('#9ccaf6'), rgb('#cfe6fa')]);
    p.ellipse(80, 20, 17, 10, (_x, y) => (y < 16 ? rgb('#4a90e0') : y < 22 ? rgb('#6aaaf0') : rgb('#9ccaf6')));
    p.rect(79, 10, 2, 30, rgb('#aeb8d4'));
    p.rect(63, 25, 34, 2, rgb('#aeb8d4'));
    ellipseCloud(p, 72, 31, 0.45, COLOR.white, rgb('#c8e4f4'));
    p.rect(59, 38, 42, 3, rgb('#aeb8d4'));
    banner(p, 24, 4, 17, 34, rgb('#c8403a'));
    banner(p, 119, 4, 17, 34, rgb('#c8403a'));
    for (const tx of [52, 108]) { // torches
      p.rect(tx, 18, 2, 8, rgb('#4a3a2a')); p.rect(tx - 2, 17, 6, 2, rgb('#6a5a48'));
      p.ellipse(tx + 1, 13, 2.4, 3.8, rgb('#f08a30')); p.ellipse(tx + 1, 14, 1.2, 2.2, rgb('#fbe070'));
    }
    perspectiveFloor(p, WALL_H, 14, 360, 70, 1, (row, col, edgeX, edgeY, near) => {
      const base = (row + col) % 2 === 0 ? look.floorA : look.floorB;
      const lit = shade(base, 0.12 - near * 0.1);
      return edgeY ? shade(base, 0.28) : edgeX ? shade(base, -0.3) : (near < 0.2 ? mix(lit, rgb('#34437a'), 0.2) : lit);
    });
    p.rect(0, WALL_H, W, 1, rgb('#222c58'));
    for (const tx of [52, 108]) glow(p, tx + 1, 15, 13, rgb('#ffb050'), 0.6);
    column(p, 4, 10, 0, BG_H, rgb('#dfe6f4'));
    column(p, 146, 10, 0, BG_H, rgb('#dfe6f4'));
  } else if (kind === 'rest') {
    p.rect(0, 0, W, WALL_H, look.inWall);
    for (let y = 0; y < 34; y += 11) {
      for (let x = (y / 11 % 2) * 8; x < W; x += 16) { // hearts on the wallpaper
        for (const [dx, dy] of [[0, 0], [2, 0], [-1, 1], [0, 1], [1, 1], [2, 1], [3, 1], [0, 2], [1, 2], [2, 2], [1, 3]] as const) p.set(x + dx, y + 4 + dy, rgb('#f9d2dd'));
      }
    }
    p.rect(0, 0, W, 3, rgb('#e48aa6')); p.rect(0, 3, W, 1, rgb('#c06a86'));
    p.rect(0, 33, W, 2, look.wood); p.rect(0, 33, W, 1, shade(look.wood, 0.3));
    p.rect(0, 35, W, 9, rgb('#fff4f2'));
    for (let x = 0; x < W; x += 20) { p.rect(x + 2, 37, 16, 5, rgb('#f1e0e0')); p.rect(x + 2, 37, 16, 1, shade(rgb('#f1e0e0'), -0.1)); }
    p.rect(0, 43, W, 1, shade(look.wood, -0.1));
    // a window with curtains
    p.rect(56, 8, 48, 26, shade(look.wood, -0.35));
    bands(p, 58, 10, 44, 22, [rgb('#7ac4f4'), rgb('#a4dcf8'), rgb('#cdeefa')]);
    ellipseCloud(p, 78, 22, 0.55, COLOR.white, rgb('#c8e4f4'));
    p.rect(79, 10, 2, 22, look.wood); p.rect(58, 20, 44, 2, look.wood);
    for (const [x, dir] of [[52, 1], [98, -1]] as const) {
      p.polygon([[x, 6], [x + 10 * dir, 6], [x + 10 * dir, 34], [x + 5 * dir, 38], [x, 34]], (px) => (Math.abs(px - x) % 4 < 2 ? rgb('#fbf8ee') : rgb('#f4c4d0')));
    }
    p.rect(50, 4, 60, 3, shade(look.wood, 0.1));
    for (const [hx, hy] of [[20, 14], [132, 14]] as const) { // framed hearts
      p.rect(hx, hy, 14, 14, look.wood); p.rect(hx + 1, hy + 1, 12, 12, rgb('#fff4f2'));
      p.ellipse(hx + 4.5, hy + 5, 2, 1.7, COLOR.hp.bad); p.ellipse(hx + 9.5, hy + 5, 2, 1.7, COLOR.hp.bad);
      p.polygon([[hx + 2, hy + 6], [hx + 12, hy + 6], [hx + 7, hy + 12]], COLOR.hp.bad);
    }
    perspectiveFloor(p, WALL_H, 14, 360, 70, 1, (row, col, edgeX, edgeY, near) => {
      const base = (row + col) % 2 === 0 ? look.floorA : look.floorB;
      return edgeY ? shade(base, 0.2) : edgeX ? shade(base, -0.18) : shade(base, -near * 0.06);
    });
    p.rect(0, WALL_H, W, 1, shade(look.wood, -0.1));
    p.ellipse(80, 96, 44, 9, rgb('#f2a0b8')); p.ellipse(80, 96, 38, 7, rgb('#fbd0dc')); // a rug
    p.ellipse(80, 96, 30, 5, rgb('#f2a0b8'));
    column(p, 3, 8, 0, BG_H, rgb('#ffe4e8'));
    column(p, 149, 8, 0, BG_H, rgb('#ffe4e8'));
  } else {
    p.rect(0, 0, W, WALL_H, look.inWall);
    for (let x = 0; x < W; x += 12) { p.rect(x + 3, 0, 3, WALL_H, shade(look.inAccent, 0.05)); p.rect(x + 3, 0, 1, WALL_H, shade(look.inAccent, 0.25)); }
    p.rect(0, 0, W, 3, look.wood); p.rect(0, 3, W, 1, shade(look.wood, -0.4));
    p.rect(0, 34, W, 10, look.wood);
    for (let x = 0; x < W; x += 9) p.rect(x, 35, 1, 8, shade(look.wood, -0.35));
    p.rect(0, 34, W, 1, shade(look.wood, 0.35));
    const goods = [rgb('#e5483a'), rgb('#3d6fcf'), rgb('#4cae5a'), COLOR.gold, rgb('#b05ad0'), COLOR.white];
    for (const [sx, sw] of [[8, 54], [98, 54]] as const) { // two shelves of wares
      p.rect(sx, 8, sw, 26, shade(look.wood, -0.45));
      for (const shelfY of [18, 31]) {
        let x = sx + 2;
        while (x < sx + sw - 6) {
          const w = 3 + int(rng, 3), h = 4 + int(rng, 5), color = pick(rng, goods);
          p.rect(x, shelfY - h, w, h, (px, py) => (py === shelfY - h ? shade(color, 0.3) : px === x ? shade(color, 0.16) : px === x + w - 1 ? shade(color, -0.3) : color));
          if (rng() < 0.4) p.rect(x + 1, shelfY - h - 1, w - 2, 1, shade(color, -0.2));
          x += w + 2;
        }
        p.rect(sx, shelfY, sw, 2, (_x, y) => shade(look.wood, y === shelfY ? 0.28 : -0.2));
      }
      p.rect(sx, 6, sw, 2, shade(look.wood, 0.1));
    }
    p.rect(70, 12, 20, 22, rgb('#7a4e2a')); // a hanging sign between the shelves
    p.rect(71, 13, 18, 20, rgb('#e8c868'));
    p.ellipse(80, 22, 5, 5, rgb('#4cae5a')); p.ellipse(80, 22, 3, 3, rgb('#7fd88a')); p.set(79, 20, COLOR.white);
    p.rect(77, 28, 6, 2, rgb('#b8463a'));
    perspectiveFloor(p, WALL_H, 14, 360, 70, 1, (row, col, edgeX, edgeY, near) => {
      const tone = [look.floorA, shade(look.floorA, 0.07), shade(look.floorA, -0.07), shade(look.floorB, 0.1)][Math.abs(row + (col >> 1)) % 4];
      return edgeY ? shade(look.floorB, -0.35) : edgeX && (row + col) % 3 === 0 ? shade(look.floorB, -0.3) : shade(tone, -near * 0.05);
    });
    p.rect(0, WALL_H, W, 1, shade(look.wood, -0.3));
    for (const [cx, cy] of [[10, 96], [150, 94]] as const) { // barrels
      p.ellipse(cx, cy, 8, 10, round(look.wood, cx, cy, 8, 10));
      for (const dy of [-6, 0, 6]) p.rect(cx - 8, cy + dy, 17, 1, shade(look.wood, -0.5));
      p.ellipse(cx, cy - 9, 7, 2, shade(look.wood, 0.3));
    }
  }
  return p;
}

export function drawBackground(theme: Theme): Pixels {
  if (theme === 'hall' || theme === 'rest' || theme === 'shop') return roomBackground(theme);
  return outdoorBackground(theme);
}

// ---------------------------------------------------------------- platform

/** The ground oval a battling creature stands on, 56x14. */
export function drawPlatform(theme: Theme): Pixels {
  const p = new Pixels(56, 14);
  const look = LOOKS[theme];
  const indoor = theme === 'hall' || theme === 'rest' || theme === 'shop';
  const top = indoor ? mix(look.floorA, look.floorB, 0.4) : look.grass;
  const side = indoor ? shade(look.floorB, -0.35) : shade(rgb('#9a7048'), theme === 'route' ? -0.1 : 0);
  p.ellipse(27.5, 9.5, 26, 4, shade(COLOR.ink, 0.1)); // soft shadow on the ground
  p.ellipse(27.5, 8, 27, 5, (_x, y) => (y > 10 ? shade(side, -0.3) : side)); // the rim
  p.ellipse(27.5, 6, 27, 5, (x, y) => {
    const lit = (y < 3 ? 0.18 : y > 8 ? -0.12 : 0) + (x < 12 ? 0.05 : 0);
    return shade(top, lit);
  });
  const rng = seeded(hashOf(`platform${theme}`));
  for (let i = 0; i < 24; i++) { // grass blades or stone flecks
    const x = 4 + int(rng, 48), y = 2 + int(rng, 8);
    if (p.get(x, y) !== null) p.set(x, y, shade(top, rng() < 0.5 ? 0.22 : -0.2));
  }
  for (let i = 0; i < 9; i++) {
    const x = 3 + int(rng, 50);
    if (p.get(x, 11) !== null) p.set(x, 11, shade(side, rng() < 0.5 ? 0.2 : -0.25));
  }
  return p;
}

// ---------------------------------------------------------------- title backdrop (160x144)

export function drawTitleBackdrop(): Pixels {
  const p = new Pixels(160, 144);
  const horizon = 92;
  bands(p, 0, 0, 160, horizon, [
    rgb('#232a66'), rgb('#3a3a86'), rgb('#5a449a'), rgb('#8a50a0'), rgb('#c05c94'), rgb('#e8708a'), rgb('#f8946e'), rgb('#fcb868'), rgb('#fed888'),
  ]);
  const rng = seeded(2024);
  for (let i = 0; i < 46; i++) { // stars in the dark upper sky
    const x = int(rng, 160), y = int(rng, 40);
    p.set(x, y, rng() < 0.3 ? COLOR.white : rgb('#c4c8f4'));
    if (rng() < 0.15) { p.set(x - 1, y, rgb('#8a8ed0')); p.set(x + 1, y, rgb('#8a8ed0')); p.set(x, y - 1, rgb('#8a8ed0')); p.set(x, y + 1, rgb('#8a8ed0')); }
  }
  // the sun and its dithered glow
  glow(p, 112, horizon - 4, 46, rgb('#fff0a8'), 1);
  p.ellipse(112, horizon - 4, 15, 15, (_x, y) => (y < horizon - 12 ? rgb('#fffbd0') : y < horizon - 4 ? rgb('#fff0a0') : rgb('#ffe070')));
  // clouds lit from below by the sunrise
  const cloudy = (cx: number, cy: number, rx: number, ry: number, light: Rgb, shadow: Rgb) => {
    p.ellipse(cx, cy, rx, ry, (_x, y) => (y > cy ? shadow : light));
    p.ellipse(cx - rx * 0.4, cy - ry * 0.7, rx * 0.45, ry * 0.9, light);
    p.ellipse(cx + rx * 0.35, cy - ry * 0.5, rx * 0.4, ry * 0.8, (_x, y) => (y > cy ? shadow : light));
  };
  cloudy(34, 54, 24, 4, rgb('#ffb58e'), rgb('#c05c94'));
  cloudy(132, 40, 22, 3, rgb('#ffc89a'), rgb('#9a58a0'));
  cloudy(70, 70, 28, 3, rgb('#ffd29a'), rgb('#e8708a'));
  cloudy(16, 30, 14, 2, rgb('#b58ad0'), rgb('#5a449a'));
  cloudy(100, 22, 18, 2, rgb('#d8a0c8'), rgb('#6a449a'));
  // ranges of hills, nearer ones darker and greener
  hills(p, 80, [[6, 0.05, 1], [4, 0.13, 2], [2, 0.31, 0]], 110, rgb('#8a5a9c'), rgb('#f090a0'), rgb('#7a4a8c'));
  hills(p, 88, [[5, 0.045, 4], [3, 0.1, 1]], 116, rgb('#5a4a8c'), rgb('#e08a9a'), rgb('#4a3a7c'));
  hills(p, 98, [[5, 0.04, 2.5], [2, 0.12, 5]], 130, rgb('#3a4a78'), rgb('#9a7aa0'), rgb('#2e3c68'));
  // the village on the middle hill, a dark silhouette with lit windows
  const dark = rgb('#222a54'), darker = rgb('#1a2044'), lit = rgb('#ffd860');
  const house = (x: number, y: number, w: number, h: number, roofH: number) => {
    p.rect(x, y, w, h, dark);
    p.polygon([[x - 2, y + 1], [x + w / 2, y - roofH], [x + w + 2, y + 1]], (px) => (px > x + w / 2 ? darker : shade(dark, 0.08)));
    p.set(x + 2, y + 3, lit); p.set(x + w - 3, y + 3, lit);
    if (w > 9) p.set(x + Math.floor(w / 2), y + 3, shade(lit, -0.1));
  };
  house(22, 94, 10, 8, 6);
  house(36, 91, 12, 10, 7);
  house(52, 95, 9, 7, 5);
  house(64, 93, 11, 9, 6);
  house(10, 97, 8, 6, 4);
  p.rect(44, 83, 3, 7, dark); p.rect(43, 82, 5, 1, darker); // chimney on the tallest house
  for (const [x, y, r] of [[45, 79, 2], [48, 74, 3], [45, 68, 3.5], [50, 62, 4]] as const) { // smoke
    p.ellipse(x, y, r, r * 0.8, (_x, py) => (py < y - 1 ? rgb('#d8c4e0') : rgb('#a890c8')));
  }
  for (const x of [4, 80, 90]) smallTree(p, x, 100, 4, rgb('#1e3a50'), darker);
  for (const x of [18, 32, 62, 78]) smallTree(p, x, 103, 3, rgb('#1e3a50'), darker);
  // the near, green meadow in front, lit by the low sun from the right
  hills(p, 114, [[4, 0.035, 0.5], [2, 0.1, 3]], 144, rgb('#3a7a46'), rgb('#bce07a'), rgb('#2c5a3c'));
  for (let y = 118; y < 144; y++) for (let x = 0; x < 160; x++) {
    if ((x + y * 3) % 17 === 0) p.set(x, y, shade(rgb('#3a7a46'), 0.12));
    if ((x * 2 + y) % 23 === 0) p.set(x, y, shade(rgb('#3a7a46'), -0.14));
  }
  for (let i = 0; i < 40; i++) {
    const x = int(rng, 160), y = 120 + int(rng, 22);
    tuft(p, x, y, 2 + Math.floor((y - 118) / 9), rgb('#2e6a3e'), rgb('#9ad06a'), rgb('#1e4a30'));
  }
  for (let i = 0; i < 18; i++) { // flowers
    const x = int(rng, 160), y = 124 + int(rng, 18);
    const petal = pick(rng, [rgb('#ffe070'), rgb('#ffffff'), rgb('#ff9ab8')]);
    p.set(x, y, petal); p.set(x + 1, y, petal); p.set(x, y + 1, COLOR.gold);
  }
  // a worn path winding up to the village
  for (let y = 108; y < 144; y++) {
    const cx = 52 + (y - 108) * 0.9 + Math.sin(y * 0.22) * 4, half = 2 + (y - 108) * 0.2;
    for (let x = Math.floor(cx - half); x <= Math.ceil(cx + half); x++) {
      p.set(x, y, x < cx - half + 1.5 ? rgb('#c49a62') : Math.abs(x - cx) < half - 1 && (x + y) % 5 === 0 ? rgb('#f0d8a0') : rgb('#dcb878'));
    }
  }
  return p;
}
