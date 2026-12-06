import { ramp, type Rgb } from './palette';

/** A colour for the pixel at (x, y), so a shape can be shaded as it is drawn. */
export type Paint = Rgb | ((x: number, y: number) => Rgb);
const colorAt = (paint: Paint, x: number, y: number): Rgb => (typeof paint === 'function' ? paint(x, y) : paint);

/**
 * A small image drawn one pixel at a time: `null` is transparent, anything else is 0xRRGGBB.
 * Every drawing call clips to the image and returns `this`, so calls chain.
 * Pure code, no Phaser: art is built here and turned into a texture by scenes/art.ts.
 */
export class Pixels {
  readonly data: (Rgb | null)[];

  constructor(readonly width: number, readonly height: number) {
    this.data = new Array<Rgb | null>(width * height).fill(null);
  }

  get(x: number, y: number): Rgb | null {
    return x >= 0 && y >= 0 && x < this.width && y < this.height ? this.data[y * this.width + x] : null;
  }

  set(x: number, y: number, paint: Paint): this {
    if (x >= 0 && y >= 0 && x < this.width && y < this.height) this.data[y * this.width + x] = colorAt(paint, x, y);
    return this;
  }

  /** Paints only where nothing is drawn yet. */
  under(x: number, y: number, paint: Paint): this {
    return this.get(x, y) === null ? this.set(x, y, paint) : this;
  }

  rect(x: number, y: number, w: number, h: number, paint: Paint): this {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, paint);
    return this;
  }

  /** A filled ellipse centred on (cx, cy) with radii rx and ry (pixel centres are inside when within the radii). */
  ellipse(cx: number, cy: number, rx: number, ry: number, paint: Paint): this {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        if (((x - cx) / (rx + 0.5)) ** 2 + ((y - cy) / (ry + 0.5)) ** 2 <= 1) this.set(x, y, paint);
      }
    }
    return this;
  }

  /** A filled convex or concave polygon (even-odd rule) through the given points. */
  polygon(points: [number, number][], paint: Paint): this {
    const ys = points.map(([, y]) => y);
    const xs = points.map(([x]) => x);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
      for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) {
        let inside = false;
        for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
          const [xi, yi] = points[i];
          const [xj, yj] = points[j];
          if (yi > y + 0.5 !== yj > y + 0.5 && x + 0.5 < ((xj - xi) * (y + 0.5 - yi)) / (yj - yi) + xi) inside = !inside;
        }
        if (inside) this.set(x, y, paint);
      }
    }
    return this;
  }

  /** A line of the given thickness (in pixels) from (x0, y0) to (x1, y1). */
  line(x0: number, y0: number, x1: number, y1: number, paint: Paint, thickness = 1): this {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    const half = (thickness - 1) / 2;
    for (let i = 0; i <= steps; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / steps);
      const y = Math.round(y0 + ((y1 - y0) * i) / steps);
      this.rect(Math.round(x - half), Math.round(y - half), thickness, thickness, paint);
    }
    return this;
  }

  /** Draws `other` with its top-left corner at (x, y); transparent pixels are skipped. */
  blit(other: Pixels, x = 0, y = 0): this {
    for (let j = 0; j < other.height; j++) {
      for (let i = 0; i < other.width; i++) {
        const color = other.get(i, j);
        if (color !== null) this.set(x + i, y + j, color);
      }
    }
    return this;
  }

  /** Copies the left half onto the right half, mirrored, so the picture is symmetric. */
  mirrorLeftToRight(): this {
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < Math.floor(this.width / 2); x++) {
        const color = this.get(x, y);
        if (color !== null) this.set(this.width - 1 - x, y, color);
      }
    }
    return this;
  }

  /** Draws a 1-pixel outline around the opaque shape, on the transparent pixels that touch it (4 directions). */
  outline(color: Rgb): this {
    const edge: [number, number][] = [];
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (this.get(x, y) !== null) continue;
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => this.get(x + dx, y + dy) !== null)) edge.push([x, y]);
      }
    }
    for (const [x, y] of edge) this.set(x, y, color);
    return this;
  }

  /** How many pixels are opaque. */
  get filled(): number {
    return this.data.filter((c) => c !== null).length;
  }
}

/**
 * Light from the top left on a round shape: a highlight, a body and a shadow tone of `base`,
 * chosen by where the pixel sits on the ellipse (cx, cy, rx, ry). Use it as the paint of `ellipse` or `polygon`.
 */
export function round(base: Rgb, cx: number, cy: number, rx: number, ry: number): Paint {
  const { dark, light } = ramp(base);
  return (x, y) => {
    const lit = (-(x - cx) / rx) * 0.55 + (-(y - cy) / ry) * 0.75; // -1.3 (shadow side) .. 1.3 (lit side)
    return lit > 0.42 ? light : lit < -0.3 ? dark : base;
  };
}

/** Small deterministic random numbers (mulberry32), so generated art is the same every run. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
