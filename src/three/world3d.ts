import * as THREE from 'three';
import { playBlip, playBump, playDoor, playEncounter, playHeal } from '../audio/sound';
import { input, type Direction } from '../input';
import { keeperTeam } from '../logic/battle';
import { healParty, pickWild, player } from '../logic/creature';
import {
  canWalk, MAPS, npcAt, signAt, START, startsEncounter, STEP, warpAt, type GameMap, type Location, type Npc, type Warp,
} from '../logic/world';
import { buildMap, disposeGroup, type MapView } from './mapview';
import type { Overlay } from './overlay';
import { outfitOf, Person } from './people';
import { getQuality, pixelRatio } from './quality';
import { themeFor, type AreaTheme } from './themes';

const STEP_MS = 180;
const BUMP_MS = 350;
const OPPOSITE: Record<Direction, Direction> = { up: 'down', down: 'up', left: 'right', right: 'left' };
const CAMERA_HEIGHT = 10; // equal height and distance: a 45 degree look down
const CAMERA_BACK = 10;

/** What the world asks of the rest of the game. */
export interface WorldHost {
  /** Leave the 3D world for one of the other screens. */
  openScreen(scene: string, data: object): void;
}

/**
 * The 3D overworld: builds the current map, moves the hero tile by tile, and lets the camera follow.
 * The rules (walls, warps, encounters, dialogue, Keepers) are the same as in the 2D game and come from src/logic.
 */
export class World3D {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(38, 1, 0.1, 120);
  private readonly sun = new THREE.DirectionalLight(0xffffff, 2.4);
  private readonly sky = new THREE.HemisphereLight(0xbfe4ff, 0x5a7a4a, 1.5);
  private readonly focus = new THREE.Vector3();
  private readonly hero = new Person('hero');
  private view?: MapView;
  private background?: THREE.CanvasTexture;
  private people: Person[] = [];
  private location: Location = { ...START };
  private map: GameMap = MAPS[START.map];
  private theme: AreaTheme = themeFor(START.map);
  private afterDialog?: () => void;
  private busy = false; // warping or starting an encounter
  private walking = false;
  private progress = 0; // ms into the current step
  private steps = 0;
  private bumpWait = 0;
  private running = false;
  private last = 0;
  private clock = 0;
  private raf = 0;
  private readonly resizer: ResizeObserver;

  constructor(private readonly container: HTMLElement, private readonly overlay: Overlay, private readonly host: WorldHost) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.container.append(this.renderer.domElement);
    this.renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = -11;
    cam.right = cam.top = 11;
    cam.near = 1;
    cam.far = 40;
    this.sun.shadow.bias = -0.0006;
    this.scene.add(this.sky, this.sun, this.sun.target, this.hero.root);

    this.applyQuality();
    window.addEventListener('quality', () => this.applyQuality());
    this.resizer = new ResizeObserver(() => this.resize());
    this.resizer.observe(container);
    this.overlay.onTap = () => this.confirm();
  }

  private applyQuality(): void {
    const high = getQuality() === 'high';
    this.renderer.setPixelRatio(pixelRatio());
    this.renderer.shadowMap.enabled = high;
    this.sun.castShadow = high;
    this.scene.traverse((o) => {
      const material = (o as THREE.Mesh).material;
      for (const m of Array.isArray(material) ? material : material ? [material] : []) m.needsUpdate = true;
    });
    this.resize();
  }

  private resize(): void {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // A tall, narrow window keeps the same width of world in view by widening the field of view.
    this.camera.fov = this.camera.aspect < 1 ? 38 + (1 - this.camera.aspect) * 28 : 38;
    this.camera.updateProjectionMatrix();
  }

  /** Shows the world at a place. `message` is read out first, like the 2D game's arrival text. */
  enter(where: Partial<Location> & { message?: string }, firstTime = true): void {
    const { message, ...at } = where;
    this.location = { ...(at.map ? (at as Location) : START) };
    this.afterDialog = undefined;
    this.busy = false;
    this.walking = false;
    this.progress = 0;
    this.bumpWait = 0;
    this.loadMap();
    this.snapCamera();
    input.endFrame();
    this.overlay.fade(false);
    if (firstTime) this.overlay.toast(this.theme.title);
    if (message) this.overlay.say(message);
    this.start();
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame((t) => this.frame(t));
  }

  /** Stops drawing, for when another screen is on top. */
  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  private loadMap(): void {
    if (this.view) {
      this.scene.remove(this.view.group);
      this.view.dispose();
    }
    for (const person of this.people) {
      this.scene.remove(person.root);
      disposeGroup(person.root);
    }
    this.background?.dispose();

    this.map = MAPS[this.location.map];
    this.theme = themeFor(this.location.map);
    this.view = buildMap(this.location.map, this.map, this.theme);
    this.scene.add(this.view.group);
    this.people = this.map.npcs.map((npc, i) => {
      const person = new Person(outfitOf(npc, i));
      person.root.position.set(npc.x, 0, npc.y);
      person.face(npc.facing);
      this.scene.add(person.root);
      return person;
    });

    // Sky: a vertical gradient behind everything, with matching fog.
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 256;
    const g = canvas.getContext('2d')!;
    const gradient = g.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, `#${this.theme.skyTop.toString(16).padStart(6, '0')}`);
    gradient.addColorStop(1, `#${this.theme.skyBottom.toString(16).padStart(6, '0')}`);
    g.fillStyle = gradient;
    g.fillRect(0, 0, 2, 256);
    this.background = new THREE.CanvasTexture(canvas);
    this.background.colorSpace = THREE.SRGBColorSpace;
    this.scene.background = this.background;
    this.scene.fog = new THREE.Fog(this.theme.skyBottom, 24, 60);
    this.sky.color.set(this.theme.outdoors ? 0xbfe4ff : 0xfff4e8);
    this.sky.groundColor.set(this.theme.outdoors ? 0x5a7a4a : 0x7a6a60);
    this.sun.color.set(this.theme.sun);
    this.sun.intensity = this.theme.outdoors ? 2.4 : 2.0;
    this.placeHero();
  }

  // ---------- per frame ----------

  private frame(now: number): void {
    if (!this.running) return;
    this.raf = requestAnimationFrame((t) => this.frame(t));
    const dt = Math.min((now - this.last) / 1000, 0.05); // no jumps after the tab was hidden
    this.last = now;
    this.clock += dt;
    this.update(dt * 1000);
    this.overlay.update(dt);
    this.animate(dt);
    this.renderer.render(this.scene, this.camera);
    input.endFrame();
  }

  private update(elapsed: number): void {
    if (this.busy) return;
    if (this.overlay.open) {
      if (input.takePressed('confirm') || input.takePressed('cancel')) this.confirm();
      return;
    }
    this.bumpWait -= elapsed;
    if (this.walking) this.walk(elapsed);
    else if (input.takePressed('confirm')) this.interact();
    else if (input.takePressed('cancel')) this.openMenu();
    else this.tryStep();
  }

  /** A press while the dialogue is up: finish the text, or close it and do what the person does next. */
  private confirm(): void {
    if (this.busy || !this.overlay.open) return;
    playBlip();
    if (!this.overlay.press()) return;
    const next = this.afterDialog;
    this.afterDialog = undefined;
    next?.();
  }

  private animate(dt: number): void {
    this.hero.animate(dt, this.walking ? 1 : 0);
    this.people.forEach((p) => p.animate(dt, 0));
    this.placeHero();

    const water = this.view?.water;
    if (water) water.position.y = Math.sin(this.clock * 1.6) * 0.025;

    // The camera glides after the hero.
    this.focus.lerp(this.focusTarget(), 1 - Math.exp(-dt * 9));
    this.camera.position.set(this.focus.x, CAMERA_HEIGHT, this.focus.z + CAMERA_BACK);
    this.camera.lookAt(this.focus.x, 0.3, this.focus.z);

    // The shadow box follows the hero.
    this.sun.position.set(this.focus.x + 6, 12, this.focus.z + 4);
    this.sun.target.position.set(this.focus.x, 0, this.focus.z);
    this.sun.target.updateMatrixWorld();
  }

  /** Where the camera looks: at the hero, but never so far that it shows past the edge of the map. */
  private focusTarget(): THREE.Vector3 {
    const clampAxis = (value: number, size: number, margin: number) =>
      size - 1 <= margin * 2 ? (size - 1) / 2 : Math.min(Math.max(value, margin), size - 1 - margin);
    return new THREE.Vector3(
      clampAxis(this.hero.root.position.x, this.map.rows[0].length, 5.5), 0.4,
      clampAxis(this.hero.root.position.z, this.map.rows.length, 4.5),
    );
  }

  private snapCamera(): void {
    this.placeHero();
    this.focus.copy(this.focusTarget());
    this.animate(0);
  }

  private placeHero(): void {
    const { x, y, facing } = this.location;
    const t = this.walking ? this.progress / STEP_MS : 0;
    this.hero.root.position.set(x + STEP[facing].x * t, 0, y + STEP[facing].y * t);
    this.hero.face(facing);
  }

  // ---------- the same rules as the 2D world ----------

  private openMenu(): void {
    this.busy = true;
    playBlip();
    this.host.openScreen('menu', { ...this.location });
  }

  /** Turns toward the held direction and starts a step if the way is free. */
  private tryStep(): void {
    const direction = input.heldDirection();
    if (!direction) {
      this.bumpWait = 0;
      return;
    }
    this.location.facing = direction;
    const { x, y } = this.ahead();
    if (canWalk(this.map, x, y)) {
      this.walking = true;
      this.steps++;
    } else if (this.bumpWait <= 0) {
      playBump();
      this.bumpWait = BUMP_MS;
    }
  }

  private walk(elapsed: number): void {
    this.progress += elapsed;
    if (this.progress < STEP_MS) return;

    const carry = this.progress - STEP_MS;
    Object.assign(this.location, this.ahead());
    this.walking = false;
    this.progress = 0;

    const warp = warpAt(this.map, this.location.x, this.location.y);
    if (warp) this.useWarp(warp);
    else if (startsEncounter(this.map, this.location.x, this.location.y)) this.encounter();
    else {
      this.tryStep(); // keep walking without a pause while a direction is held
      if (this.walking) this.progress = carry;
    }
  }

  private ahead(): { x: number; y: number } {
    const step = STEP[this.location.facing];
    return { x: this.location.x + step.x, y: this.location.y + step.y };
  }

  private interact(): void {
    const { x, y } = this.ahead();
    const npc = npcAt(this.map, x, y);
    if (npc) this.people[this.map.npcs.indexOf(npc)].face(OPPOSITE[this.location.facing]);
    const found = npc ?? signAt(this.map, x, y);
    if (!found) return;
    playBlip();
    const keeper = npc?.keeper;
    this.overlay.say(keeper && player.beaten.includes(keeper.id) ? keeper.after : found.text);
    if (npc) this.afterDialog = this.afterTalking(npc);
  }

  private afterTalking({ keeper, role }: Npc): (() => void) | undefined {
    if (keeper && !player.beaten.includes(keeper.id)) {
      return () => this.startBattle({ ...keeperTeam(keeper), from: { ...this.location } });
    }
    if (role === 'nurse') {
      return () => {
        healParty(player.party);
        playHeal();
        this.overlay.say('Your team is fully restored!');
      };
    }
    if (role === 'clerk') return () => this.host.openScreen('shop', { ...this.location });
  }

  private useWarp(warp: Warp): void {
    this.busy = true;
    playDoor();
    this.overlay.fade(true);
    const next: Location = { map: warp.to, x: warp.tx, y: warp.ty, facing: warp.facing };
    window.setTimeout(() => this.enter(next), 260);
  }

  private encounter(): void {
    this.startBattle({ foe: pickWild(this.map.wild!), from: { ...this.location } });
  }

  private startBattle(battle: object): void {
    this.busy = true;
    playEncounter();
    this.overlay.fade(true, true);
    window.setTimeout(() => this.host.openScreen('battle', battle), 700);
  }

  dispose(): void {
    this.stop();
    this.resizer.disconnect();
    if (this.view) disposeGroup(this.view.group);
    disposeGroup(this.hero.root);
    this.background?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
