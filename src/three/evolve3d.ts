import * as THREE from 'three';
import { TYPE_COLOR } from '../palette';
import { playBlip, playCry, playHeal } from '../audio/sound';
import { input } from '../input';
import { SPECIES } from '../logic/creature';
import { BattleUI } from './battleui';
import type { CreatureModel } from './creature';
import { buildCreature } from './creatures';
import { Effects } from './fx';
import type { Gfx } from './gfx';
import { animScale } from './speed';

export interface EvolveHost { finish(next: [string, object]): void }

/** After a battle in which a creature grew into its next form: it flashes white, swells, then settles into the new shape. */
export class Evolve3D {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
  private readonly fx = new Effects();
  private readonly rays = new THREE.Group();
  private ui?: BattleUI;
  private model?: CreatureModel;
  private running = false;
  private raf = 0;
  private last = 0;
  private time = 0;
  private timers: { left: number; fn: () => void }[] = [];
  private list: { from: string; into: string }[] = [];
  private next!: [string, object];
  private index = 0;

  constructor(private readonly gfx: Gfx, private readonly uiParent: HTMLElement, private readonly host: EvolveHost) {
    this.scene.background = new THREE.Color(0x141a33);
    this.scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x3a3f66, 1.6), this.fx.group, this.rays);
    const light = new THREE.DirectionalLight(0xffffff, 2.2);
    light.position.set(3, 6, 6);
    this.scene.add(light);
    gfx.onResize(() => {
      if (!gfx.width || !gfx.height) return;
      this.camera.aspect = gfx.width / gfx.height;
      this.camera.fov = this.camera.aspect < 1 ? 34 + (1 - this.camera.aspect) * 30 : 34;
      this.camera.updateProjectionMatrix();
    });
  }

  start(evolutions: { from: string; into: string }[], next: [string, object]): void {
    this.list = evolutions;
    this.next = next;
    this.index = 0;
    this.ui = new BattleUI(this.uiParent, false);
    this.running = true;
    this.last = performance.now();
    this.camera.aspect = this.gfx.width / Math.max(1, this.gfx.height);
    this.camera.updateProjectionMatrix();
    this.raf = requestAnimationFrame((t) => this.frame(t));
    this.begin();
  }

  private later(seconds: number, fn: () => void): void {
    this.timers.push({ left: seconds, fn });
  }

  private place(species: string): CreatureModel {
    if (this.model) {
      this.scene.remove(this.model.root);
      this.model.dispose();
    }
    this.model = buildCreature(species);
    this.model.root.scale.setScalar(1.3);
    this.scene.add(this.model.root);
    return this.model;
  }

  private begin(): void {
    const { from, into } = this.list[this.index];
    const accent = TYPE_COLOR[SPECIES[into].type];
    this.rays.clear();
    for (let i = 0; i < 12; i++) {
      const ray = new THREE.Mesh(
        new THREE.PlaneGeometry(0.5, 14),
        new THREE.MeshBasicMaterial({ color: accent.base, transparent: true, opacity: 0.18, side: THREE.DoubleSide }),
      );
      ray.rotation.z = (i / 12) * Math.PI * 2;
      ray.position.set(0, 1.5, -3);
      this.rays.add(ray);
    }
    this.place(from);
    this.ui!.say(`What? ${SPECIES[from].name} is evolving!`, () => {
      this.model!.play('evolve');
      const sparkle = (n: number) => {
        if (n <= 0) return;
        this.fx.sparkles(new THREE.Vector3(0, 0.2, 0), accent.light, 8, 1, 2.5);
        this.later(0.18, () => sparkle(n - 1));
      };
      sparkle(10);
      this.gfx.glow(2.2, 0.6);
      this.later(1.9, () => {
        const fresh = this.place(into);
        fresh.play('emerge');
        playCry(into);
        this.fx.sparkles(new THREE.Vector3(0, 1, 0), 0xffffff, 30, 0, 3);
        this.fx.ring(new THREE.Vector3(0, 1, 0), accent.light, 3, 1.8);
        this.gfx.glow(1.6, 0.8);
        playHeal();
        this.later(0.9, () => {
          this.ui!.say(`${SPECIES[from].name} grew into ${SPECIES[into].name}!`, () => {
            playBlip();
            if (++this.index < this.list.length) this.begin();
            else this.finish();
          });
        });
      });
    });
  }

  private finish(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.ui?.destroy();
    this.ui = undefined;
    if (this.model) {
      this.scene.remove(this.model.root);
      this.model.dispose();
      this.model = undefined;
    }
    this.rays.traverse((o) => {
      const mesh = o as THREE.Mesh;
      mesh.geometry?.dispose();
      (mesh.material as THREE.Material | undefined)?.dispose();
    });
    this.rays.clear();
    this.fx.clear();
    this.timers = [];
    this.host.finish(this.next);
  }

  private frame(now: number): void {
    if (!this.running) return;
    this.raf = requestAnimationFrame((t) => this.frame(t));
    const dt = Math.min((now - this.last) / 1000, 0.05) * animScale();
    this.last = now;
    this.time += dt;
    for (const t of this.timers) t.left -= dt;
    const due = this.timers.filter((t) => t.left <= 0);
    this.timers = this.timers.filter((t) => t.left > 0);
    due.forEach((t) => t.fn());
    this.model?.update(dt);
    this.fx.update(dt);
    this.rays.rotation.z += dt * 0.3;
    this.ui?.update(dt);
    this.camera.position.set(Math.sin(this.time * 0.4) * 0.6, 2.0, 7.4);
    this.camera.lookAt(0, 0.9, 0);
    this.gfx.render(this.scene, this.camera);
    input.endFrame();
  }
}
