import * as THREE from 'three';
import type { TypeId } from '../logic/creature';
import { shade, TYPE_COLOR } from '../palette';
import { buildArena, gradient, platform, type Arena } from './arena';
import type { CreatureModel } from './creature';
import { buildCreature } from './creatures';
import { Effects } from './fx';
import type { Gfx } from './gfx';
import { Person } from './people';

export interface Slot { species: string; silhouette?: boolean }

export interface ShowOptions {
  /** `garden` is the meadow (title, starters, ending); `studio` is a plain coloured stage (team, guide, storage). */
  backdrop: 'garden' | 'studio';
  /** `row` stands the slots side by side; `single` shows one big; `ending` is the party around the hero. */
  layout: 'row' | 'single' | 'ending';
  slots: Slot[];
  selected?: number;
  /** Studio colour. */
  tint?: TypeId | null;
  /** Fractions of the screen to move the subject left and up, to leave room for an HTML panel. */
  shift?: { x: number; y: number };
}

const GAP = 3.4;
const SPIN_BACK = 0.8;

/**
 * A small 3D stage behind the HTML screens: creatures on pedestals in front of a meadow or a coloured backdrop, with a
 * camera that drifts slowly. It owns the canvas while one of those screens is up and never reads the keyboard.
 */
export class Showcase {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(36, 1, 0.1, 150);
  private readonly sun = new THREE.DirectionalLight(0xffffff, 2.6);
  private readonly hemi = new THREE.HemisphereLight(0xbfe4ff, 0x5a7a4a, 1.5);
  private readonly fx = new Effects();
  private readonly content = new THREE.Group();
  private garden?: Arena;
  private background?: THREE.Texture;
  private models: CreatureModel[] = [];
  private scales: number[] = [];
  private hops: number[] = [];
  private hero?: Person;
  private options: ShowOptions = { backdrop: 'garden', layout: 'row', slots: [] };
  private selected = 0;
  private time = 0;
  private sparkTimer = 0;
  private running = false;
  private raf = 0;
  private last = 0;

  constructor(private readonly gfx: Gfx) {
    this.sun.position.set(6, 12, 8);
    this.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(this.sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
    this.sun.shadow.bias = -0.0006;
    this.scene.add(this.hemi, this.sun, this.content, this.fx.group);
    gfx.onResize(() => this.resize());
    window.addEventListener('quality', () => (this.sun.castShadow = this.gfx.high));
    this.sun.castShadow = gfx.high;
    this.resize();
  }

  // ---------- start and stop ----------

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.resize();
    this.raf = requestAnimationFrame((t) => this.frame(t));
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  private resize(): void {
    if (!this.gfx.width || !this.gfx.height) return;
    const aspect = this.gfx.width / this.gfx.height;
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 1 ? 36 + (1 - aspect) * 40 : 36;
    this.applyShift();
  }

  /** Slides the picture so the subject sits in the part of the screen that the HTML panel leaves free. */
  private applyShift(): void {
    const { width: w, height: h } = this.gfx;
    const shift = this.options.shift;
    if (shift && (shift.x || shift.y)) this.camera.setViewOffset(w, h, w * shift.x, h * shift.y, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  // ---------- what is on stage ----------

  show(options: ShowOptions): void {
    this.options = options;
    this.selected = options.selected ?? 0;
    this.clear();

    const garden = options.backdrop === 'garden';
    if (garden && !this.garden) {
      this.garden = buildArena('meadow', false);
      this.scene.add(this.garden.group);
    }
    if (this.garden) this.garden.group.visible = garden;
    this.hemi.color.set(garden ? 0xbfe4ff : 0xf0f4ff);
    this.hemi.groundColor.set(garden ? 0x5a7a4a : 0x6a7088);
    this.scene.fog = garden ? this.garden!.fog : null;
    if (garden) this.scene.background = this.garden!.background;
    else {
      const t = options.tint ? TYPE_COLOR[options.tint].base : 0x4c6a8a;
      this.background = gradient(shade(t, -0.35), shade(t, 0.5));
      this.scene.background = this.background;
    }

    const n = options.slots.length;
    const ending = options.layout === 'ending';
    options.slots.forEach((slot, i) => {
      const model = buildCreature(slot.species);
      if (slot.silhouette) model.setSilhouette(true);
      // The ending stands the party in a gentle curve on the grass, with no pedestals.
      const x = ending ? (i - (n - 1) / 2) * 2.5 : options.layout === 'single' ? 0 : (i - (n - 1) / 2) * GAP;
      const z = ending ? 0.6 - Math.abs(x) * 0.16 : 0;
      model.root.position.set(x, ending ? 0 : 0.3, z);
      model.root.rotation.y = ending ? -x * 0.06 : 0;
      if (!ending) this.content.add(platform(new THREE.Vector3(x, 0.3, z), garden ? 0x8cd36f : 0xe9ecf6, garden ? 0xb08a5a : 0x8d97b8, garden ? undefined : 0xf2c740));
      this.content.add(model.root);
      this.models.push(model);
      this.scales.push(1);
      this.hops.push(0);
      model.play('sendout');
    });

    if (options.layout === 'ending') {
      this.hero = new Person('hero');
      this.hero.root.scale.setScalar(1.5);
      this.hero.root.position.set(0, 0, 3.4);
      this.hero.raiseArm(1);
      this.content.add(this.hero.root);
    }
    this.sun.castShadow = this.gfx.high;
    this.applyShift();
  }

  /** Moves the highlight in a row and makes the new one hop. */
  select(index: number): void {
    if (index === this.selected || !this.models[index]) return;
    this.selected = index;
    this.hops[index] = 0.0001;
  }

  /** A few sparkles over a slot, for a bit of life on the starter screen. */
  cheer(index: number, color = 0xffe27a): void {
    const model = this.models[index];
    if (model) this.fx.sparkles(model.root.position.clone().setY(1.2), color, 18, 1);
  }

  private clear(): void {
    for (const model of this.models) {
      this.content.remove(model.root);
      model.dispose();
    }
    this.models = [];
    this.scales = [];
    this.hops = [];
    for (const child of [...this.content.children]) {
      this.content.remove(child);
      child.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose();
        for (const m of Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : []) m.dispose();
      });
    }
    this.hero = undefined;
    this.background?.dispose();
    this.background = undefined;
    this.fx.clear();
  }

  // ---------- per frame ----------

  private frame(now: number): void {
    if (!this.running) return;
    this.raf = requestAnimationFrame((t) => this.frame(t));
    const dt = Math.min((now - this.last) / 1000, 0.05);
    this.last = now;
    this.update(dt);
    this.gfx.render(this.scene, this.camera);
  }

  private update(dt: number): void {
    this.time += dt;
    const { layout } = this.options;
    this.models.forEach((model, i) => {
      model.update(dt);
      const chosen = layout === 'row' ? i === this.selected : true;
      const target = layout === 'single' ? 1.4 : layout === 'ending' ? 1.3 : chosen ? 1.55 : 1.2;
      this.scales[i] += (target - this.scales[i]) * (1 - Math.exp(-dt * 8));
      if (!model.busy) model.root.scale.setScalar(this.scales[i]);
      if (layout === 'single') model.root.rotation.y = Math.sin(this.time * 0.6) * SPIN_BACK;
      else if (layout === 'row') model.root.rotation.y = chosen ? Math.sin(this.time * 1.1) * 0.5 : (i - this.selected) * -0.12;
      const hop = this.hops[i];
      if (hop > 0) {
        this.hops[i] = hop + dt > 0.5 ? 0 : hop + dt;
        model.root.position.y = 0.3 + Math.sin((this.hops[i] / 0.5) * Math.PI) * 0.55;
      }
    });
    if (this.hero) {
      this.hero.animate(dt, 0);
      this.hero.root.position.y = Math.abs(Math.sin(this.time * 3)) * 0.12;
    }
    if (layout === 'ending') {
      this.sparkTimer -= dt;
      if (this.sparkTimer <= 0) {
        this.sparkTimer = 0.18;
        const colors = [0xffe27a, 0xf4a0c0, 0x9fc8f8, 0x8cf0a0];
        const at = new THREE.Vector3((Math.random() - 0.5) * 12, 2 + Math.random() * 2.5, (Math.random() - 0.5) * 4);
        this.fx.sparkles(at, colors[Math.floor(Math.random() * colors.length)], 6, 0.4);
      }
    }
    this.fx.update(dt);
    this.garden?.update(this.time);
    this.moveCamera();
  }

  private moveCamera(): void {
    const { layout, slots } = this.options;
    const n = Math.max(1, slots.length);
    const vTan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const fitWidth = (half: number) => half / (vTan * this.camera.aspect);
    let distance: number;
    let height: number;
    let look: number;
    let sway: number;
    if (layout === 'single') {
      // Room above for the tallest creatures, which stand about 3 units high on the pedestal.
      distance = Math.max(fitWidth(2.1), 1.95 / vTan + 1);
      height = 2.0;
      look = 1.3;
      sway = 0.25;
    } else if (layout === 'ending') {
      distance = Math.max(fitWidth(7.5), 2.9 / vTan + 6);
      height = 4.6;
      look = 1.1;
      sway = 0.5;
    } else {
      distance = Math.max(fitWidth(((n - 1) * GAP) / 2 + 2.2), 1.8 / vTan + 3);
      height = 2.7;
      look = 1.0;
      sway = 0.3;
    }
    const angle = Math.sin(this.time * 0.25) * sway;
    this.camera.position.set(Math.sin(angle) * distance, height, Math.cos(angle) * distance);
    this.camera.lookAt(0, look, 0);
  }
}
