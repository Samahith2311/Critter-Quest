import * as THREE from 'three';
import { input } from '../input';
import { playBlip, playBump, playCry, playFaint, playHeal, playHit, playMusic } from '../audio/sound';
import {
  afterBattle, canSwitch, nameOf, snapshot, startBattle, takeTurn, type Action, type Battle, type BattleEvent, type Fx,
  type KeeperSide,
} from '../logic/battle';
import { resolveLearning } from '../logic/collection';
import { FALLBACK_MOVE, ITEMS, MOVES, player, SPECIES, usableMoves, xpAt, type Creature } from '../logic/creature';
import { itemUse } from '../logic/shop';
import { MAPS, type Location } from '../logic/world';
import { arenaFor, buildArena, FOE_SPOT, MINE_SPOT, type Arena, type ArenaKind } from './arena';
import { BattleUI, type MenuItem, type Side } from './battleui';
import type { CreatureModel } from './creature';
import { buildCreature } from './creatures';
import { Effects } from './fx';
import type { Gfx } from './gfx';
import { Person } from './people';
import { animScale } from './speed';

export interface BattleData { foe: Creature; from: Location; keeper?: KeeperSide }

/** What the battle asks of the rest of the game when it ends. */
export interface BattleHost {
  finish(next: [string, object], evolutions: { from: string; into: string }[]): void;
}

const SOUNDS = { hit: playHit, faint: playFaint, heal: playHeal };
const WIDE = { pos: new THREE.Vector3(0.5, 6.1, 9.8), look: new THREE.Vector3(0.1, -0.2, 0.5) };
const SWEEP_START = { pos: new THREE.Vector3(-11, 7, -9), look: new THREE.Vector3(2.8, 1.2, -2.5) };
/** Soft light in each arena: from above, bounced off the ground, and how strong. */
const LIGHT: Record<ArenaKind, [number, number, number]> = {
  meadow: [0xbfe4ff, 0x5a7a4a, 1.5], coast: [0xbfe4ff, 0x9a8a66, 1.5], moor: [0xcfdcf6, 0x776a66, 1.5],
  hall: [0xdfe6ff, 0x4a4f6a, 1.3], foundry: [0xffe2cc, 0x9a5230, 1.3],
};
const INTRO_SECONDS = 2.6;
const spot = (side: Side) => (side === 'mine' ? MINE_SPOT : FOE_SPOT);
const lift = (v: THREE.Vector3, y = 0.9) => v.clone().setY(v.y + y);
const ease = (t: number) => 1 - (1 - t) ** 3;

interface Tween { time: number; seconds: number; update(k: number): void; done?(): void }

/**
 * The 3D battle: two platforms in an arena that matches the area, the two creatures (and the Keeper), camera shots,
 * type-coloured effects and the HTML menus. The rules all come from src/logic/battle.ts, as in the 2D battle;
 * this class only shows what the battle messages and their `fx` hints describe.
 */
export class Battle3D {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(36, 1, 0.1, 150);
  private readonly sun = new THREE.DirectionalLight(0xffffff, 2.6);
  private readonly hemi = new THREE.HemisphereLight(0xbfe4ff, 0x5a7a4a, 1.5);
  private readonly fx = new Effects();
  private readonly camPos = WIDE.pos.clone();
  private readonly camLook = WIDE.look.clone();
  private shot: 'wide' | 'mine' | 'foe' = 'wide';
  private shake = 0;
  private time = 0;
  private intro = 0;
  private tweens: Tween[] = [];
  private timers: { left: number; fn: () => void }[] = [];
  private running = false;
  private raf = 0;
  private last = 0;

  private data!: BattleData;
  private battle!: Battle;
  private ui?: BattleUI;
  private arena?: Arena;
  private arenaKind?: ArenaKind;
  private painted = false; // the HTML panels have been painted once, ahead of the first battle
  private orb?: THREE.Mesh<THREE.BufferGeometry, THREE.Material>; // the Keeper's throw, while it is in the air
  private models: Record<Side, CreatureModel | undefined> = { mine: undefined, foe: undefined };
  private keeperPerson?: Person;
  private ball?: THREE.Group;
  private startSpecies = new Map<Creature, string>();
  private events: BattleEvent[] = [];
  private lastHp = { mine: 0, foe: 0 };
  private pending?: { side: Side; amount: number; crit: boolean };
  private item = '';

  constructor(private readonly gfx: Gfx, private readonly uiParent: HTMLElement, private readonly host: BattleHost) {
    this.sun.castShadow = gfx.high; // shaders differ with and without shadows, so `prepare` needs this right
    this.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(this.sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
    this.sun.shadow.bias = -0.0006;
    this.sun.position.set(6, 12, 8);
    this.scene.add(this.hemi, this.sun, this.fx.group);
    gfx.onResize(() => this.resize());
    window.addEventListener('quality', () => {
      this.sun.castShadow = this.gfx.high;
      if (this.arena && !this.running) this.warm(); // the change can mean a new renderer, which has compiled nothing
    });
    this.resize();
  }

  private resize(): void {
    if (!this.gfx.width || !this.gfx.height) return;
    this.camera.aspect = this.gfx.width / this.gfx.height;
    this.camera.fov = this.camera.aspect < 1 ? 36 + (1 - this.camera.aspect) * 34 : 36;
    this.camera.updateProjectionMatrix();
  }

  // ---------- the arena ----------

  /** Called as a map loads: gets its arena ready behind the scenes, so the first fight there does not stall. */
  prepare(map: string): void {
    const { wild, npcs } = MAPS[map];
    if (!wild && !npcs.some((npc) => npc.keeper)) return; // nobody fights here: keep the arena for the way back
    if (this.setArena(arenaFor(map))) this.warm();
    if (!this.painted) BattleUI.prepaint(this.uiParent);
    this.painted = true;
  }

  /** Puts up this arena, unless it is the one already standing. It stays up between fights. True when it is new. */
  private setArena(kind: ArenaKind): boolean {
    if (kind === this.arenaKind) return false;
    if (this.arena) {
      this.scene.remove(this.arena.group);
      this.arena.dispose();
    }
    this.arenaKind = kind;
    this.arena = buildArena(kind);
    this.scene.add(this.arena.group);
    this.scene.background = this.arena.background;
    this.scene.fog = this.arena.fog;
    const [above, below, intensity] = LIGHT[kind];
    this.hemi.color.set(above);
    this.hemi.groundColor.set(below);
    this.hemi.intensity = intensity;
    return true;
  }

  private warm(): void {
    this.camera.position.copy(WIDE.pos);
    this.camera.lookAt(WIDE.look);
    void this.gfx.warm(this.scene, this.camera);
  }

  // ---------- start and stop ----------

  start(data: BattleData): void {
    this.data = data;
    this.battle = startBattle(player, data.foe, data.keeper);
    this.startSpecies = new Map(player.party.map((c) => [c, c.species]));
    this.models = { mine: undefined, foe: undefined };

    this.setArena(arenaFor(data.from.map));

    if (data.keeper) {
      this.keeperPerson = new Person(data.keeper.leader ? 'leader' : 'keeper');
      this.keeperPerson.root.position.set(FOE_SPOT.x + 3.0, 0, FOE_SPOT.z + 1.8);
      this.keeperPerson.root.rotation.y = Math.atan2(MINE_SPOT.x - FOE_SPOT.x, MINE_SPOT.z - FOE_SPOT.z);
      this.keeperPerson.root.scale.setScalar(1.6);
      this.scene.add(this.keeperPerson.root);
    }

    this.ui = new BattleUI(this.uiParent);
    const view = snapshot(this.battle);
    const mine = player.party[view.active];
    this.ui.setSide('foe', SPECIES[view.foeSpecies].name, view.foeLevel, view.foeHp, view.foeMaxHp, true);
    this.ui.setSide('mine', SPECIES[view.species].name, view.level, view.hp, view.maxHp, true);
    this.ui.setXp(this.xpRatio(mine), true);
    this.lastHp = { mine: view.hp, foe: view.foeHp };
    this.ui.setCinematic(true);

    this.events = [
      { ...view, text: data.keeper ? `${data.keeper.name} wants a battle!` : `A wild ${nameOf(data.foe)} leaps out!` },
      ...(data.keeper ? [{ ...view, text: `${data.keeper.name} sends out ${nameOf(data.foe)}!` }] : []),
      { ...view, text: `${nameOf(mine)} steps up!` },
    ];
    this.intro = 0;
    this.shot = 'wide';
    playMusic('battle');
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame((t) => this.frame(t));
  }

  /** Frees everything this battle made. The arena stays up for the next one. */
  private dispose(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.ui?.destroy();
    this.ui = undefined;
    for (const side of ['mine', 'foe'] as Side[]) this.removeModel(side);
    if (this.keeperPerson) {
      this.scene.remove(this.keeperPerson.root);
      this.keeperPerson.root.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      this.keeperPerson = undefined;
    }
    if (this.ball) {
      this.scene.remove(this.ball);
      this.ball = undefined;
    }
    this.dropOrb();
    this.fx.clear();
    this.tweens = [];
    this.timers = [];
  }

  // ---------- loop ----------

  private frame(now: number): void {
    if (!this.running) return;
    this.raf = requestAnimationFrame((t) => this.frame(t));
    const dt = Math.min((now - this.last) / 1000, 0.05) * animScale();
    this.last = now;
    this.update(dt);
    this.gfx.render(this.scene, this.camera);
    input.endFrame(); // presses count for one frame, as in the world
  }

  private update(dt: number): void {
    this.time += dt;
    for (const timer of this.timers) timer.left -= dt;
    const due = this.timers.filter((t) => t.left <= 0);
    this.timers = this.timers.filter((t) => t.left > 0);
    due.forEach((t) => t.fn());
    for (const tween of this.tweens) {
      tween.time += dt;
      tween.update(Math.min(1, tween.time / tween.seconds));
    }
    const finished = this.tweens.filter((t) => t.time >= t.seconds);
    this.tweens = this.tweens.filter((t) => t.time < t.seconds);
    finished.forEach((t) => t.done?.());

    for (const side of ['mine', 'foe'] as Side[]) this.models[side]?.update(dt);
    this.keeperPerson?.animate(dt, 0);
    this.fx.update(dt);
    this.arena?.update(this.time);
    this.ui?.update(dt);
    this.moveCamera(dt);
    if (this.intro < INTRO_SECONDS && this.intro + dt >= INTRO_SECONDS) this.endIntro();
    this.intro += dt;
  }

  private endIntro(): void {
    this.ui?.setCinematic(false);
    this.nextEvent();
  }

  private moveCamera(dt: number): void {
    let pos = WIDE.pos;
    let look = WIDE.look;
    if (this.shot === 'mine') {
      pos = MINE_SPOT.clone().add(new THREE.Vector3(-2.2, 2.9, 5.6));
      look = lift(FOE_SPOT, 0.8);
    } else if (this.shot === 'foe') {
      pos = FOE_SPOT.clone().add(new THREE.Vector3(3.4, 3.4, -6.2));
      look = lift(MINE_SPOT, 0.7);
    }
    if (this.intro < INTRO_SECONDS) {
      // The opening sweep: down from a high corner into the wide shot.
      const k = ease(this.intro / INTRO_SECONDS);
      this.camPos.lerpVectors(SWEEP_START.pos, WIDE.pos, k);
      this.camLook.lerpVectors(SWEEP_START.look, WIDE.look, k);
    } else {
      const f = 1 - Math.exp(-dt * 4.2);
      this.camPos.lerp(pos, f);
      this.camLook.lerp(look, f);
    }
    this.shake = Math.max(0, this.shake - dt);
    const s = this.shake > 0 ? this.shake * 0.5 : 0;
    this.camera.position.set(this.camPos.x + (Math.random() - 0.5) * s, this.camPos.y + (Math.random() - 0.5) * s, this.camPos.z);
    this.camera.lookAt(this.camLook);
  }

  private later(seconds: number, fn: () => void): void {
    this.timers.push({ left: seconds, fn });
  }

  private tween(seconds: number, update: (k: number) => void, done?: () => void): void {
    this.tweens.push({ time: 0, seconds, update, done });
  }

  /** Where a world point is on the screen, in pixels, for floating numbers. */
  private screen(point: THREE.Vector3): { x: number; y: number } {
    const p = point.clone().project(this.camera);
    return { x: (p.x * 0.5 + 0.5) * this.gfx.width, y: (-p.y * 0.5 + 0.5) * this.gfx.height };
  }

  // ---------- models ----------

  private removeModel(side: Side): void {
    const model = this.models[side];
    if (!model) return;
    this.scene.remove(model.root);
    model.dispose();
    this.models[side] = undefined;
  }

  private setModel(side: Side, species: string): CreatureModel {
    this.removeModel(side);
    const model = buildCreature(species);
    const here = spot(side);
    const other = spot(side === 'mine' ? 'foe' : 'mine');
    model.root.position.copy(here);
    model.root.rotation.y = Math.atan2(other.x - here.x, other.z - here.z);
    model.root.visible = false;
    model.root.scale.setScalar(side === 'foe' ? 1.15 : 1.25);
    this.scene.add(model.root);
    this.models[side] = model;
    return model;
  }

  // ---------- messages ----------

  private nextEvent(): void {
    const event = this.events[0];
    if (!event) return this.afterEvents();
    this.begin(event);
    this.ui!.say(event.text, () => {
      this.events.shift();
      this.nextEvent();
    });
  }

  private show(events: BattleEvent[]): void {
    this.events = events;
    this.nextEvent();
  }

  private begin(event: BattleEvent): void {
    const ui = this.ui!;
    const { fx } = event;

    // Numbers: how much HP each side lost or got, shown when the effect lands.
    this.pending = undefined;
    const lostFoe = this.lastHp.foe - event.foeHp;
    const lostMine = this.lastHp.mine - event.hp;
    if (lostFoe > 0) this.pending = { side: 'foe', amount: lostFoe, crit: fx?.kind === 'attack' && fx.crit };
    else if (lostMine > 0) this.pending = { side: 'mine', amount: lostMine, crit: fx?.kind === 'attack' && fx.crit };
    this.lastHp = { mine: event.hp, foe: event.foeHp };

    ui.setSide('foe', SPECIES[event.foeSpecies].name, event.foeLevel, event.foeHp, event.foeMaxHp, false);
    ui.setSide('mine', SPECIES[event.species].name, event.level, event.hp, event.maxHp, false);
    if (event.sound) SOUNDS[event.sound]();
    this.messageFx(event);
    this.shot = fx?.kind === 'attack' ? (fx.byFoe ? 'foe' : 'mine') : 'wide';
    if (fx) this.playFx(fx);
  }

  /** Effects that come from what the message says. */
  private messageFx(event: BattleEvent): void {
    const { text } = event;
    const ui = this.ui!;
    if (/leaps out!$|sends out /.test(text)) {
      const foe = this.setModel('foe', event.foeSpecies);
      const appear = () => {
        foe.play('sendout');
        playCry(event.foeSpecies);
        this.fx.sparkles(lift(FOE_SPOT, 0.4), 0xffffff, 14, 0);
        this.fx.ring(lift(FOE_SPOT, 0.35), 0xffffff, 1.6);
      };
      ui.setSide('foe', SPECIES[event.foeSpecies].name, event.foeLevel, event.foeHp, event.foeMaxHp, true);
      this.lastHp.foe = event.foeHp;
      if (this.keeperPerson && /sends out/.test(text)) this.keeperThrow(appear);
      else appear();
    } else if (/ steps up!$/.test(text)) {
      const mine = this.setModel('mine', event.species);
      mine.play('sendout');
      playCry(event.species);
      this.fx.sparkles(lift(MINE_SPOT, 0.4), 0xffffff, 14, 0);
      this.fx.ring(lift(MINE_SPOT, 0.35), 0xffffff, 1.6);
      ui.setSide('mine', SPECIES[event.species].name, event.level, event.hp, event.maxHp, true);
      ui.setXp(this.xpRatio(player.party[event.active]), true);
      this.lastHp.mine = event.hp;
    } else if (/grew to level/.test(text)) {
      ui.banner(`Level ${event.level}!`);
      ui.setXp(0, true);
      this.fx.sparkles(lift(MINE_SPOT, 0.5), 0xffe27a, 22, 1, 3);
      this.fx.ring(lift(MINE_SPOT, 0.3), 0xffe27a, 2.2, 3);
      this.gfx.glow(1.4, 1.1);
    } else if (/gains \d+ XP/.test(text)) {
      const mine = player.party[event.active];
      ui.setXp(mine.level > event.level ? 1 : this.xpRatio(mine));
    } else if (/breaks free/.test(text)) {
      this.releaseBall();
    } else if (/^You win the battle!|is caught!$/.test(text)) {
      playMusic('victory');
    } else if (/whole team is knocked out/.test(text)) {
      playMusic(null);
    }
  }

  private xpRatio(creature: Creature): number {
    const base = xpAt(creature.level);
    return (creature.xp - base) / (xpAt(creature.level + 1) - base);
  }

  // ---------- effects ----------

  private playFx(fx: Fx): void {
    switch (fx.kind) {
      case 'attack':
        return this.attack(fx);
      case 'faint': {
        const side: Side = fx.byFoe ? 'foe' : 'mine';
        this.models[side]?.play('faint');
        this.fx.sparkles(lift(spot(side), 0.6), 0xcfd6e6, 10, -1);
        return;
      }
      case 'heal':
        this.fx.sparkles(lift(MINE_SPOT, 0.3), 0x7af08e, 18, 1);
        this.fx.ring(lift(MINE_SPOT, 0.2), 0x7af08e, 1.8);
        if (this.pending === undefined) {
          this.later(0.3, () => this.number('mine', '+HP', 'heal'));
        }
        return;
      case 'snare':
        return this.throwBall();
      case 'caught':
        if (this.ball) {
          this.fx.sparkles(this.ball.position.clone().setY(0.9), 0xf2c740, 26, 0, 3);
          this.fx.ring(this.ball.position.clone().setY(0.6), 0xffe27a, 1.6, 3);
        }
        this.gfx.glow(1.8, 1.4);
        return;
    }
  }

  private number(side: Side, text: string, kind: 'damage' | 'heal' | 'crit' | 'info'): void {
    const at = this.screen(lift(spot(side), 1.5));
    this.ui?.float(text, at.x, at.y, kind);
  }

  private attack(fx: Extract<Fx, { kind: 'attack' }>): void {
    const attacker: Side = fx.byFoe ? 'foe' : 'mine';
    const target: Side = fx.byFoe ? 'mine' : 'foe';
    const a = this.models[attacker];
    const t = this.models[target];
    if (!a || !t) return;
    a.play('attack', { direction: 1 });
    const power = 1 + (fx.crit ? 0.7 : 0) + (fx.effect > 1 ? 0.4 : 0) - (fx.effect < 1 ? 0.3 : 0);
    const pending = this.pending;
    // Effects land on the side of the target that faces the attacker, not inside its body.
    const face = lift(spot(target), 0.9).lerp(lift(spot(attacker), 0.9), 0.13);
    this.later(0.17, () => {
      this.fx.shoot(fx.move, fx.type, lift(spot(attacker)), face, () => {
        if (fx.miss) {
          const home = t.root.position.clone();
          this.tween(0.35, (k) => (t.root.position.x = home.x + Math.sin(k * Math.PI) * 0.9 * (target === 'foe' ? 1 : -1)), () => t.root.position.copy(home));
          this.number(target, 'Miss', 'info');
          return;
        }
        this.fx.impact(fx.move, fx.type, face, power);
        t.play('hit');
        if (fx.crit) this.shake = 0.35;
        else this.shake = Math.max(this.shake, 0.12);
        if (pending) this.number(pending.side, `-${pending.amount}`, pending.crit ? 'crit' : 'damage');
      });
    });
  }

  /** The Keeper winds up and lobs an orb onto the platform; the creature pops out where it lands. */
  private keeperThrow(then: () => void): void {
    const keeper = this.keeperPerson!;
    this.tween(0.32, (k) => keeper.raiseArm(ease(k)), () => {
      const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), new THREE.MeshLambertMaterial({ color: 0xd8473c, emissive: 0x401010 }));
      const from = keeper.root.position.clone().add(new THREE.Vector3(-0.3, 2.3, 0));
      const to = lift(FOE_SPOT, 0.3);
      this.orb = orb; // `dispose` frees it if the battle ends mid-throw
      this.scene.add(orb);
      this.tween(0.3, (k) => keeper.raiseArm(1 - k));
      this.tween(0.45, (k) => {
        orb.position.lerpVectors(from, to, k);
        orb.position.y += Math.sin(k * Math.PI) * 1.3;
        orb.rotation.x += 0.3;
      }, () => {
        this.dropOrb();
        then();
      });
    });
  }

  private dropOrb(): void {
    if (!this.orb) return;
    this.scene.remove(this.orb);
    this.orb.geometry.dispose();
    this.orb.material.dispose();
    this.orb = undefined;
  }

  /** The Snare flies to the foe, shrinks it into the ball, and the ball wobbles on the ground. */
  private throwBall(): void {
    const foe = this.models.foe;
    if (!foe) return;
    const ball = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), new THREE.MeshLambertMaterial({ color: 0xf2c740, emissive: 0x6a4a00 }));
    this.gfx.glow(1.1, 0.8);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 6, 20), new THREE.MeshLambertMaterial({ color: 0x1b1f33 }));
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshLambertMaterial({ color: 0xfbf8ee }));
    knob.position.z = 0.32;
    ball.add(shell, band, knob);
    ball.position.copy(lift(MINE_SPOT, 1.2));
    this.scene.add(ball);
    this.ball = ball;
    const from = ball.position.clone();
    const to = lift(FOE_SPOT, 1.2);
    const rest = new THREE.Vector3(FOE_SPOT.x, 0.55, FOE_SPOT.z);
    this.tween(0.55, (k) => {
      ball.position.lerpVectors(from, to, k);
      ball.position.y += Math.sin(k * Math.PI) * 1.6;
      ball.rotation.x += 0.35;
    }, () => {
      foe.setFlash(1);
      this.fx.sparkles(to, 0xfff4c0, 16, 0, 3);
      this.gfx.glow(0.9, 1.2);
      this.tween(0.3, (k) => foe.root.scale.setScalar(1.15 * (1 - k)), () => {
        foe.root.visible = false;
        foe.root.scale.setScalar(1.15);
        foe.setFlash(0);
      });
      this.tween(0.45, (k) => ball.position.lerpVectors(to, rest, k * k), () => {
        this.tween(1.4, (k) => {
          ball.rotation.z = Math.sin(k * Math.PI * 6) * 0.45 * (1 - k * 0.3);
          ball.position.x = rest.x + Math.sin(k * Math.PI * 6) * 0.06;
        });
      });
    });
  }

  /** The ball pops open and the creature jumps back out. */
  private releaseBall(): void {
    const foe = this.models.foe;
    if (this.ball) {
      this.fx.sparkles(this.ball.position.clone().setY(0.8), 0xffffff, 16, 0);
      this.scene.remove(this.ball);
      this.ball = undefined;
    }
    if (foe) {
      foe.reset();
      foe.root.scale.setScalar(1.15);
      foe.play('emerge');
    }
  }

  // ---------- menus ----------

  private afterEvents(): void {
    const ui = this.ui!;
    ui.setXp(this.xpRatio(player.party[this.battle.active]));
    if (this.battle.learning.length) return this.showForget();
    if (this.battle.outcome) return this.leave();
    if (this.battle.mustSwitch) return this.showTeam();
    this.showMain();
  }

  private mineName(): string {
    return nameOf(player.party[this.battle.active]);
  }

  private showMain(): void {
    this.shot = 'wide';
    const ui = this.ui!;
    ui.prompt(`What will ${this.mineName()} do?`);
    const items: MenuItem[] = [{ label: 'Fight' }, { label: 'Item' }, { label: 'Team' }, { label: 'Run' }];
    ui.showMenu({
      items, variant: 'grid', canGoBack: false, onBack: () => undefined,
      onPick: (i) => {
        playBlip();
        if (i === 0) this.showMoves();
        else if (i === 1) this.ownedItems().length ? this.showItems() : playBump();
        else if (i === 2) this.showTeam();
        else this.act({ kind: 'run' });
      },
    });
  }

  /** All known moves, so spent ones stay visible; only the fallback once none can be used. */
  private menuMoves(): string[] {
    const mine = player.party[this.battle.active];
    const usable = usableMoves(mine);
    return usable[0] === FALLBACK_MOVE ? usable : mine.moves;
  }

  private showMoves(): void {
    const mine = player.party[this.battle.active];
    const moves = this.menuMoves();
    const usable = usableMoves(mine);
    this.ui!.prompt('Pick a move.');
    this.ui!.showMenu({
      variant: 'grid', canGoBack: true, onBack: () => this.showMain(),
      items: moves.map((id): MenuItem => {
        const move = MOVES[id];
        const left = move.uses ? `${mine.uses[id]}/${move.uses}` : '';
        return {
          label: move.name, sub: left, type: move.type ?? null, disabled: !usable.includes(id),
          detail: [`Type: ${move.type ?? 'plain'}`, `Power: ${move.power}`, `Accuracy: ${move.accuracy}%`, `Uses: ${left || 'no limit'}`, move.about],
        };
      }),
      onPick: (i) => {
        playBlip();
        this.act({ kind: 'move', move: moves[i] });
      },
    });
  }

  private ownedItems(): string[] {
    return Object.keys(player.bag).filter((id) => player.bag[id] > 0);
  }

  private showItems(): void {
    const owned = this.ownedItems();
    this.ui!.prompt('Use which item?');
    this.ui!.showMenu({
      variant: 'list', canGoBack: true, onBack: () => this.showMain(),
      items: owned.map((id): MenuItem => ({
        label: ITEMS[id].name, sub: `x${player.bag[id]}`,
        detail: [itemUse(ITEMS[id])],
      })),
      onPick: (i) => {
        playBlip();
        this.item = owned[i];
        if (ITEMS[this.item].catchBonus) this.act({ kind: 'item', item: this.item, index: 0 });
        else this.showTarget();
      },
    });
  }

  private teamItems(): MenuItem[] {
    return player.party.map((c): MenuItem => ({
      label: nameOf(c), sub: `Lv ${c.level}  ${c.hp}/${c.maxHp}`, ratio: c.hp / c.maxHp, type: SPECIES[c.species].type,
    }));
  }

  private showTarget(): void {
    this.ui!.prompt('Use it on who?');
    this.ui!.showMenu({
      variant: 'list', canGoBack: true, onBack: () => this.showItems(), items: this.teamItems(),
      onPick: (i) => {
        playBlip();
        this.act({ kind: 'item', item: this.item, index: i });
      },
    });
  }

  private showTeam(): void {
    this.ui!.prompt(this.battle.mustSwitch ? 'Send out who?' : 'Switch to who?');
    this.ui!.showMenu({
      variant: 'list', canGoBack: !this.battle.mustSwitch, onBack: () => this.showMain(),
      items: this.teamItems().map((item, i) => ({ ...item, disabled: !canSwitch(this.battle, i) })),
      onPick: (i) => {
        playBlip();
        this.act({ kind: 'switch', index: i });
      },
    });
  }

  private showForget(): void {
    const { creature, move } = this.battle.learning[0];
    const learning = MOVES[move];
    this.ui!.prompt(`${nameOf(creature)} wants to learn ${learning.name} (${learning.type ?? 'plain'}, power ${learning.power}). Forget which move?`);
    this.ui!.showMenu({
      variant: 'list', canGoBack: false, onBack: () => undefined,
      items: [
        ...creature.moves.map((id): MenuItem => ({
          label: MOVES[id].name, type: MOVES[id].type ?? null, sub: `Power ${MOVES[id].power}`,
          detail: [`Forget ${MOVES[id].name}`, `Learn ${learning.name} instead`],
        })),
        { label: `Skip ${learning.name}`, detail: [`${nameOf(creature)} keeps its moves`] },
      ],
      onPick: (i) => {
        playBlip();
        const queued = this.battle.learning.shift()!;
        const said: string[] = [];
        resolveLearning(queued, i < queued.creature.moves.length ? i : null, (text) => said.push(text));
        this.show(said.map((text) => ({ ...snapshot(this.battle), text })));
      },
    });
  }

  private act(action: Action): void {
    this.ui!.hideMenu();
    this.show(takeTurn(this.battle, action));
  }

  /** Creatures that changed species during the fight are shown evolving before play goes on. */
  private leave(): void {
    const next = afterBattle(this.battle, this.data.from);
    const evolutions = player.party
      .filter((c) => this.startSpecies.has(c) && c.species !== this.startSpecies.get(c))
      .map((c) => ({ from: this.startSpecies.get(c)!, into: c.species }));
    this.dispose();
    this.host.finish(next, evolutions);
  }
}

