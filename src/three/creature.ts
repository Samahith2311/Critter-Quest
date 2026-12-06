import * as THREE from 'three';

/** One-shot animations. `idle` is always running underneath. */
export type CreatureAnim = 'attack' | 'hit' | 'faint' | 'evolve' | 'emerge' | 'sendout';

const DURATION: Record<CreatureAnim, number> = { attack: 0.5, hit: 0.55, faint: 1.0, evolve: 1.8, emerge: 0.9, sendout: 0.7 };
const SILHOUETTE = new THREE.Color(0x1c2240);
const SILHOUETTE_GLOW = new THREE.Color(0x0a0e22);
const ease = (t: number) => 1 - (1 - t) ** 3;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

interface Wobble { object: THREE.Object3D; kind: string; phase: number; base: THREE.Euler }

/**
 * Wraps a built creature model (feet at y = 0, facing +z) and gives it the animations the battle and the gallery use.
 *
 * Idle motion follows part names, so a builder only has to name things: parts called tail*, wing*, ear*, flame*,
 * sprout*, leaf*, crest*, fin*, antler*, tendril* and head sway or flap on their own. Set `userData.float` on the model
 * to a height in units to make it hover.
 */
export class CreatureModel {
  /** Place and turn this one in the scene. */
  readonly root = new THREE.Group();
  /** The animated wrapper: lunges and tilts move this, never `root`. */
  private readonly body = new THREE.Group();
  private readonly wobbles: Wobble[] = [];
  private readonly materials: { material: THREE.Material; emissive?: THREE.Color; color?: THREE.Color; opacity: number; transparent: boolean }[] = [];
  private time = Math.random() * 10;
  private effect?: { name: CreatureAnim; time: number; direction: number; onDone?: () => void };

  constructor(readonly id: string, readonly model: THREE.Object3D, private readonly ownsGeometry = true) {
    this.body.add(model);
    this.root.add(this.body);
    const seen = new Set<THREE.Material>();
    model.traverse((object) => {
      object.castShadow = true;
      const kind = /^(tail|wing|ear|flame|sprout|leaf|crest|fin|antler|tendril|head)/.exec(object.name)?.[1];
      if (kind) this.wobbles.push({ object, kind, phase: Math.random() * 6, base: object.rotation.clone() });
      const mesh = object as THREE.Mesh;
      for (const material of Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : []) {
        if (seen.has(material)) continue;
        seen.add(material);
        const emissive = (material as THREE.MeshLambertMaterial).emissive?.clone();
        const color = (material as THREE.MeshLambertMaterial).color?.clone();
        this.materials.push({ material, emissive, color, opacity: material.opacity, transparent: material.transparent });
      }
    });
  }

  get busy(): boolean {
    return this.effect !== undefined;
  }

  /** Starts a one-shot animation. `direction` is +1 or -1 along z: which way an attack lunges. */
  play(name: CreatureAnim, options: { direction?: number; onDone?: () => void } = {}): void {
    this.finish(false);
    if (name === 'sendout' || name === 'emerge') this.root.visible = true;
    this.effect = { name, time: 0, direction: options.direction ?? 1, onDone: options.onDone };
  }

  /** Back to the plain idle pose, fully visible. */
  reset(): void {
    this.effect = undefined;
    this.root.visible = true;
    this.body.position.set(0, 0, 0);
    this.body.rotation.set(0, 0, 0);
    this.body.scale.set(1, 1, 1);
    this.setFlash(0);
    this.setOpacity(1);
  }

  /** White flash, 0 (none) to 1 (solid white). */
  setFlash(level: number): void {
    for (const { material, emissive } of this.materials) {
      if (emissive) (material as THREE.MeshLambertMaterial).emissive.setRGB(emissive.r + level, emissive.g + level, emissive.b + level);
    }
  }

  /** A flat dark shape, for creatures the player has not caught yet (the Field Guide). */
  setSilhouette(on: boolean): void {
    for (const { material, color, emissive } of this.materials) {
      const m = material as THREE.MeshLambertMaterial;
      if (!color || !m.color) continue;
      m.color.copy(on ? SILHOUETTE : color);
      m.emissive?.copy(on ? SILHOUETTE_GLOW : (emissive ?? m.emissive));
    }
  }

  private setOpacity(opacity: number): void {
    for (const entry of this.materials) {
      entry.material.transparent = opacity < 1 || entry.transparent;
      entry.material.opacity = entry.opacity * opacity;
      entry.material.needsUpdate = true;
    }
  }

  private finish(callDone: boolean): void {
    const effect = this.effect;
    this.effect = undefined;
    if (effect && callDone) effect.onDone?.();
  }

  update(dt: number): void {
    this.time += dt;
    const t = this.time;

    // Idle: breathing, hovering, and the parts that sway on their own.
    const float = (this.model.userData.float as number | undefined) ?? 0;
    const e = this.effect;
    const idleY = float ? Math.sin(t * 1.9) * float : 0;
    const breathe = 1 + Math.sin(t * 2.4) * 0.018;
    if (!e) {
      this.body.position.set(0, idleY, 0);
      this.body.rotation.set(0, 0, 0);
      this.body.scale.set(1, breathe, 1);
    }
    for (const { object, kind, phase, base } of this.wobbles) {
      const s = Math.sin(t * (kind === 'wing' ? 6 : kind === 'tail' ? 3 : 2.2) + phase);
      object.rotation.copy(base);
      if (kind === 'tail') object.rotation.y += s * 0.35;
      else if (kind === 'wing') object.rotation.z += s * (object.position.x < 0 ? -0.3 : 0.3);
      else if (kind === 'ear') object.rotation.z += s * 0.06 * (object.position.x < 0 ? -1 : 1);
      else if (kind === 'head') object.rotation.x += s * 0.03;
      else object.rotation.z += s * 0.1;
    }

    if (!e) return;
    e.time += dt;
    const duration = DURATION[e.name];
    const p = clamp01(e.time / duration);
    const { body } = this;
    switch (e.name) {
      case 'attack': {
        const out = Math.sin(Math.min(1, p / 0.7) * Math.PI) ** 0.8;
        body.position.set(0, idleY + out * 0.12, e.direction * out * 1.0);
        body.rotation.x = e.direction * out * 0.25;
        body.scale.set(1 + out * 0.06, 1 - out * 0.1, 1 + out * 0.06);
        break;
      }
      case 'hit': {
        body.position.set(Math.sin(p * 46) * 0.1 * (1 - p), idleY, 0);
        this.setFlash(Math.floor(p * 7) % 2 === 0 && p < 0.9 ? 0.85 : 0);
        break;
      }
      case 'faint': {
        const k = ease(p);
        body.rotation.z = k * 1.45;
        body.position.set(0, -0.3 * k + idleY * (1 - k), 0);
        body.scale.setScalar(1 - 0.25 * k);
        this.setOpacity(p < 0.45 ? 1 : 1 - (p - 0.45) / 0.55);
        break;
      }
      case 'evolve': {
        // Flashes faster and whiter, swelling, until it is solid white.
        const flicker = 0.5 + 0.5 * Math.sin(p * p * 60);
        this.setFlash(clamp01(p * 1.2 * (0.35 + 0.65 * flicker) + p ** 3 * 0.6));
        body.scale.setScalar(1 + 0.22 * ease(p) + Math.sin(p * 30) * 0.02);
        break;
      }
      case 'emerge': {
        // From a white, swollen shape settling into the new form.
        const k = 1 - ease(p);
        this.setFlash(k);
        body.scale.setScalar(1 + 0.3 * k * k + Math.sin(p * Math.PI * 3) * 0.04 * (1 - p));
        break;
      }
      case 'sendout': {
        // Pops in from a small white shape, with a little bounce.
        const k = ease(p);
        this.setFlash(1 - k);
        body.position.set(0, idleY + Math.sin(p * Math.PI) * 0.5, 0);
        body.scale.setScalar(Math.max(0.01, k * (1 + Math.sin(p * Math.PI * 2) * 0.08)));
        break;
      }
    }
    if (p >= 1) {
      const name = e.name;
      if (name === 'faint') this.root.visible = false;
      else if (name !== 'evolve') {
        this.setFlash(0);
        if (name !== 'emerge') this.setOpacity(1);
      }
      if (name === 'attack' || name === 'hit' || name === 'sendout' || name === 'emerge') {
        body.position.set(0, idleY, 0);
        body.rotation.set(0, 0, 0);
        body.scale.set(1, 1, 1);
      }
      this.finish(true);
    }
  }

  dispose(): void {
    this.model.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (this.ownsGeometry) mesh.geometry?.dispose();
    });
    for (const { material } of this.materials) material.dispose();
  }
}
