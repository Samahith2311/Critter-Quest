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
  drop: new THREE.IcosahedronGeometry(0.1, 0),
  leaf: new THREE.BoxGeometry(0.26, 0.03, 0.15),
  streak: new THREE.BoxGeometry(0.55, 0.035, 0.035),
  cube: new THREE.BoxGeometry(0.1, 0.1, 0.1),
  ball: new THREE.IcosahedronGeometry(0.3, 1),
  ring: new THREE.TorusGeometry(1, 0.06, 6, 24),
  puff: new THREE.IcosahedronGeometry(0.08, 0),
};
const rand = (min: number, max: number) => min + Math.random() * (max - min);

const tone = (type: TypeId | null) => {
  if (!type) return { base: 0xffffff, light: 0xffffff, dark: 0xb8c0d0 };
  const t = TYPE_COLOR[type];
  return { base: t.base, light: t.light, dark: t.dark };
};

/** Short-lived particles, projectiles and rings, all in a type's colours. Shapes and motion differ by type. */
export class Effects {
  readonly group = new THREE.Group();
  private items: Item[] = [];
  private shots: { mesh: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3; time: number; ms: number; type: TypeId | null; onHit: () => void; trail: number }[] = [];

  private add(mesh: THREE.Object3D, item: Partial<Item> & { life: number }): Item {
    const full: Item = { mesh, velocity: new THREE.Vector3(), gravity: 0, spin: new THREE.Vector3(), age: 0, size: mesh.scale.x, grow: 0, ...item };
    this.group.add(mesh);
    this.items.push(full);
    return full;
  }

  private particle(geometry: THREE.BufferGeometry, color: number, at: THREE.Vector3, bright = 1): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, material(color, bright));
    mesh.position.copy(at);
    return mesh;
  }

  /** The burst when a move lands. `power` scales the count (a crit or a super effective hit is bigger). */
  burst(at: THREE.Vector3, type: TypeId | null, power = 1): void {
    const c = tone(type);
    const count = Math.round(16 * power);
    for (let i = 0; i < count; i++) {
      const color = [c.base, c.light, c.dark][i % 3];
      const angle = (i / count) * Math.PI * 2 + Math.random();
      const speed = rand(1.6, 3.4) * Math.sqrt(power);
      const dir = new THREE.Vector3(Math.cos(angle), rand(0.1, 0.9), Math.sin(angle));
      switch (type) {
        case 'ember': {
          const p = this.particle(GEOMETRY.shard, i % 4 === 0 ? 0xffd34a : color, at);
          this.add(p, { velocity: dir.multiplyScalar(speed * 0.6).setY(rand(1.5, 3.2)), gravity: -1.2, life: rand(0.5, 0.9), spin: new THREE.Vector3(rand(-6, 6), rand(-6, 6), 0) });
          break;
        }
        case 'brine': {
          const p = this.particle(GEOMETRY.drop, color, at);
          this.add(p, { velocity: dir.multiplyScalar(speed), gravity: 7, life: rand(0.6, 0.9) });
          break;
        }
        case 'moss': {
          const p = this.particle(GEOMETRY.leaf, color, at);
          this.add(p, { velocity: dir.multiplyScalar(speed * 0.8), gravity: 1.2, life: rand(0.7, 1.1), spin: new THREE.Vector3(rand(-8, 8), rand(-8, 8), rand(-8, 8)) });
          break;
        }
        case 'gale': {
          const p = this.particle(GEOMETRY.streak, color, at);
          p.rotation.y = angle;
          this.add(p, { velocity: new THREE.Vector3(), life: rand(0.5, 0.8), swirl: { center: at.clone(), speed: rand(5, 9) }, grow: 1 });
          p.position.set(at.x + Math.cos(angle) * 0.2, at.y + rand(-0.3, 0.5), at.z + Math.sin(angle) * 0.2);
          break;
        }
        default: {
          const p = this.particle(GEOMETRY.cube, color, at);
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

  /** A type-coloured shot that flies from one spot to another, then calls `onHit`. */
  projectile(from: THREE.Vector3, to: THREE.Vector3, type: TypeId | null, ms: number, onHit: () => void): void {
    const c = tone(type);
    const mesh = new THREE.Mesh(type === 'gale' ? GEOMETRY.ring : GEOMETRY.ball, material(c.base));
    if (type === 'gale') mesh.scale.setScalar(0.35);
    mesh.position.copy(from);
    this.group.add(mesh);
    this.shots.push({ mesh, from: from.clone(), to: to.clone(), time: 0, ms, type, onHit, trail: 0 });
  }

  update(dt: number): void {
    for (const shot of this.shots) {
      shot.time += dt * 1000;
      const k = Math.min(1, shot.time / shot.ms);
      shot.mesh.position.lerpVectors(shot.from, shot.to, k);
      shot.mesh.position.y += Math.sin(k * Math.PI) * 0.6;
      shot.mesh.rotation.x += dt * 9;
      shot.mesh.rotation.y += dt * 11;
      shot.trail -= dt;
      if (shot.trail <= 0) {
        shot.trail = 0.035;
        const c = tone(shot.type);
        const bit = this.particle(shot.type === 'ember' ? GEOMETRY.shard : GEOMETRY.cube, c.light, shot.mesh.position);
        this.add(bit, { velocity: new THREE.Vector3(rand(-0.3, 0.3), shot.type === 'ember' ? 0.8 : 0, rand(-0.3, 0.3)), life: 0.3 });
      }
      if (k >= 1) {
        this.group.remove(shot.mesh);
        shot.onHit();
      }
    }
    this.shots = this.shots.filter((s) => s.time < s.ms);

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
    for (const shot of this.shots) this.group.remove(shot.mesh);
    this.items = [];
    this.shots = [];
  }
}
