import * as THREE from 'three';
import type { Npc } from '../logic/world';

/** Colours for one person. The hero is a teal cap and an orange jacket. */
export interface Outfit { hair: number; skin: number; top: number; bottom: number; accent: number }

export const OUTFITS = {
  hero: { hair: 0x2d2a3a, skin: 0xf2c29b, top: 0xe8873a, bottom: 0x3c5a4a, accent: 0x2fb8a8 },
  villager: { hair: 0xa8742c, skin: 0xf2c29b, top: 0x78b84a, bottom: 0x7a6240, accent: 0xf2c740 },
  villagerAlt: { hair: 0xb8481e, skin: 0xf6cfae, top: 0xd8689e, bottom: 0x8a5aa8, accent: 0x7fb8f4 },
  keeper: { hair: 0x2a2a3c, skin: 0xd9a07c, top: 0xd8473c, bottom: 0x3e4258, accent: 0xf2c740 },
  leader: { hair: 0xcfd6e6, skin: 0xe0a882, top: 0x2f4ea8, bottom: 0x232a4c, accent: 0xf2c740 },
  nurse: { hair: 0xa8502a, skin: 0xf2c29b, top: 0xf4a0b8, bottom: 0xf4f0ee, accent: 0xe5483a },
  clerk: { hair: 0x3c3a3a, skin: 0xe8b690, top: 0xf4eed6, bottom: 0x5a6e3a, accent: 0x3fa85a },
  woodcutter: { hair: 0x6a4426, skin: 0xd9a07c, top: 0xa8402e, bottom: 0x4a5236, accent: 0xe8a33a },
  roadmender: { hair: 0x8a8f98, skin: 0xc98d68, top: 0x4a6a8a, bottom: 0x5a4a3e, accent: 0xf08a2c },
} satisfies Record<string, Outfit>;
export type OutfitName = keyof typeof OUTFITS;

/** Who an NPC looks like: a road guard by trade, a nurse, a clerk, a Keeper or leader, or one of two villagers. */
export function outfitOf(npc: Npc, index: number): OutfitName {
  if (npc.look) return npc.look;
  if (npc.gate) return npc.gate.trade;
  if (npc.role === 'nurse') return 'nurse';
  if (npc.role === 'clerk') return 'clerk';
  if (npc.keeper) return npc.keeper.badge ? 'leader' : 'keeper';
  return index % 2 ? 'villagerAlt' : 'villager';
}

export const lambert = (color: number, extra: THREE.MeshLambertMaterialParameters = {}) =>
  new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });

/** A small low-poly person: round head, box body, swinging arms and legs. Faces +z (south on the map). */
export class Person {
  readonly root = new THREE.Group();
  private readonly legs: THREE.Group[] = [];
  private readonly arms: THREE.Group[] = [];
  private readonly body: THREE.Group = new THREE.Group();
  private readonly head = new THREE.Group();
  private time = Math.random() * 6;
  private idle = Math.random() * 20; // seconds standing still, for the look-around and the wave
  /** Glance around and now and then wave while standing. Off for the hero, who only breathes. */
  fidget = true;

  constructor(name: OutfitName) {
    const o: Outfit = OUTFITS[name];
    const part = (geometry: THREE.BufferGeometry, color: number, x: number, y: number, z = 0) => {
      const mesh = new THREE.Mesh(geometry, lambert(color));
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      return mesh;
    };
    const limb = (color: number, x: number, top: number, w: number, h: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, top, 0);
      pivot.add(part(new THREE.BoxGeometry(w, h, w), color, 0, -h / 2));
      return pivot;
    };

    for (const x of [-0.1, 0.1]) {
      const leg = limb(o.bottom, x, 0.34, 0.14, 0.34);
      leg.children[0].add(part(new THREE.BoxGeometry(0.16, 0.07, 0.2), 0x2a2038, 0, -0.17, 0.03)); // shoe
      this.legs.push(leg);
      this.root.add(leg);
    }
    this.body.add(part(new THREE.BoxGeometry(0.4, 0.4, 0.26), o.top, 0, 0.55));
    for (const x of [-0.26, 0.26]) {
      const arm = limb(o.top, x, 0.72, 0.11, 0.34);
      arm.children[0].add(part(new THREE.SphereGeometry(0.06, 6, 5), o.skin, 0, -0.18)); // hand
      this.arms.push(arm);
      this.body.add(arm);
    }
    const head = this.head;
    head.position.y = 0.98;
    head.add(part(new THREE.IcosahedronGeometry(0.21, 1), o.skin, 0, 0));
    for (const x of [-0.075, 0.075]) head.add(part(new THREE.SphereGeometry(0.035, 6, 5), 0x1b1f33, x, 0.0, 0.19));
    head.add(part(new THREE.SphereGeometry(0.03, 5, 4), 0xe8a0a0, 0, -0.06, 0.2)); // nose
    // hair covers the back and top of the head
    const hair = part(new THREE.SphereGeometry(0.225, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.62), o.hair, 0, 0.01, -0.02);
    head.add(hair);
    this.accessories(name, head, o, part);
    this.body.add(head);
    this.root.add(this.body);
  }

  private accessories(
    name: OutfitName, head: THREE.Group, o: Outfit,
    part: (g: THREE.BufferGeometry, c: number, x: number, y: number, z?: number) => THREE.Mesh,
  ): void {
    if (name === 'hero') {
      head.add(part(new THREE.SphereGeometry(0.235, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.45), o.accent, 0, 0.02, 0));
      head.add(part(new THREE.BoxGeometry(0.28, 0.03, 0.14), o.accent, 0, 0.07, 0.2)); // cap brim
      head.add(part(new THREE.SphereGeometry(0.035, 5, 4), 0xfbf8ee, 0, 0.2, 0.1)); // cap badge
    } else if (name === 'keeper' || name === 'leader') {
      const band = part(new THREE.TorusGeometry(0.215, 0.03, 5, 12), o.accent, 0, 0.07, 0); // headband
      band.rotation.x = Math.PI / 2;
      head.add(band);
      if (name === 'leader') this.body.add(part(new THREE.BoxGeometry(0.46, 0.5, 0.05), 0xd8473c, 0, 0.5, -0.16)); // cape
    } else if (name === 'nurse') {
      head.add(part(new THREE.BoxGeometry(0.3, 0.1, 0.2), 0xfbf8ee, 0, 0.22, 0.02)); // nurse cap
      head.add(part(new THREE.BoxGeometry(0.1, 0.03, 0.02), o.accent, 0, 0.23, 0.13));
      head.add(part(new THREE.BoxGeometry(0.03, 0.1, 0.02), o.accent, 0, 0.23, 0.13));
    } else if (name === 'clerk') {
      this.body.add(part(new THREE.BoxGeometry(0.34, 0.3, 0.04), o.accent, 0, 0.45, 0.15)); // apron
    } else if (name === 'woodcutter') {
      head.add(part(new THREE.SphereGeometry(0.235, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.4), o.accent, 0, 0.03, -0.01)); // knit cap
      head.add(part(new THREE.BoxGeometry(0.24, 0.1, 0.08), o.hair, 0, -0.14, 0.15)); // beard
      const haft = part(new THREE.BoxGeometry(0.06, 0.66, 0.06), 0x8a5a34, 0, 0.6, -0.17); // axe across the back
      haft.rotation.z = 0.5;
      const blade = part(new THREE.BoxGeometry(0.2, 0.14, 0.05), 0xb9c2cc, -0.2, 0.9, -0.17);
      blade.rotation.z = 0.5;
      this.body.add(haft, blade);
    } else if (name === 'roadmender') {
      head.add(part(new THREE.CylinderGeometry(0.34, 0.36, 0.035, 10), 0xd9c08a, 0, 0.12, 0)); // wide straw hat
      head.add(part(new THREE.CylinderGeometry(0.17, 0.21, 0.14, 10), 0xd9c08a, 0, 0.2, 0));
      this.body.add(part(new THREE.BoxGeometry(0.42, 0.26, 0.28), o.accent, 0, 0.6)); // bright waistcoat
      this.body.add(part(new THREE.BoxGeometry(0.425, 0.05, 0.285), 0xfbf8ee, 0, 0.57)); // its pale band
      const haft = part(new THREE.BoxGeometry(0.05, 0.7, 0.05), 0x8a5a34, 0, 0.6, -0.19); // pickaxe across the back
      const point = part(new THREE.ConeGeometry(0.05, 0.42, 4), 0x9aa3ad, 0.17, 0.89, -0.19);
      haft.rotation.z = -0.5;
      point.rotation.z = -0.5 + Math.PI / 2;
      this.body.add(haft, point);
    }
  }

  /** `walk` 0..1 is how much the legs and arms swing. Call every frame. */
  animate(dt: number, walk: number): void {
    this.time += dt * (walk > 0 ? 11 : 2.2);
    this.idle = walk > 0 ? 0 : this.idle + dt;
    const swing = Math.sin(this.time) * 0.8 * walk;
    this.legs[0].rotation.x = swing;
    this.legs[1].rotation.x = -swing;
    this.arms[0].rotation.x = -swing * 0.8;
    this.arms[1].rotation.x = swing * 0.8;
    this.body.position.y = walk > 0 ? Math.abs(Math.sin(this.time)) * 0.04 : Math.sin(this.time) * 0.008;
    this.body.scale.y = walk > 0 ? 1 : 1 + Math.sin(this.time * 0.9) * 0.012; // breathing
    if (walk > 0 || !this.fidget) {
      this.head.rotation.set(0, 0, 0);
      return;
    }
    // Standing about: a slow look left and right, a tilt, and a short wave every 9 seconds or so.
    const t = this.idle;
    this.head.rotation.y = Math.sin(t * 0.45) * 0.45 * Math.min(1, t);
    this.head.rotation.z = Math.sin(t * 0.3 + 1) * 0.08;
    const wave = (t % 9) - 7;
    if (wave > 0) {
      const k = Math.sin((wave / 2) * Math.PI);
      this.arms[0].rotation.z = -k * 2.4;
      this.arms[0].rotation.x = Math.sin(t * 14) * 0.25 * k;
    } else {
      this.arms[0].rotation.z = 0;
    }
  }

  /** Face straight ahead, for talking. */
  lookAhead(): void {
    this.idle = 0;
    this.head.rotation.set(0, 0, 0);
  }

  /** Lifts the right arm for a throw: 0 is down, 1 is overhead. */
  raiseArm(amount: number): void {
    this.arms[1].rotation.x = -amount * 2.7;
  }

  /** Turn to face a map direction. */
  face(direction: 'up' | 'down' | 'left' | 'right'): void {
    this.root.rotation.y = { down: 0, up: Math.PI, left: -Math.PI / 2, right: Math.PI / 2 }[direction];
  }
}
