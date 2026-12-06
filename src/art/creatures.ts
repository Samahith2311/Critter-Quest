// Original creature art, drawn in code. Every species has a front and a back view on a 48x48 canvas.
// The creature stands with its feet on rows 44-47 so the battle platform shadow lines up under it.
import { COLOR, TYPE_COLOR, rgb, shade } from './palette';
import { ball, blade, blank, dots, egg, eye, flame, flip, fx, mix, part, shape, tube, FLAME, type Pt } from './creatureParts';
import { Pixels, round } from './pixels';

export const CREATURE_SIZE = 48;
export type CreatureView = 'front' | 'back';

type Painter = (p: Pixels) => void;
interface Art { front: Painter; back: Painter }

// ---- kindlet: small ember pup -------------------------------------------------------------
const KIND = { fur: rgb('#f08a3c'), cream: rgb('#f8e6c0'), ear: rgb('#f4a98c') };

const kindletEars = (p: Pixels, inner: boolean): void => {
  const outer: Pt[] = [[10, 18], [11, 2], [23, 12]];
  const pink: Pt[] = [[13, 14], [13, 7], [19, 12]];
  for (const flipIt of [false, true]) {
    part(p, (l) => {
      shape(l, flipIt ? flip(outer) : outer, KIND.fur);
      if (inner) shape(l, flipIt ? flip(pink) : pink, KIND.ear);
      else l.polygon(flipIt ? flip([[11, 4], [11, 7], [14, 7]]) : [[11, 4], [11, 7], [14, 7]], shade(KIND.fur, -0.4));
    });
  }
};

const kindletFront: Painter = (p) => {
  part(p, (l) => tube(l, [[31, 41], [38, 41], [42, 35], [41, 29]], [3.5, 4.2, 3.6, 2.4], KIND.fur));
  flame(p, 41, 29, 13, 9, 1);
  part(p, (l) => { ball(l, 17, 43, 4.5, 2.5, KIND.cream); ball(l, fx(17), 43, 4.5, 2.5, KIND.cream); });
  part(p, (l) => {
    ball(l, 24, 34, 10, 9.5, KIND.fur);
    ball(l, 24, 36, 6, 7, KIND.cream, KIND.fur);
  });
  // glowing coal
  p.ellipse(24, 34, 3, 3, 0x8a2a1c);
  p.ellipse(24, 34, 2, 2, 0xff5a2a);
  dots(p, 0xffe070, [23, 33], [24, 33], [23, 34]);
  dots(p, 0xffffff, [23, 33]);
  part(p, (l) => { ball(l, 13.5, 36, 3, 4.5, KIND.fur); ball(l, fx(13.5), 36, 3, 4.5, KIND.fur); });
  kindletEars(p, true);
  flame(p, 24, 14, 13, 7, 0);
  part(p, (l) => {
    for (const side of [-1, 1]) l.polygon([[24 + side * 11, 21], [24 + side * 16.5, 28], [24 + side * 8, 28]], KIND.fur);
    ball(l, 24, 20, 12.5, 10, KIND.fur);
    ball(l, 24, 26, 7, 4.5, KIND.cream, KIND.fur);
    for (const side of [-1, 1]) l.polygon([[24 + side * 12, 26], [24 + side * 15.5, 28], [24 + side * 10, 28]], KIND.cream);
  });
  eye(p, 18, 20, 1.4, 2);
  eye(p, fx(18), 20, 1.4, 2);
  p.rect(23, 23, 2, 2, COLOR.ink);
  dots(p, COLOR.ink, [22, 27], [23, 28], [24, 28], [25, 27]);
  dots(p, shade(KIND.fur, 0.4), [14, 24], [15, 24], [32, 24], [33, 24]);
};

const kindletBack: Painter = (p) => {
  part(p, (l) => { ball(l, 17, 43, 4.5, 2.5, shade(KIND.fur, -0.2)); ball(l, fx(17), 43, 4.5, 2.5, shade(KIND.fur, -0.2)); });
  part(p, (l) => ball(l, 24, 34, 10.5, 9.5, KIND.fur));
  part(p, (l) => { ball(l, 13.5, 36, 3, 4.5, KIND.fur); ball(l, fx(13.5), 36, 3, 4.5, KIND.fur); });
  const dark = shade(KIND.fur, -0.35);
  for (const y of [30, 34, 38]) dots(p, dark, [22, y], [23, y + 1], [24, y + 1], [25, y]);
  part(p, (l) => tube(l, [[26, 41], [34, 41], [39, 35], [38, 28]], [3, 3.5, 3, 2], KIND.fur));
  flame(p, 38, 28, 13, 9, 1);
  kindletEars(p, false);
  flame(p, 24, 14, 13, 7, 0);
  part(p, (l) => ball(l, 24, 20, 12.5, 10, KIND.fur));
  part(p, (l) => { for (const x of [12, 35]) l.polygon([[x, 22], [x + 1, 28], [x + 3, 24]], KIND.cream); });
  for (const y of [14, 17]) dots(p, dark, [23, y], [24, y]);
  dots(p, dark, [21, 22], [22, 23], [25, 23], [26, 22]);
};

// ---- bonfang: lean ember wolf ---------------------------------------------------------------
const WOLF = { fur: rgb('#4c5060'), light: rgb('#9aa0b2'), orange: FLAME.outer, gold: rgb('#ffb43c'), fang: rgb('#fff0c0') };

/** A mane of flames fanned out around a head at (24, cy), pointing away from it. */
const mane = (p: Pixels, cy: number, flames: [number, number, number][]): void => {
  for (const [deg, h, w] of flames) {
    const a = (deg * Math.PI) / 180;
    for (const side of [-1, 1]) flame(p, 24 + side * 8 * Math.sin(a), cy - 8 * Math.cos(a), h, w, 0, FLAME.edge, side * a);
  }
};

const wolfEars = (p: Pixels, inner: boolean): void => {
  for (const mirror of [false, true]) {
    const outer: Pt[] = [[12, 15], [10, 1], [22, 9]];
    const hollow: Pt[] = [[14, 12], [13, 5], [19, 9]];
    part(p, (l) => {
      shape(l, mirror ? flip(outer) : outer, WOLF.fur);
      if (inner) l.polygon(mirror ? flip(hollow) : hollow, WOLF.orange);
    });
  }
};

const wolfPaw = (l: Pixels, x: number, y: number, tone: number): void => {
  ball(l, x, y, 4, 2.2, tone);
};

const bonfangFront: Painter = (p) => {
  part(p, (l) => tube(l, [[30, 38], [37, 38], [41, 33]], [3, 4, 3.4], WOLF.fur));
  flame(p, 41, 32, 22, 13, 2);
  part(p, (l) => { ball(l, 12, 37, 5, 7, WOLF.fur); ball(l, fx(12), 37, 5, 7, WOLF.fur); });
  part(p, (l) => { wolfPaw(l, 11, 44, WOLF.light); wolfPaw(l, fx(11), 44, WOLF.light); });
  part(p, (l) => ball(l, 24, 31, 9.5, 8.5, WOLF.fur));
  part(p, (l) => {
    for (const x of [17, fx(17)]) { tube(l, [[x, 29], [x, 42]], [3, 2.6], WOLF.fur); wolfPaw(l, x, 44, WOLF.light); }
  });
  for (const y of [34, 38]) for (const x of [15, 16, 17, 18, 29, 30, 31, 32]) p.set(x, y, WOLF.orange);
  p.polygon([[19, 25], [29, 25], [26, 33], [24, 39], [22, 33]], WOLF.light);
  mane(p, 17, [[150, 10, 7], [120, 13, 9], [90, 14, 9], [60, 13, 9], [30, 11, 8]]);
  wolfEars(p, true);
  part(p, (l) => {
    ball(l, 24, 17, 10.5, 8.5, WOLF.fur);
    ball(l, 24, 23, 6, 6, WOLF.light);
  });
  dots(p, WOLF.orange, [23, 10], [24, 10], [23, 11], [24, 11], [22, 12], [25, 12]);
  p.rect(22, 20, 4, 3, COLOR.ink);
  dots(p, COLOR.white, [22, 20]);
  // open mouth with fangs
  p.rect(20, 26, 8, 3, 0x5a1c2c);
  p.polygon([[20, 26], [23, 26], [21.5, 30]], WOLF.fang);
  p.polygon([[25, 26], [28, 26], [26.5, 30]], WOLF.fang);
  dots(p, 0xff7a5a, [23, 28], [24, 28]);
  for (const mirror of [false, true]) {
    const lid: Pt[] = [[13, 13], [21, 16], [20, 19], [14, 17]];
    p.polygon(mirror ? flip(lid) : lid, 0xffd84a);
    p.line(mirror ? 35 : 12, 12, mirror ? 27 : 21, 15, COLOR.ink, 1);
    dots(p, COLOR.ink, [mirror ? 30 : 17, 17], [mirror ? 30 : 17, 16]);
  }
};

const bonfangBack: Painter = (p) => {
  part(p, (l) => { wolfPaw(l, 11, 44, WOLF.fur); wolfPaw(l, fx(11), 44, WOLF.fur); });
  part(p, (l) => { ball(l, 13, 36, 6, 8, WOLF.fur); ball(l, fx(13), 36, 6, 8, WOLF.fur); });
  part(p, (l) => ball(l, 24, 31, 10, 11, WOLF.fur));
  dots(p, shade(WOLF.fur, -0.45), [10, 44], [11, 44], [12, 44], [35, 44], [36, 44], [37, 44]);
  mane(p, 16, [[150, 9, 6], [120, 12, 8], [90, 13, 9], [60, 12, 8], [30, 10, 7]]);
  for (const y of [38, 33, 28]) flame(p, 24, y, 8, 6, 0);
  part(p, (l) => tube(l, [[28, 40], [35, 40], [41, 34]], [3, 4, 3.4], WOLF.fur));
  flame(p, 41, 33, 22, 13, 2);
  wolfEars(p, false);
  part(p, (l) => ball(l, 24, 17, 9.5, 8, WOLF.fur));
  dots(p, WOLF.orange, [23, 10], [24, 10], [23, 11], [24, 11]);
};

// ---- brinny: chubby brine seal pup ------------------------------------------------------------
const SEAL = { blue: rgb('#3f86dc'), deep: rgb('#2a5fb4'), belly: rgb('#eef6fa'), foam: TYPE_COLOR.brine.light, nose: rgb('#1d2c59') };

const brinnyFront: Painter = (p) => {
  part(p, (l) => shape(l, [[36, 36], [44, 30], [46, 41], [40, 44]], SEAL.deep));
  part(p, (l) => { ball(l, 15, 44, 5, 2.4, SEAL.deep); ball(l, fx(15), 44, 5, 2.4, SEAL.deep); });
  part(p, (l) => {
    shape(l, [[18, 16], [21, 8], [27, 3], [29, 10], [30, 16]], SEAL.deep);
    l.line(26, 5, 25, 12, SEAL.foam);
  });
  part(p, (l) => {
    ball(l, 24, 29, 16, 15.5, SEAL.blue);
    ball(l, 24, 35, 10.5, 9, SEAL.belly, SEAL.blue);
  });
  part(p, (l) => {
    const flipper: Pt[] = [[10, 28], [4, 32], [1, 41], [5, 40], [8, 37], [12, 36]];
    shape(l, flipper, SEAL.deep);
    shape(l, flip(flipper), SEAL.deep);
  });
  dots(p, SEAL.foam, [3, 36], [4, 38], [44, 38], [43, 36]);
  part(p, (l) => ball(l, 24, 29, 6.5, 4, SEAL.belly, SEAL.blue), SEAL.deep);
  eye(p, 16, 25, 1.7, 2.3);
  eye(p, fx(16), 25, 1.7, 2.3);
  p.rect(22, 27, 4, 2, SEAL.nose);
  dots(p, SEAL.nose, [21, 31], [22, 32], [23, 31], [24, 31], [25, 32], [26, 31]);
  dots(p, 0xf6a0a0, [11, 30], [12, 30], [35, 30], [36, 30]);
  for (const dy of [-1, 1]) for (const mirror of [false, true]) p.line(mirror ? 31 : 17, 30 + dy, mirror ? 38 : 10, 30 + dy * 2, SEAL.foam);
};

const brinnyBack: Painter = (p) => {
  part(p, (l) => { ball(l, 15, 44, 5, 2.4, SEAL.deep); ball(l, fx(15), 44, 5, 2.4, SEAL.deep); });
  part(p, (l) => ball(l, 24, 29, 16, 15.5, SEAL.blue));
  part(p, (l) => shape(l, [[18, 34], [13, 45], [20, 42], [24, 46], [28, 42], [35, 45], [30, 34]], SEAL.deep));
  part(p, (l) => {
    const flipper: Pt[] = [[10, 28], [4, 32], [1, 41], [5, 40], [8, 37], [12, 36]];
    shape(l, flipper, SEAL.deep);
    shape(l, flip(flipper), SEAL.deep);
  });
  for (const y of [20, 25, 30, 35]) for (const x of [-4, 4]) p.line(24 + x, y, 24 + x * 1.5, y + 2, SEAL.deep);
  part(p, (l) => {
    shape(l, [[17, 18], [24, 1], [31, 18]], SEAL.deep);
    l.line(24, 4, 24, 14, SEAL.foam);
  });
  dots(p, SEAL.foam, [20, 16], [28, 16], [14, 24], [34, 24]);
};

// ---- brinemaw: huge-jawed brine bruiser -----------------------------------------------------------
const MAW = { blue: rgb('#2358b0'), deep: rgb('#17356e'), belly: rgb('#cfe6f0'), foam: TYPE_COLOR.brine.light, gum: rgb('#5a1c2c'), tongue: rgb('#e0607a') };

const maw = (p: Pixels): void => {
  // open mouth: dark gape, a tongue, two rows of teeth
  p.ellipse(23.5, 34, 14.5, 6.5, MAW.gum);
  p.ellipse(23.5, 38, 8, 2, MAW.tongue);
  for (let x = 11; x <= 36; x += 4) {
    const edge = 34 - 6.5 * Math.sqrt(Math.max(0, 1 - ((x + 1.5 - 23.5) / 15) ** 2));
    p.polygon([[x, edge - 0.5], [x + 3, edge - 0.5], [x + 1.5, edge + 4]], COLOR.white);
  }
  for (let x = 13; x <= 34; x += 5) {
    const edge = 34 + 6.5 * Math.sqrt(Math.max(0, 1 - ((x + 1.5 - 23.5) / 15) ** 2));
    p.polygon([[x, edge + 0.5], [x + 3, edge + 0.5], [x + 1.5, edge - 3]], COLOR.white);
  }
};

const brinemawFront: Painter = (p) => {
  part(p, (l) => shape(l, [[38, 38], [45, 30], [46, 43], [40, 45]], MAW.deep));
  part(p, (l) => {
    const centre: Pt[] = [[18, 22], [22, 3], [31, 22]];
    const side: Pt[] = [[6, 26], [9, 11], [18, 24]];
    shape(l, centre, MAW.deep);
    shape(l, side, MAW.deep);
    shape(l, flip(side), MAW.deep);
    l.line(22, 6, 21, 18, MAW.foam);
    l.line(9, 13, 9, 22, MAW.foam);
    l.line(39, 13, 39, 22, MAW.foam);
  });
  part(p, (l) => {
    const fin: Pt[] = [[9, 34], [1, 42], [3, 46], [8, 45], [15, 40]];
    shape(l, fin, MAW.deep);
    shape(l, flip(fin), MAW.deep);
  });
  part(p, (l) => {
    ball(l, 24, 32, 21, 13.5, MAW.blue);
    ball(l, 23.5, 42, 16, 4, MAW.belly, MAW.blue);
  });
  maw(p);
  for (const [x, y] of [[8, 28], [9, 31], [10, 34]]) { p.line(x, y, x + 2, y, MAW.foam); p.line(fx(x), y, fx(x) - 2, y, MAW.foam); }
  for (const mirror of [false, true]) {
    const ex = mirror ? fx(13) : 13;
    p.ellipse(ex, 24, 2.6, 2, 0xffd84a);
    p.rect(ex, 23, 1, 3, COLOR.ink);
    const lid: Pt[] = [[9.5, 20.5], [17, 22], [17, 23.5], [10, 23]];
    p.polygon(mirror ? flip(lid) : lid, MAW.deep);
  }
  dots(p, MAW.deep, [22, 27], [25, 27]);
};

const brinemawBack: Painter = (p) => {
  part(p, (l) => shape(l, [[10, 36], [2, 45], [8, 47], [24, 42], [40, 47], [46, 45], [38, 36]], MAW.deep));
  part(p, (l) => {
    const fin: Pt[] = [[9, 34], [1, 42], [3, 46], [8, 45], [15, 40]];
    shape(l, fin, MAW.deep);
    shape(l, flip(fin), MAW.deep);
  });
  part(p, (l) => ball(l, 24, 31, 21, 14, MAW.blue));
  part(p, (l) => {
    shape(l, [[17, 24], [24, 3], [31, 24]], MAW.deep);
    l.line(23, 8, 23, 20, MAW.foam);
  });
  for (let i = 0; i < 3; i++) {
    const y = 26 + i * 5;
    part(p, (l) => shape(l, [[17 - i, y + 5], [24, y - 2], [31 + i, y + 5]], MAW.deep), MAW.deep);
    p.line(24, y + 1, 24, y + 4, MAW.foam);
  }
  for (const [x, y] of [[9, 24], [12, 30], [8, 34], [38, 24], [35, 30], [39, 34]]) p.rect(x, y, 2, 2, MAW.deep);
  for (const y of [27, 32, 37]) { p.line(6, y, 13, y + 1, MAW.foam); p.line(41, y, 34, y + 1, MAW.foam); }
};

// ---- mossop: sleepy moss blob -----------------------------------------------------------------
const MOSS = { body: rgb('#8ccf55'), belly: rgb('#e3f2b0'), patch: rgb('#4c9a45'), leaf: TYPE_COLOR.moss.base, vein: TYPE_COLOR.moss.light, stem: rgb('#3f8a3c') };

const sprout = (p: Pixels, x: number, y: number): void => {
  part(p, (l) => tube(l, [[x, y], [x, y - 5]], [1.6, 1.4], MOSS.stem));
  for (const mirror of [false, true]) {
    const leaf: Pt[] = [[x, y - 3], [x - 4, y - 9], [x - 11, y - 10], [x - 12, y - 6], [x - 7, y - 2]];
    part(p, (l) => {
      shape(l, mirror ? flip(leaf) : leaf, MOSS.leaf);
      l.line(mirror ? x + 2 : x - 2, y - 4, mirror ? x + 9 : x - 9, y - 8, MOSS.vein);
    });
  }
  part(p, (l) => ball(l, x, y - 8, 1.8, 2.6, MOSS.leaf));
};

const mossopFront: Painter = (p) => {
  part(p, (l) => { ball(l, 17, 44, 4, 2, MOSS.patch); ball(l, fx(17), 44, 4, 2, MOSS.patch); });
  part(p, (l) => {
    shape(l, egg(24, 31, 16.5, 14.5, 0.72), MOSS.body);
    ball(l, 24, 37, 9.5, 7, MOSS.belly, MOSS.body);
  });
  sprout(p, 24, 16);
  for (const [x, y, r] of [[13, 25, 2.5], [35, 24, 2], [32, 36, 1.5], [16, 38, 1.5]]) {
    p.ellipse(x, y, r, r * 0.8, MOSS.patch);
    p.set(Math.round(x - 1), Math.round(y - 1), mix(MOSS.patch, COLOR.white, 0.4));
  }
  // sleepy face: closed eyes, small mouth, blush
  for (const x of [15, 29]) dots(p, COLOR.ink, [x, 29], [x + 1, 30], [x + 2, 30], [x + 3, 30], [x + 4, 29]);
  dots(p, COLOR.ink, [23, 33], [24, 33], [24, 34]);
  dots(p, 0xf49a9a, [13, 33], [14, 33], [34, 33], [35, 33]);
};

const mossopBack: Painter = (p) => {
  part(p, (l) => { ball(l, 17, 44, 4, 2, MOSS.patch); ball(l, fx(17), 44, 4, 2, MOSS.patch); });
  part(p, (l) => ball(l, 24, 44, 3.5, 2.5, MOSS.belly, MOSS.body));
  part(p, (l) => shape(l, egg(24, 31, 16.5, 14.5, 0.72), MOSS.body));
  // a mat of darker moss across the back, with tufts
  part(p, (l) => {
    l.ellipse(24, 29, 11, 8, round(MOSS.patch, 24, 29, 11, 8));
  }, MOSS.stem);
  for (const [x, y] of [[18, 25], [24, 22], [30, 25], [20, 31], [28, 32], [24, 28]]) {
    p.line(x, y, x - 1, y - 2, MOSS.leaf);
    p.line(x + 1, y, x + 1, y - 3, MOSS.vein);
  }
  sprout(p, 24, 16);
};

// ---- mosshorn: stag-like moss beast -----------------------------------------------------------
const STAG = { hide: rgb('#8b5a34'), tan: rgb('#d9b27c'), horn: rgb('#dcc08a'), moss: TYPE_COLOR.moss.base, mossLight: TYPE_COLOR.moss.light, hoof: rgb('#3a2a28'), bloom: rgb('#f48fb1'), bloom2: rgb('#ffd84a') };

/** Antlers with moss and tiny flowers; drawn from the head outward. */
const antlers = (p: Pixels, y: number): void => {
  const beams: [Pt[], number[]][] = [
    [[[19, y], [14, y - 4], [10, y - 9], [6, y - 12]], [2.2, 2, 1.7, 1.2]],
    [[[14, y - 4], [8, y - 5], [5, y - 8]], [1.6, 1.3, 1]],
    [[[11, y - 8], [11, y - 13]], [1.4, 1]],
    [[[8, y - 11], [3, y - 12]], [1.2, 1]],
  ];
  for (const mirror of [false, true]) {
    part(p, (l) => {
      for (const [pts, radii] of beams) tube(l, mirror ? pts.map(([px, py]) => [48 - px, py] as Pt) : pts, radii, STAG.horn);
    });
  }
  for (const [x, yy, r] of [[12, y - 6, 3], [7, y - 9, 2.2], [14, y - 2, 2.2]] as const) {
    for (const px of [x, 47 - x]) {
      p.ellipse(px, yy, r, r * 0.75, round(STAG.moss, px, yy, r, r));
      p.set(Math.round(px - 1), Math.round(yy - 1), STAG.mossLight);
    }
  }
  for (const [x, yy, c] of [[4, y - 12, STAG.bloom], [11, y - 14, STAG.bloom2], [9, y - 8, STAG.bloom]] as const) {
    for (const px of [x, 47 - x]) {
      dots(p, c, [px, yy], [px - 1, yy], [px + 1, yy], [px, yy - 1], [px, yy + 1]);
      p.set(px, yy, COLOR.white);
    }
  }
};

const mosshornFront: Painter = (p) => {
  part(p, (l) => { ball(l, 9, 41, 4.2, 5, STAG.hide); ball(l, fx(9), 41, 4.2, 5, STAG.hide); });
  part(p, (l) => { ball(l, 9, 45, 3.6, 1.8, STAG.hoof); ball(l, fx(9), 45, 3.6, 1.8, STAG.hoof); });
  part(p, (l) => ball(l, 24, 34, 15.5, 10.5, STAG.hide));
  part(p, (l) => {
    for (const x of [16, fx(16)]) { tube(l, [[x, 36], [x, 42]], [4, 3.4], STAG.hide); ball(l, x, 44, 3.9, 2, STAG.hoof); }
  });
  part(p, (l) => ball(l, 24, 36, 6.5, 8, STAG.tan, STAG.hide));
  p.polygon([[19, 28], [29, 28], [24, 33]], STAG.tan);
  // moss mantle over the shoulders
  part(p, (l) => {
    l.ellipse(24, 28, 13.5, 4.5, round(STAG.moss, 24, 28, 13.5, 4.5));
    for (const x of [13, 18, 30, 35]) l.ellipse(x, 32, 1.8, 2.5, STAG.moss);
  }, shade(STAG.moss, -0.6));
  dots(p, STAG.mossLight, [16, 27], [20, 26], [27, 27], [31, 26], [14, 29], [34, 29]);
  dots(p, STAG.bloom, [18, 28], [29, 28]);
  antlers(p, 16);
  part(p, (l) => {
    for (const mirror of [false, true]) {
      const ear: Pt[] = [[16, 19], [8, 16], [9, 20], [15, 23]];
      shape(l, mirror ? flip(ear) : ear, STAG.hide);
    }
  });
  part(p, (l) => {
    ball(l, 24, 19, 8.5, 7.5, STAG.hide);
    ball(l, 24, 24, 5.5, 4.5, STAG.tan, STAG.hide);
  });
  eye(p, 19, 18, 1.1, 1.6);
  eye(p, fx(19), 18, 1.1, 1.6);
  p.rect(22, 23, 4, 2, COLOR.ink);
  dots(p, COLOR.ink, [22, 27], [23, 28], [24, 28], [25, 27]);
  dots(p, shade(STAG.hide, 0.3), [23, 12], [24, 12], [22, 13], [25, 13]);
};

const mosshornBack: Painter = (p) => {
  part(p, (l) => { ball(l, 9, 41, 4.2, 5, STAG.hide); ball(l, fx(9), 41, 4.2, 5, STAG.hide); });
  part(p, (l) => { ball(l, 9, 45, 3.6, 1.8, STAG.hoof); ball(l, fx(9), 45, 3.6, 1.8, STAG.hoof); });
  part(p, (l) => {
    for (const x of [16, fx(16)]) { tube(l, [[x, 36], [x, 42]], [4, 3.4], STAG.hide); ball(l, x, 44, 3.9, 2, STAG.hoof); }
  });
  part(p, (l) => ball(l, 24, 33, 15.5, 11, STAG.hide));
  part(p, (l) => ball(l, 24, 41, 3, 3, STAG.tan, STAG.hide));
  // moss blanket along the whole back
  part(p, (l) => {
    l.ellipse(24, 31, 12.5, 8, round(STAG.moss, 24, 31, 12.5, 8));
    for (const x of [14, 19, 29, 34]) l.ellipse(x, 38, 1.8, 2.5, STAG.moss);
  }, shade(STAG.moss, -0.6));
  for (const [x, y] of [[17, 28], [22, 26], [27, 28], [31, 31], [19, 34], [25, 35], [15, 32]] as const) p.line(x, y, x - 1, y - 2, STAG.mossLight);
  for (const [x, y] of [[21, 30], [29, 33], [16, 35]]) { dots(p, STAG.bloom, [x, y], [x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]); p.set(x, y, STAG.bloom2); }
  antlers(p, 16);
  part(p, (l) => {
    for (const mirror of [false, true]) {
      const ear: Pt[] = [[16, 19], [8, 16], [9, 20], [15, 23]];
      shape(l, mirror ? flip(ear) : ear, STAG.hide);
    }
  });
  part(p, (l) => ball(l, 24, 19, 8.5, 8, STAG.hide));
  dots(p, shade(STAG.hide, -0.3), [23, 15], [24, 15], [23, 19], [24, 19], [23, 23], [24, 23]);
};

// ---- pipwing: small round gale bird --------------------------------------------------------------
const PIP = { blue: rgb('#62b8ec'), wing: rgb('#3f93dc'), white: rgb('#f4fafc'), beak: rgb('#ffa83c'), tip: TYPE_COLOR.gale.light };

const pipFeet = (p: Pixels): void => {
  part(p, (l) => {
    for (const x of [20, 27]) {
      tube(l, [[x, 41], [x, 44]], [1.3, 1.1], PIP.beak);
      l.line(x - 2, 45, x + 2, 45, PIP.beak);
    }
  });
};

const pipWings = (p: Pixels, back: boolean): void => {
  const wing: Pt[] = [[14, 25], [9, 18], [3, 15], [5, 20], [2, 23], [5, 27], [3, 31], [8, 32], [7, 35], [13, 33]];
  const cover: Pt[] = [[14, 27], [10, 22], [6, 23], [9, 28], [7, 31], [12, 31]];
  for (const mirror of [false, true]) {
    part(p, (l) => {
      shape(l, mirror ? flip(wing) : wing, back ? shade(PIP.wing, -0.15) : PIP.wing);
      if (!back) shape(l, mirror ? flip(cover) : cover, PIP.blue);
      for (const [x, y] of [[3, 16], [2, 23], [3, 31], [7, 35]] as const) l.set(mirror ? 47 - x : x, y, PIP.tip);
    });
  }
};

const pipwingFront: Painter = (p) => {
  pipFeet(p);
  pipWings(p, false);
  part(p, (l) => {
    for (const mirror of [false, true]) {
      const tuft: Pt[] = [[20, 20], [18, 12], [24, 18]];
      shape(l, mirror ? flip(tuft) : tuft, PIP.blue);
    }
    shape(l, [[22, 19], [24, 9], [26, 19]], PIP.wing);
  });
  part(p, (l) => {
    ball(l, 24, 30, 12.5, 12.5, PIP.blue);
    ball(l, 24, 35, 8.5, 8.5, PIP.white, PIP.blue);
  });
  eye(p, 17, 26, 1.3, 1.9);
  eye(p, fx(17), 26, 1.3, 1.9);
  part(p, (l) => { shape(l, [[21, 27], [27, 27], [24, 32]], PIP.beak); l.line(22, 28, 26, 28, mix(PIP.beak, COLOR.white, 0.5)); });
  dots(p, 0xf49a9a, [12, 30], [13, 30], [35, 30], [36, 30]);
};

const pipwingBack: Painter = (p) => {
  pipFeet(p);
  part(p, (l) => {
    for (const mirror of [false, true]) {
      const tuft: Pt[] = [[20, 20], [18, 12], [24, 18]];
      shape(l, mirror ? flip(tuft) : tuft, PIP.blue);
    }
    shape(l, [[22, 19], [24, 9], [26, 19]], PIP.wing);
  });
  part(p, (l) => ball(l, 24, 30, 12.5, 12.5, PIP.blue));
  pipWings(p, true);
  for (const [x, y] of [[20, 26], [24, 25], [28, 26], [22, 30], [26, 30]]) dots(p, shade(PIP.blue, -0.25), [x, y], [x + 1, y + 1]);
  part(p, (l) => {
    blade(l, 24, 36, 24, 46, 6, PIP.wing, PIP.tip);
    blade(l, 22, 36, 16, 45, 5, PIP.blue, PIP.tip);
    blade(l, 26, 36, 32, 45, 5, PIP.blue, PIP.tip);
  });
};

// ---- galecrest: tall, elegant gale bird ----------------------------------------------------------
const GALE = { deep: rgb('#3b72c4'), blue: rgb('#58a2e8'), pale: rgb('#9bd0f4'), white: rgb('#f4fafc'), crest: TYPE_COLOR.gale.base, gold: rgb('#ffc040'), beak: rgb('#ffa83c') };

const galeLegs = (p: Pixels): void => {
  part(p, (l) => {
    for (const x of [21, 27]) {
      tube(l, [[x, 38], [x, 44]], [1.4, 1.1], GALE.beak);
      l.line(x - 3, 45, x + 3, 45, GALE.beak);
      l.set(x, 46, GALE.beak);
    }
  });
};

const galeCrest = (p: Pixels): void => {
  part(p, (l) => {
    for (const [tx, ty, w] of [[15, 4, 3.6], [33, 4, 3.6], [19, 1.5, 4], [29, 1.5, 4]] as const) blade(l, 24, 8, tx, ty, w, GALE.crest, COLOR.white);
    blade(l, 24, 8, 24, 1, 4.6, GALE.blue, COLOR.white);
  });
};

/** One folded wing, long and swept: a feathered outline with a lighter shoulder over it. */
const galeWings = (p: Pixels, back: boolean): void => {
  const wing: Pt[] = [[17, 23], [11, 24], [7, 29], [5, 35], [6, 41], [9, 37], [11, 42], [13, 37], [15, 40], [16, 35], [18, 30]];
  const shoulder: Pt[] = [[17, 25], [11, 26], [8, 30], [10, 33], [13, 32], [17, 33]];
  for (const mirror of [false, true]) {
    part(p, (l) => {
      shape(l, mirror ? flip(wing) : wing, GALE.deep);
      shape(l, mirror ? flip(shoulder) : shoulder, back ? GALE.deep : GALE.blue);
      for (const [x0, y0, x1, y1] of [[8, 34, 7, 39], [11, 34, 11, 39], [14, 34, 14, 38]] as const) {
        l.line(mirror ? 47 - x0 : x0, y0, mirror ? 47 - x1 : x1, y1, shade(GALE.deep, -0.35));
      }
      for (const [x, y] of [[6, 40], [11, 41], [15, 39]] as const) l.set(mirror ? 47 - x : x, y, GALE.crest);
    });
  }
};

const galecrestFront: Painter = (p) => {
  part(p, (l) => {
    blade(l, 24, 38, 8, 44, 4.5, GALE.deep, GALE.gold);
    blade(l, 24, 38, 40, 44, 4.5, GALE.deep, GALE.gold);
    blade(l, 24, 38, 14, 46, 4.5, GALE.blue, GALE.gold);
    blade(l, 24, 38, 34, 46, 4.5, GALE.blue, GALE.gold);
  });
  galeLegs(p);
  part(p, (l) => ball(l, 24, 32, 9.5, 10.5, GALE.deep));
  part(p, (l) => ball(l, 24, 33, 6.4, 8.5, GALE.white, GALE.blue));
  galeWings(p, false);
  part(p, (l) => tube(l, [[24, 28], [25, 21], [24, 16], [24, 13]], [5, 3, 2.6, 2.6], GALE.white, GALE.blue));
  galeCrest(p);
  part(p, (l) => ball(l, 24, 12, 5.4, 4.8, GALE.white, GALE.blue));
  for (const x of [20, 26]) { p.rect(x, 10, 2, 3, COLOR.ink); p.set(x, 10, COLOR.white); }
  shape(p, [[22, 14], [26, 14], [24, 19]], GALE.beak);
  dots(p, shade(GALE.beak, -0.35), [23, 14], [24, 14]);
};

const galecrestBack: Painter = (p) => {
  galeLegs(p);
  part(p, (l) => ball(l, 24, 32, 10, 10.5, GALE.deep));
  galeWings(p, true);
  part(p, (l) => tube(l, [[24, 28], [25, 21], [24, 16], [24, 13]], [5, 3, 2.6, 2.6], GALE.blue));
  part(p, (l) => {
    blade(l, 24, 36, 24, 45, 7, GALE.deep, GALE.gold);
    blade(l, 22, 35, 15, 44, 5.5, GALE.blue, GALE.gold);
    blade(l, 26, 35, 33, 44, 5.5, GALE.blue, GALE.gold);
    blade(l, 21, 34, 11, 41, 4.5, GALE.deep, GALE.gold);
    blade(l, 27, 34, 37, 41, 4.5, GALE.deep, GALE.gold);
  });
  galeCrest(p);
  part(p, (l) => ball(l, 24, 12, 5.4, 4.8, GALE.blue));
};

// ---- lanterlo: a drifting lantern spirit -----------------------------------------------------------
const LAN = { metal: rgb('#3a2d52'), metalLight: rgb('#6a5690'), gold: COLOR.gold, goldDark: rgb('#b88a20'), purple: rgb('#9a58c8'), glow: rgb('#d9531e'), ink: rgb('#2a1f3d') };

const lanternBars = (p: Pixels): void => {
  for (const x of [16.5, 20, 28, 31.5]) {
    for (let y = 16; y <= 32; y++) {
      const bulge = 1 - ((y - 24) / 9) ** 2;
      p.set(Math.round(24 + (x - 24) * (1 + 0.1 * bulge)), y, LAN.metal);
    }
  }
};

const lanterloBase = (p: Pixels, back: boolean): void => {
  // ribbons
  part(p, (l) => {
    tube(l, [[19, 37], [15, 40], [18, 43], [13, 46]], [1.5, 1.3, 1.2, 1.1], LAN.purple);
    tube(l, [[29, 37], [33, 40], [30, 43], [35, 46]], [1.5, 1.3, 1.2, 1.1], LAN.purple);
    tube(l, [[24, 38], [26, 41], [22, 44], [25, 46]], [1.6, 1.4, 1.2, 1.1], shade(LAN.purple, 0.12));
  });
  dots(p, LAN.gold, [13, 46], [35, 46], [25, 46]);
  // handle and roof
  part(p, (l) => tube(l, [[18, 12], [19, 6], [24, 3], [29, 6], [30, 12]], [1.3, 1.3, 1.3, 1.3, 1.3], LAN.gold));
  // curling gold horns
  part(p, (l) => {
    tube(l, [[13, 19], [8, 17], [6, 12], [9, 9]], [1.5, 1.4, 1.3, 1.1], LAN.gold);
    tube(l, [[35, 19], [40, 17], [42, 12], [39, 9]], [1.5, 1.4, 1.3, 1.1], LAN.gold);
  });
  part(p, (l) => shape(l, [[12, 16], [36, 16], [30, 9], [18, 9]], LAN.metal, LAN.ink));
  p.rect(13, 14, 22, 2, LAN.gold);
  dots(p, LAN.goldDark, [16, 15], [20, 15], [24, 15], [28, 15], [32, 15]);
  // the lit cage
  part(p, (l) => shape(l, [[14, 16], [34, 16], [36, 24], [34, 33], [14, 33], [12, 24]], LAN.glow));
  flame(p, 24, 33, 18, 16, 0, 0xb83a18);
  lanternBars(p);
  p.rect(13, 31, 22, 2, LAN.metal);
  dots(p, LAN.gold, [15, 32], [19, 32], [23, 32], [27, 32], [31, 32]);
  // base
  part(p, (l) => shape(l, [[14, 33], [34, 33], [29, 39], [19, 39]], LAN.metal, LAN.ink));
  p.rect(18, 37, 12, 1, LAN.gold);
  if (back) return;
  eye(p, 20, 25.5, 1.5, 2.4);
  eye(p, 28, 25.5, 1.5, 2.4);
  dots(p, 0xf49a9a, [17, 28], [18, 28], [30, 28], [31, 28]);
  dots(p, LAN.ink, [23, 28], [24, 29], [25, 28]);
};

const lanterloFront: Painter = (p) => lanterloBase(p, false);

const lanterloBack: Painter = (p) => {
  lanterloBase(p, true);
  // a solid back plate with a gold rune; the flame glows past its edges
  part(p, (l) => shape(l, [[17, 18], [31, 18], [33, 31], [15, 31]], LAN.metalLight, LAN.metal), LAN.ink);
  for (const [x, y] of [[24, 22], [23, 23], [25, 23], [22, 24], [26, 24], [23, 25], [25, 25], [24, 26], [24, 27], [22, 28], [26, 28], [24, 29]]) p.set(x, y, LAN.gold);
  dots(p, LAN.goldDark, [18, 22], [18, 29], [30, 22], [30, 29]);
  p.rect(15, 23, 2, 2, LAN.gold);
  p.rect(15, 28, 2, 2, LAN.gold);
  p.rect(31, 25, 2, 3, LAN.goldDark);
};

const ART: Record<string, Art> = {
  kindlet: { front: kindletFront, back: kindletBack },
  bonfang: { front: bonfangFront, back: bonfangBack },
  brinny: { front: brinnyFront, back: brinnyBack },
  brinemaw: { front: brinemawFront, back: brinemawBack },
  mossop: { front: mossopFront, back: mossopBack },
  mosshorn: { front: mosshornFront, back: mosshornBack },
  pipwing: { front: pipwingFront, back: pipwingBack },
  galecrest: { front: galecrestFront, back: galecrestBack },
  lanterlo: { front: lanterloFront, back: lanterloBack },
};

/** Every species, in the same order as src/data/creatures.json. */
export const CREATURE_IDS: string[] = Object.keys(ART);

/** Draws one species from the front or the back on a transparent 48x48 canvas. Pure and deterministic. */
export function drawCreature(id: string, view: CreatureView): Pixels {
  const art = Object.hasOwn(ART, id) ? ART[id] : undefined;
  if (!art) throw new Error(`No art for creature "${id}"`);
  const canvas = blank();
  art[view](canvas);
  return canvas;
}

