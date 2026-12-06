import { COLOR, TYPE_COLOR, ramp, type Rgb } from './palette';
import { Pixels, round, type Paint } from './pixels';

/** Drawing helpers shared by the creature art: shaded balls and tubes, flames, eyes and outlined layers. */
export const SIZE = 48;
export type Pt = [number, number];

export const blank = (): Pixels => new Pixels(SIZE, SIZE);

/** Mirrors polygon points left to right across the sprite. */
export const flip = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [SIZE - x, y]);
/** Mirrors the centre of an ellipse (pixel-centre coordinates) left to right. */
export const fx = (x: number): number => SIZE - 1 - x;

/** Draws `draw` on its own layer, gives that layer a dark outline, then stamps it onto `canvas`. */
export function part(canvas: Pixels, draw: (layer: Pixels) => void, edge: Rgb = COLOR.outline): void {
  const layer = blank();
  draw(layer);
  layer.outline(edge);
  canvas.blit(layer);
}

/** Blends two colours: t = 0 gives a, t = 1 gives b. */
export function mix(a: Rgb, b: Rgb, t: number): Rgb {
  const c = (shift: number) => Math.round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t);
  return (c(16) << 16) | (c(8) << 8) | c(0);
}

/** Three-tone paint lit from the top left; a pale colour can take a tinted `shadow` instead of going grey. */
function toned(base: Rgb, shadow: Rgb | undefined, cx: number, cy: number, rx: number, ry: number): Paint {
  if (shadow === undefined) return round(base, cx, cy, rx, ry);
  const { light } = ramp(base);
  const dark = mix(base, shadow, 0.55);
  return (x, y) => {
    const lit = (-(x - cx) / rx) * 0.55 + (-(y - cy) / ry) * 0.75;
    return lit > 0.42 ? light : lit < -0.3 ? dark : base;
  };
}

/** A round shape, lit from the top left in three tones. */
export function ball(p: Pixels, cx: number, cy: number, rx: number, ry: number, base: Rgb, shadow?: Rgb): void {
  p.ellipse(cx, cy, rx, ry, toned(base, shadow, cx, cy, rx, ry));
}

/** A polygon shaded like a ball that fills its bounding box. */
export function shape(p: Pixels, pts: Pt[], base: Rgb, shadow?: Rgb): void {
  const xs = pts.map(([x]) => x);
  const ys = pts.map(([, y]) => y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  p.polygon(pts, toned(base, shadow, (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2 + 1, (y1 - y0) / 2 + 1));
}

/**
 * A thick curved tube along the points, with radii that blend from point to point.
 * It is painted as a dark body with a lit core, so it reads as round.
 */
export function tube(p: Pixels, pts: Pt[], radii: number[], base: Rgb, shadow?: Rgb): void {
  const { dark: grey, light } = ramp(base);
  const dark = shadow === undefined ? grey : mix(base, shadow, 0.55);
  const samples: [number, number, number][] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      samples.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, radii[i] + (radii[i + 1] - radii[i]) * t]);
    }
  }
  for (const [x, y, r] of samples) p.ellipse(x, y, r, r, dark);
  for (const [x, y, r] of samples) p.ellipse(x - r * 0.18, y - r * 0.3, r * 0.82, r * 0.78, base);
  for (const [x, y, r] of samples) if (r > 1.8) p.ellipse(x - r * 0.35, y - r * 0.5, r * 0.4, r * 0.34, light);
}

export const FLAME = { outer: TYPE_COLOR.ember.base, mid: 0xff9f3a, inner: 0xffd84a, core: 0xfff3b0, edge: 0x7c2418 };

/** Teardrop flame points: base centre (x, y), height h, width w, lean to the right by `tilt`. */
function flamePoints(x: number, y: number, h: number, w: number, tilt: number): Pt[] {
  return [
    [x + tilt, y - h],
    [x + w * 0.12 + tilt * 0.6, y - h * 0.66],
    [x + w * 0.5, y - h * 0.3],
    [x + w * 0.36, y - h * 0.02],
    [x, y + 0.5],
    [x - w * 0.36, y - h * 0.02],
    [x - w * 0.5, y - h * 0.34],
    [x - w * 0.2 + tilt * 0.3, y - h * 0.58],
  ];
}

/** A small layered flame: orange outside, gold in the middle, a pale core. Drawn on its own outlined layer. */
export function flame(p: Pixels, x: number, y: number, h: number, w: number, tilt = 0, edge: Rgb = FLAME.edge, rot = 0): void {
  // rot turns the flame clockwise (radians) around its base, so a ring of flames can point outward
  const turn = (pts: Pt[]): Pt[] =>
    pts.map(([px, py]) => [x + (px - x) * Math.cos(rot) - (py - y) * Math.sin(rot), y + (px - x) * Math.sin(rot) + (py - y) * Math.cos(rot)]);
  part(
    p,
    (l) => {
      l.polygon(turn(flamePoints(x, y, h, w, tilt)), FLAME.outer);
      l.polygon(turn(flamePoints(x, y - 0.5, h * 0.72, w * 0.62, tilt * 0.7)), FLAME.mid);
      l.polygon(turn(flamePoints(x, y - 1, h * 0.46, w * 0.34, tilt * 0.4)), FLAME.inner);
    },
    edge,
  );
}

/** A round eye: dark, with a bright shine pixel at the top left. */
export function eye(p: Pixels, cx: number, cy: number, rx = 1.2, ry = 1.8, color: Rgb = COLOR.ink): void {
  p.ellipse(cx, cy, rx, ry, color);
  p.set(Math.round(cx - rx * 0.6), Math.round(cy - ry * 0.55), COLOR.white);
}

/** Sets several pixels to one colour. */
export function dots(p: Pixels, color: Rgb, ...points: Pt[]): void {
  for (const [x, y] of points) p.set(x, y, color);
}


/** Points of an egg-shaped outline: `top` (0..1) is how much narrower the top is than the bottom. */
export function egg(cx: number, cy: number, rx: number, ry: number, top = 0.75): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < 48; i++) {
    const t = (i / 48) * Math.PI * 2;
    const s = Math.sin(t);
    pts.push([cx + rx * Math.cos(t) * (top + ((1 - top) * (1 - s)) / 2), cy - ry * s]);
  }
  return pts;
}

/** A pointed feather-like blade from (bx, by) to its tip (tx, ty), `w` wide at the base. */
export function blade(l: Pixels, bx: number, by: number, tx: number, ty: number, w: number, base: Rgb, tip?: Rgb): void {
  const len = Math.hypot(tx - bx, ty - by) || 1;
  const nx = (-(ty - by) / len) * (w / 2);
  const ny = ((tx - bx) / len) * (w / 2);
  const pts: Pt[] = [[bx + nx, by + ny], [tx, ty], [bx - nx, by - ny]];
  shape(l, pts, base);
  if (tip !== undefined) l.polygon([[bx + nx * 0.25 + (tx - bx) * 0.72 + nx * 0.28, by + ny * 0.25 + (ty - by) * 0.72 + ny * 0.28], [tx, ty], [bx - nx * 0.25 + (tx - bx) * 0.72 - nx * 0.28, by - ny * 0.25 + (ty - by) * 0.72 - ny * 0.28]], tip);
}
