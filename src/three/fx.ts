import * as THREE from 'three';
import { TYPE_COLOR } from '../palette';
import type { TypeId } from '../logic/creature';

interface Item {
  mesh: THREE.Object3D;
  velocity: THREE.Vector3;
  gravity: number;
  spin: THREE.Vector3;
  life: number;
  age: number;
  size: number;
  grow: number; // 0 shrinks away, 1 grows then fades
  swirl?: { center: THREE.Vector3; speed: number };
}

const materials = new Map<string, THREE.MeshBasicMaterial>();
/** `bright` above 1 makes a colour brighter than white, so the high-quality glow picks it up. */
const material = (color: number, bright = 1) => {
  const key = `${color}:${bright}`;
  let m = materials.get(key);
  if (!m) materials.set(key, (m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(bright) })));
  return m;
};
const GEOMETRY = {
  shard: new THREE.TetrahedronGeometry(0.16),
  burr: new THREE.OctahedronGeometry(0.22),
  bolt: new THREE.BoxGeometry(0.07, 0.07, 0.8), // long along z, so lookAt points it
  blade: new THREE.BoxGeometry(0.34, 0.03, 0.5),
  dart: new THREE.ConeGeometry(0.16, 0.6, 5).rotateX(Math.PI / 2),
  spike: new THREE.ConeGeometry(0.09, 0.7, 5),
  drop: new THREE.IcosahedronGeometry(0.1, 0),
  leaf: new THREE.BoxGeometry(0.26, 0.03, 0.15),
  streak: new THREE.BoxGeometry(0.55, 0.035, 0.035),
  cube: new THREE.BoxGeometry(0.1, 0.1, 0.1),
  ball: new THREE.IcosahedronGeometry(0.3, 1),
  ring: new THREE.TorusGeometry(1, 0.06, 6, 24),
  puff: new THREE.IcosahedronGeometry(0.08, 0),
  // Aimed shapes point along z, which `lookAt` turns to the target.
  jaw: new THREE.TorusGeometry(0.42, 0.1, 5, 8, Math.PI).rotateX(-Math.PI / 2), // half a ring lying flat, open in front
  rivet: new THREE.CylinderGeometry(0.15, 0.07, 0.36, 6).rotateX(Math.PI / 2),
  pebble: new THREE.IcosahedronGeometry(0.28, 0).scale(1, 1, 0.45), // like the ring, laid level by a low shot
  wave: new THREE.TorusGeometry(0.7, 0.14, 5, 12, Math.PI), // an upright arch
  plank: new THREE.BoxGeometry(1.1, 0.16, 0.28),
  stone: new THREE.DodecahedronGeometry(0.34, 0),
  vane: new THREE.ExtrudeGeometry(
    new THREE.Shape(Array.from({ length: 8 }, (_, i) => {
      const [angle, reach] = [(i / 8) * Math.PI * 2, i % 2 ? 0.12 : 0.55];
      return new THREE.Vector2(Math.cos(angle) * reach, Math.sin(angle) * reach);
    })),
    { depth: 0.06, bevelEnabled: false },
  ),
  crescent: new THREE.TorusGeometry(0.6, 0.06, 4, 12, Math.PI).rotateX(Math.PI / 2), // its curved edge leads
};
const rand = (min: number, max: number) => min + Math.random() * (max - min);

type Shade = 'base' | 'light' | 'dark';
type Trail = 'sparks' | 'smoke' | 'bubbles' | 'leaves' | 'wind' | 'none';
type Impact = 'burst' | 'puff' | 'splash' | 'roots' | 'petals' | 'cyclone' | 'pillar' | 'melt' | 'flood' | 'rubble' | 'echo' | 'shear';

/** How one move looks: the shot (its shape, size, colour, flight), what it leaves behind, and how it lands. */
interface Look {
  shot: keyof typeof GEOMETRY | 'none';
  size: number;
  shade: Shade;
  ms: number;
  arc: number; // how high the shot curves, in units
  count?: number; // a volley, one shot after another
  gap?: number; // ms between the shots of a volley; 110 when left out
  form?: 'around' | 'abreast'; // the shots fly together: in from all round the target, or side by side
  above?: boolean; // drops onto the target from overhead
  low?: boolean; // runs along the ground
  aim?: boolean; // points along its path instead of tumbling
  flat?: boolean; // spins level, like a disc
  skips?: number; // how many hops the arc is cut into, each lower than the last
  swell?: number; // how many times its size it has grown to by the end
  trail: Trail;
  impact: Impact;
}

/** Each move has its own look inside its type's colours. Unknown moves (Tired Swat) use `plain`. */
export const LOOKS: Record<string, Look> = {
  // Ember: a quick spark, a smoky puff, a rush of flame bolts, and a fireball from the sky.
  coalNip: { shot: 'shard', size: 1.3, shade: 'base', ms: 220, arc: 0.3, trail: 'sparks', impact: 'burst' },
  sootPuff: { shot: 'ball', size: 0.8, shade: 'dark', ms: 430, arc: 0.6, trail: 'smoke', impact: 'puff' },
  kilnRush: { shot: 'bolt', size: 1, shade: 'light', ms: 170, arc: 0, count: 3, aim: true, trail: 'sparks', impact: 'burst' },
  pyreCrash: { shot: 'ball', size: 1.8, shade: 'base', ms: 480, arc: 0, above: true, trail: 'sparks', impact: 'pillar' },
  // Brine: a spray of pellets, a bubbly ball, a wave along the ground, and a falling breaker.
  saltSpit: { shot: 'drop', size: 1, shade: 'light', ms: 200, arc: 0.2, count: 3, trail: 'none', impact: 'splash' },
  foamSlap: { shot: 'ball', size: 1, shade: 'light', ms: 330, arc: 0.7, trail: 'bubbles', impact: 'splash' },
  undertow: { shot: 'ring', size: 0.6, shade: 'base', ms: 460, arc: 0, low: true, trail: 'bubbles', impact: 'splash' },
  breakerSlam: { shot: 'ball', size: 1.9, shade: 'dark', ms: 480, arc: 0, above: true, trail: 'bubbles', impact: 'splash' },
  // Moss: a tumbling burr, a pair of leaf blades, roots from the ground, and a storm of petals.
  burrToss: { shot: 'burr', size: 1.2, shade: 'dark', ms: 400, arc: 1.2, trail: 'none', impact: 'burst' },
  frondLash: { shot: 'blade', size: 1.2, shade: 'light', ms: 230, arc: 0.2, count: 2, aim: true, trail: 'leaves', impact: 'burst' },
  rootClamp: { shot: 'none', size: 1, shade: 'dark', ms: 250, arc: 0, trail: 'none', impact: 'roots' },
  elderBloom: { shot: 'leaf', size: 1.4, shade: 'light', ms: 420, arc: 1, count: 5, trail: 'leaves', impact: 'petals' },
  // Gale: a thin dart of air, a spinning ring, a dive from above, and a whirlwind.
  draftPeck: { shot: 'bolt', size: 0.8, shade: 'light', ms: 150, arc: 0, aim: true, trail: 'wind', impact: 'burst' },
  breezeKick: { shot: 'ring', size: 0.45, shade: 'base', ms: 280, arc: 0.4, trail: 'wind', impact: 'burst' },
  squallDive: { shot: 'dart', size: 1.2, shade: 'base', ms: 320, arc: 0, above: true, aim: true, trail: 'wind', impact: 'cyclone' },
  cycloneBeak: { shot: 'ring', size: 0.9, shade: 'light', ms: 360, arc: 0.3, trail: 'wind', impact: 'cyclone' },
  // Light, heavy and finisher moves. Ember: flicked cinders, a lobbed lump of slag, and a ring of fire along the ground.
  cinderFlick: { shot: 'cube', size: 1.4, shade: 'light', ms: 190, arc: 0.5, count: 2, trail: 'smoke', impact: 'burst' },
  slagHurl: { shot: 'burr', size: 1.9, shade: 'dark', ms: 520, arc: 1.6, trail: 'smoke', impact: 'pillar' },
  forgeBurst: { shot: 'ring', size: 1.1, shade: 'light', ms: 520, arc: 0, low: true, trail: 'sparks', impact: 'pillar' },
  // Brine: a thin jet, spikes skimming the ground, and three waves that rise and fall.
  sprayJab: { shot: 'bolt', size: 0.9, shade: 'light', ms: 180, arc: 0, aim: true, trail: 'bubbles', impact: 'splash' },
  reefGrind: { shot: 'spike', size: 1.4, shade: 'dark', ms: 380, arc: 0, count: 4, low: true, trail: 'none', impact: 'burst' },
  floodCrest: { shot: 'ring', size: 1.5, shade: 'light', ms: 560, arc: 1.2, count: 3, trail: 'bubbles', impact: 'splash' },
  // Moss: popping pods, a coil that ends in roots, and a crown of the forest dropping in.
  podPop: { shot: 'drop', size: 1.8, shade: 'dark', ms: 260, arc: 0.9, count: 3, trail: 'none', impact: 'puff' },
  briarCoil: { shot: 'ring', size: 0.7, shade: 'dark', ms: 400, arc: 0.2, trail: 'leaves', impact: 'roots' },
  canopyFall: { shot: 'burr', size: 2, shade: 'base', ms: 540, arc: 0, above: true, count: 3, trail: 'leaves', impact: 'petals' },
  // Gale: puffs of grit, a dart that dips and climbs into its target, and a train of great rings.
  dustWhirl: { shot: 'puff', size: 2.5, shade: 'base', ms: 240, arc: 0.3, count: 3, trail: 'wind', impact: 'puff' },
  updraftRam: { shot: 'dart', size: 1.7, shade: 'light', ms: 300, arc: -0.8, aim: true, trail: 'wind', impact: 'pillar' },
  roaringGyre: { shot: 'ring', size: 1.6, shade: 'dark', ms: 540, arc: 0, count: 3, trail: 'wind', impact: 'cyclone' },
  // Steady, sure and mighty moves. Ember, from the forge: tongs that snap shut, a row of rivets, and a pour of molten metal.
  tongPinch: { shot: 'jaw', size: 1.2, shade: 'light', ms: 300, arc: 0, count: 2, form: 'around', aim: true, trail: 'sparks', impact: 'burst' },
  rivetVolley: { shot: 'rivet', size: 1.2, shade: 'light', ms: 170, arc: 0, count: 5, gap: 80, aim: true, trail: 'sparks', impact: 'burst' },
  cruciblePour: { shot: 'drop', size: 3, shade: 'light', ms: 420, arc: 0, count: 7, gap: 55, above: true, trail: 'sparks', impact: 'melt' },
  // Brine, from the river: a pebble skipping over the water, arches of water let out of a gate, and a falling weir.
  pebbleSkim: { shot: 'pebble', size: 1.2, shade: 'dark', ms: 540, arc: 1, low: true, skips: 3, trail: 'bubbles', impact: 'splash' },
  sluiceSurge: { shot: 'wave', size: 1.1, shade: 'base', ms: 380, arc: 0, count: 4, gap: 90, low: true, aim: true, trail: 'bubbles', impact: 'splash' },
  weirBreak: { shot: 'plank', size: 1.3, shade: 'dark', ms: 460, arc: 0, count: 5, gap: 70, above: true, trail: 'bubbles', impact: 'flood' },
  // Moss, from the moor: three thorns in a row, bracken closing in all round, and a tumbling cairn.
  thistleRake: { shot: 'dart', size: 1.5,shade: 'dark', ms: 270, arc: 0.4, count: 3, form: 'abreast', aim: true, trail: 'leaves', impact: 'burst' },
  brackenClutch: { shot: 'blade', size: 1.4, shade: 'dark', ms: 360, arc: 0.6, count: 6, form: 'around', aim: true, trail: 'leaves', impact: 'roots' },
  cairnTopple: { shot: 'stone', size: 1.3, shade: 'dark', ms: 500, arc: 0, count: 4, gap: 120, above: true, trail: 'none', impact: 'rubble' },
  // Gale, from the peaks: a whirling weathervane, a note that widens as it travels, and blades of wind from above.
  vaneSpin: { shot: 'vane', size: 1.3, shade: 'base', ms: 360, arc: 0.2, flat: true, trail: 'wind', impact: 'burst' },
  cragWhistle: { shot: 'ring', size: 0.25, shade: 'light', ms: 380, arc: 0, count: 4, aim: true, swell: 3.5, trail: 'none', impact: 'echo' },
  summitShear: { shot: 'crescent', size: 1.8, shade: 'light', ms: 340, arc: 0, count: 3, gap: 130, above: true, aim: true, trail: 'wind', impact: 'shear' },
  plain: { shot: 'cube', size: 2, shade: 'base', ms: 260, arc: 0.6, trail: 'none', impact: 'burst' },
};

interface Shot {
  mesh?: THREE.Mesh;
  look: Look;
  from: THREE.Vector3;
  to: THREE.Vector3;
  time: number; // ms; below 0 while it waits its turn in a volley
  type: TypeId | null;
  onHit?: () => void;
  trail: number;
}

const tone = (type: TypeId | null) => {
  if (!type) return { base: 0xffffff, light: 0xffffff, dark: 0xb8c0d0 };
  const t = TYPE_COLOR[type];
  return { base: t.base, light: t.light, dark: t.dark };
};

/** Short-lived particles, projectiles and rings, all in a type's colours. Shapes and motion differ by type. */
export class Effects {
  readonly group = new THREE.Group();
  private items: Item[] = [];
  private shots: Shot[] = [];

  private add(mesh: THREE.Object3D, item: Partial<Item> & { life: number }): Item {
    const full: Item = { mesh, velocity: new THREE.Vector3(), gravity: 0, spin: new THREE.Vector3(), age: 0, size: mesh.scale.x, grow: 0, ...item };
    this.group.add(mesh);
    this.items.push(full);
    return full;
  }

  private particle(geometry: THREE.BufferGeometry, color: number, at: THREE.Vector3, bright = 1, size = 1): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, material(color, bright));
    mesh.position.copy(at);
    mesh.scale.setScalar(size);
    return mesh;
  }

  /** The burst when a move lands. `power` scales the count (a sharp hit, or one its type is weak to, is bigger). */
  burst(at: THREE.Vector3, type: TypeId | null, power = 1, size = 1): void {
    const c = tone(type);
    const count = Math.round(16 * power);
    for (let i = 0; i < count; i++) {
      const color = [c.base, c.light, c.dark][i % 3];
      const angle = (i / count) * Math.PI * 2 + Math.random();
      const speed = rand(1.6, 3.4) * Math.sqrt(power);
      const dir = new THREE.Vector3(Math.cos(angle), rand(0.1, 0.9), Math.sin(angle));
      switch (type) {
        case 'ember': {
          const p = this.particle(GEOMETRY.shard, i % 4 === 0 ? 0xffd34a : color, at, 1, size);
          this.add(p, { velocity: dir.multiplyScalar(speed * 0.6).setY(rand(1.5, 3.2)), gravity: -1.2, life: rand(0.5, 0.9), spin: new THREE.Vector3(rand(-6, 6), rand(-6, 6), 0) });
          break;
        }
        case 'brine': {
          const p = this.particle(GEOMETRY.drop, color, at, 1, size);
          this.add(p, { velocity: dir.multiplyScalar(speed), gravity: 7, life: rand(0.6, 0.9) });
          break;
        }
        case 'moss': {
          const p = this.particle(GEOMETRY.leaf, color, at, 1, size);
          this.add(p, { velocity: dir.multiplyScalar(speed * 0.8), gravity: 1.2, life: rand(0.7, 1.1), spin: new THREE.Vector3(rand(-8, 8), rand(-8, 8), rand(-8, 8)) });
          break;
        }
        case 'gale': {
          const p = this.particle(GEOMETRY.streak, color, at, 1, size);
          p.rotation.y = angle;
          this.add(p, { velocity: new THREE.Vector3(), life: rand(0.5, 0.8), swirl: { center: at.clone(), speed: rand(5, 9) }, grow: 1 });
          p.position.set(at.x + Math.cos(angle) * 0.2, at.y + rand(-0.3, 0.5), at.z + Math.sin(angle) * 0.2);
          break;
        }
        default: {
          const p = this.particle(GEOMETRY.cube, color, at, 1, size);
          this.add(p, { velocity: dir.multiplyScalar(speed), gravity: 3, life: rand(0.4, 0.7) });
        }
      }
    }
    if (power > 1.2) this.ring(at, c.light, 1.8);
  }

  /** An expanding ring that fades by shrinking its tube. */
  ring(at: THREE.Vector3, color: number, size = 1.5, bright = 1): void {
    const mesh = new THREE.Mesh(GEOMETRY.ring, material(color, bright));
    mesh.position.copy(at);
    mesh.rotation.x = Math.PI / 2;
    mesh.scale.setScalar(0.2);
    this.add(mesh, { life: 0.5, grow: 1 }).size = size;
  }

  /** Small bits drifting up (`rise` 1), down (-1) or outward (0): healing, catching, send-out. */
  sparkles(at: THREE.Vector3, color: number, count = 14, rise = 1, bright = 1): void {
    for (let i = 0; i < count; i++) {
      const p = this.particle(GEOMETRY.cube, i % 3 ? color : 0xffffff, new THREE.Vector3(at.x + rand(-0.5, 0.5), at.y + rand(0, 0.8), at.z + rand(-0.5, 0.5)), bright);
      const angle = rand(0, Math.PI * 2);
      this.add(p, {
        velocity: rise === 0 ? new THREE.Vector3(Math.cos(angle) * 1.6, rand(0.5, 1.6), Math.sin(angle) * 1.6) : new THREE.Vector3(rand(-0.3, 0.3), rise * rand(1, 2), rand(-0.3, 0.3)),
        life: rand(0.6, 1.1), spin: new THREE.Vector3(rand(-4, 4), rand(-4, 4), 0),
      });
    }
  }

  /** A few soft puffs that swell and fade, kicked up by a footstep. */
  dust(at: THREE.Vector3, color: number, count = 3): void {
    for (let i = 0; i < count; i++) {
      const p = this.particle(GEOMETRY.puff, color, new THREE.Vector3(at.x + rand(-0.12, 0.12), at.y + 0.05, at.z + rand(-0.12, 0.12)));
      p.scale.setScalar(rand(0.7, 1.1));
      this.add(p, { velocity: new THREE.Vector3(rand(-0.4, 0.4), rand(0.25, 0.5), rand(-0.4, 0.4)), life: rand(0.35, 0.55), grow: 1 });
    }
  }

  /** Fires a move from one spot at another in its own look, then calls `onHit` when the last shot arrives. */
  shoot(move: string, type: TypeId | null, from: THREE.Vector3, to: THREE.Vector3, onHit: () => void): void {
    const look = LOOKS[move] ?? LOOKS.plain;
    const count = look.count ?? 1;
    const ahead = to.clone().sub(from).setY(0).normalize();
    const across = new THREE.Vector3(-ahead.z, 0, ahead.x);
    for (let i = 0; i < count; i++) {
      const start = from.clone();
      const end = to.clone();
      if (look.above) start.set(to.x - 0.6, to.y + 5, to.z + 0.4);
      if (look.low) start.y = end.y = 0.45;
      if (look.form === 'around') {
        const angle = (i / count) * Math.PI * 2; // the first comes from the side, so a pair pinches
        const out = across.clone().multiplyScalar(Math.cos(angle)).addScaledVector(ahead, Math.sin(angle));
        start.copy(to).addScaledVector(out, 2.6);
        end.addScaledVector(out, 0.35);
      } else if (look.form === 'abreast') {
        const lane = (i - (count - 1) / 2) * 0.55;
        start.addScaledVector(across, lane);
        end.addScaledVector(across, lane);
      } else if (count > 1) end.add(new THREE.Vector3(rand(-0.3, 0.3), rand(-0.2, 0.3), rand(-0.3, 0.3)));
      let mesh: THREE.Mesh | undefined;
      if (look.shot !== 'none') {
        mesh = new THREE.Mesh(GEOMETRY[look.shot], material(tone(type)[look.shade]));
        mesh.scale.setScalar(look.size);
        if (look.low || look.flat) mesh.rotation.x = Math.PI / 2;
        mesh.visible = false;
        this.group.add(mesh);
      }
      const time = look.form ? 0 : -i * (look.gap ?? 110);
      this.shots.push({ mesh, look, from: start, to: end, time, type, onHit: i === count - 1 ? onHit : undefined, trail: 0 });
    }
  }

  /** How a move lands. `power` grows it for a sharp hit, or one its type is weak to. */
  impact(move: string, type: TypeId | null, at: THREE.Vector3, power = 1): void {
    const c = tone(type);
    const ground = new THREE.Vector3(at.x, 0.4, at.z);
    const big = 1.6; // landing bits are bigger than trail bits, so they read next to a large target
    switch ((LOOKS[move] ?? LOOKS.plain).impact) {
      case 'burst':
        return this.burst(at, type, power, big);
      case 'puff':
        for (let i = 0; i < 12 * power; i++) {
          const angle = (i / 12) * Math.PI * 2;
          const p = this.particle(GEOMETRY.ball, i % 2 ? c.dark : 0x4a4048, at, 1, big);
          p.scale.setScalar(rand(0.6, 1.0));
          this.add(p, { velocity: new THREE.Vector3(Math.cos(angle) * 1.6, rand(0.3, 1.2), Math.sin(angle) * 1.6), life: rand(0.6, 0.9), grow: 1 });
        }
        return this.burst(at, type, 0.5 * power, big);
      case 'splash':
        for (let i = 0; i < 22 * power; i++) {
          const angle = rand(0, Math.PI * 2);
          const p = this.particle(GEOMETRY.drop, [c.light, 0xffffff, c.base][i % 3], ground, 1, big * 1.4);
          this.add(p, { velocity: new THREE.Vector3(Math.cos(angle) * rand(0.8, 2.2), rand(3, 5.5), Math.sin(angle) * rand(0.8, 2.2)), gravity: 12, life: rand(0.6, 0.9) });
        }
        this.ring(ground, c.light, 1.6 * power);
        return;
      case 'roots':
        for (let i = 0; i < 7; i++) {
          const angle = (i / 7) * Math.PI * 2;
          const p = this.particle(GEOMETRY.spike, i % 2 ? c.dark : c.base, new THREE.Vector3(at.x + Math.cos(angle) * 1.1, -0.1, at.z + Math.sin(angle) * 1.1), 1, big);
          p.rotation.set(Math.sin(angle) * -0.5, 0, Math.cos(angle) * 0.5); // leaning in to grip
          p.scale.setScalar(1.8 * Math.sqrt(power));
          this.add(p, { velocity: new THREE.Vector3(0, 3.2, 0), gravity: 9, life: 0.75 });
        }
        return this.burst(at, type, 0.6 * power, big);
      case 'petals':
        for (let i = 0; i < 26 * power; i++) {
          const angle = rand(0, Math.PI * 2);
          const p = this.particle(GEOMETRY.leaf, [c.light, 0xf4a0c0, c.base, 0xfbf8ee][i % 4], new THREE.Vector3(at.x + Math.cos(angle) * 0.4, at.y + rand(-0.4, 0.6), at.z + Math.sin(angle) * 0.4), 1, big);
          this.add(p, { life: rand(0.8, 1.2), swirl: { center: at.clone(), speed: rand(4, 7) }, spin: new THREE.Vector3(rand(-6, 6), 0, rand(-6, 6)), gravity: -0.6 });
        }
        this.ring(at, c.light, 2 * power);
        return;
      case 'cyclone':
        for (let i = 0; i < 24 * power; i++) {
          const angle = (i / 24) * Math.PI * 2;
          const p = this.particle(GEOMETRY.streak, i % 2 ? c.light : c.base, new THREE.Vector3(at.x + Math.cos(angle) * 0.5, ground.y + (i / 24) * 1.8, at.z + Math.sin(angle) * 0.5), 1, big);
          p.rotation.y = angle;
          this.add(p, { life: rand(0.6, 0.9), swirl: { center: at.clone(), speed: rand(8, 12) }, grow: 1 });
        }
        this.ring(ground, c.light, 1.8 * power);
        return;
      case 'pillar':
        for (let i = 0; i < 26 * power; i++) {
          const p = this.particle(GEOMETRY.shard, [c.base, c.light, 0xffd34a][i % 3], new THREE.Vector3(at.x + rand(-0.4, 0.4), ground.y, at.z + rand(-0.4, 0.4)), 1, big);
          this.add(p, { velocity: new THREE.Vector3(rand(-0.3, 0.3), rand(3, 6), rand(-0.3, 0.3)), gravity: 2, life: rand(0.6, 1), spin: new THREE.Vector3(rand(-6, 6), rand(-6, 6), 0) });
        }
        this.ring(ground, 0xffd34a, 2.2 * power);
        return this.burst(at, type, power, big);
      case 'melt': // glowing metal spatters up while the pool spreads and steams
        for (let i = 0; i < 20 * power; i++) {
          const angle = rand(0, Math.PI * 2);
          const p = this.particle(GEOMETRY.drop, [0xffd34a, c.light, c.base][i % 3], ground, 1, rand(1.6, 3));
          this.add(p, { velocity: new THREE.Vector3(Math.cos(angle) * rand(0.6, 2), rand(2.5, 5), Math.sin(angle) * rand(0.6, 2)), gravity: 9, life: rand(0.6, 0.9) });
        }
        for (let i = 0; i < 8; i++) {
          const p = this.particle(GEOMETRY.ball, 0x4a4048, new THREE.Vector3(at.x + rand(-0.8, 0.8), ground.y, at.z + rand(-0.8, 0.8)), 1, rand(0.7, 1.1));
          this.add(p, { velocity: new THREE.Vector3(0, rand(1, 2), 0), life: rand(0.8, 1.2), grow: 1 });
        }
        for (const [color, size] of [[c.base, 2.2], [c.light, 1.5], [0xffd34a, 0.8]]) this.ring(ground, color, size * power);
        return;
      case 'flood': // the water rushes outward along the ground, carrying broken planks
        for (let i = 0; i < 30 * power; i++) {
          const angle = (i / 30) * Math.PI * 2;
          const p = this.particle(GEOMETRY.drop, [c.light, 0xffffff, c.base][i % 3], ground, 1, big * 1.6);
          this.add(p, { velocity: new THREE.Vector3(Math.cos(angle) * rand(2.5, 4), rand(1, 2.4), Math.sin(angle) * rand(2.5, 4)), gravity: 5, life: rand(0.7, 1) });
        }
        for (let i = 0; i < 5; i++) {
          const angle = (i / 5) * Math.PI * 2 + rand(0, 1);
          const p = this.particle(GEOMETRY.plank, c.dark, at, 1, 0.7);
          this.add(p, { velocity: new THREE.Vector3(Math.cos(angle) * 2, rand(2, 3.5), Math.sin(angle) * 2), gravity: 8, life: 0.9, spin: new THREE.Vector3(rand(-6, 6), rand(-6, 6), 0) });
        }
        this.ring(ground, c.light, 1.4 * power);
        this.ring(ground, c.base, 2.2 * power);
        return;
      case 'rubble': // stones bounce off in a cloud of dust
        for (let i = 0; i < 14 * power; i++) {
          const angle = (i / 14) * Math.PI * 2;
          const p = this.particle(GEOMETRY.stone, [c.dark, 0x8a8f86, c.base][i % 3], at, 1, rand(0.5, 1));
          this.add(p, { velocity: new THREE.Vector3(Math.cos(angle) * rand(1.2, 2.6), rand(2, 4.5), Math.sin(angle) * rand(1.2, 2.6)), gravity: 10, life: rand(0.8, 1.1), spin: new THREE.Vector3(rand(-7, 7), rand(-7, 7), 0) });
        }
        this.dust(ground, 0xb9b3a2, 12);
        return this.burst(at, type, 0.5 * power, big);
      case 'echo': // the note rings on in a stack of circles
        for (let i = 0; i < 4; i++) this.ring(new THREE.Vector3(at.x, ground.y + i * 0.45, at.z), i % 2 ? c.base : c.light, (2.1 - i * 0.4) * power);
        return this.burst(at, type, 0.7 * power, big);
      case 'shear': // long streaks fly straight out from the cut
        for (let i = 0; i < 20 * power; i++) {
          const angle = (i / 20) * Math.PI * 2;
          const p = this.particle(GEOMETRY.streak, i % 2 ? c.light : 0xffffff, new THREE.Vector3(at.x, at.y + rand(-0.3, 0.4), at.z), 1, big * 1.6);
          p.rotation.y = -angle; // the streak is long along x
          this.add(p, { velocity: new THREE.Vector3(Math.cos(angle) * rand(4, 6.5), 0, Math.sin(angle) * rand(4, 6.5)), life: rand(0.4, 0.6) });
        }
        this.ring(at, c.light, 2.2 * power);
        return this.burst(at, type, 0.6 * power, big);
    }
  }

  /** The bits a shot leaves behind it. */
  private trail(shot: Shot, at: THREE.Vector3): void {
    const c = tone(shot.type);
    switch (shot.look.trail) {
      case 'sparks':
        this.add(this.particle(GEOMETRY.shard, c.light, at), { velocity: new THREE.Vector3(rand(-0.3, 0.3), 0.8, rand(-0.3, 0.3)), life: 0.3 });
        return;
      case 'smoke': {
        const p = this.particle(GEOMETRY.ball, 0x4a4048, at);
        p.scale.setScalar(0.35);
        this.add(p, { velocity: new THREE.Vector3(0, 0.5, 0), life: 0.5, grow: 1 });
        return;
      }
      case 'bubbles':
        this.add(this.particle(GEOMETRY.drop, 0xffffff, at.clone().add(new THREE.Vector3(rand(-0.15, 0.15), rand(-0.15, 0.15), 0))), { velocity: new THREE.Vector3(0, 0.6, 0), life: 0.4, grow: 1 });
        return;
      case 'leaves':
        this.add(this.particle(GEOMETRY.leaf, c.base, at), { gravity: 1.5, life: 0.45, spin: new THREE.Vector3(rand(-8, 8), rand(-8, 8), 0) });
        return;
      case 'wind': {
        const p = this.particle(GEOMETRY.streak, c.light, at);
        p.lookAt(shot.to);
        p.rotateY(Math.PI / 2); // the streak is long along x
        this.add(p, { life: 0.22 });
        return;
      }
      case 'none':
    }
  }

  update(dt: number): void {
    const at = new THREE.Vector3();
    for (const shot of this.shots) {
      shot.time += dt * 1000;
      if (shot.time < 0) continue;
      const { look } = shot;
      const k = Math.min(1, shot.time / look.ms);
      at.lerpVectors(shot.from, shot.to, look.above ? k * k : k);
      if (look.skips) at.y += Math.abs(Math.sin(k * Math.PI * look.skips)) * look.arc * (1 - k * 0.7);
      else at.y += Math.sin(k * Math.PI) * look.arc;
      if (shot.mesh) {
        shot.mesh.visible = true;
        shot.mesh.position.copy(at);
        if (look.swell) shot.mesh.scale.setScalar(look.size * (1 + (look.swell - 1) * k));
        if (look.aim) {
          shot.mesh.lookAt(shot.to);
        } else if (look.low || look.flat) {
          shot.mesh.rotation.z += dt * 12;
        } else {
          shot.mesh.rotation.x += dt * 9;
          shot.mesh.rotation.y += dt * 11;
        }
      }
      shot.trail -= dt;
      if (shot.trail <= 0 && look.shot !== 'none') {
        shot.trail = 0.035;
        this.trail(shot, at);
      }
      if (k >= 1) {
        if (shot.mesh) this.group.remove(shot.mesh);
        shot.onHit?.();
      }
    }
    this.shots = this.shots.filter((s) => s.time < s.look.ms);

    for (const item of this.items) {
      item.age += dt;
      const k = item.age / item.life;
      item.velocity.y -= item.gravity * dt;
      item.mesh.position.addScaledVector(item.velocity, dt);
      if (item.swirl) {
        const rel = item.mesh.position.clone().sub(item.swirl.center);
        const a = item.swirl.speed * dt;
        const x = rel.x * Math.cos(a) - rel.z * Math.sin(a);
        const z = rel.x * Math.sin(a) + rel.z * Math.cos(a);
        item.mesh.position.set(item.swirl.center.x + x * 1.04, item.mesh.position.y + dt * 0.8, item.swirl.center.z + z * 1.04);
        item.mesh.rotation.y += a;
      }
      item.mesh.rotation.x += item.spin.x * dt;
      item.mesh.rotation.y += item.spin.y * dt;
      item.mesh.rotation.z += item.spin.z * dt;
      const fade = item.grow ? Math.sin(Math.min(1, k) * Math.PI) : 1 - k;
      item.mesh.scale.setScalar(Math.max(0.001, item.size * (item.grow && (item.mesh as THREE.Mesh).geometry === GEOMETRY.ring ? 0.2 + k * 1.2 : fade)));
    }
    this.items = this.items.filter((item) => {
      if (item.age < item.life) return true;
      this.group.remove(item.mesh);
      return false;
    });
  }

  clear(): void {
    for (const item of this.items) this.group.remove(item.mesh);
    for (const shot of this.shots) if (shot.mesh) this.group.remove(shot.mesh);
    this.items = [];
    this.shots = [];
  }
}
