import * as THREE from 'three';
import { playBlip, playBump, playDoor, playEncounter, playHeal, playMusic, type SongName } from '../audio/sound';
import { input, type Direction } from '../input';
import { keeperTeam, rematchOpen, rematchTeam } from '../logic/battle';
import { pickWild, player } from '../logic/creature';
import { acceptQuest, floatsOnGround, pickFloat, questTalk } from '../logic/quests';
import {
  canWalk, mapFor, MAPS, npcAt, restAt, signAt, START, startsEncounter, STEP, visit, warpAt,
  type Arrival, type GameMap, type Keeper, type Location, type Npc, type Warp,
} from '../logic/world';
import { Ambient, shaderTime } from './ambient';
import { Effects } from './fx';
import { buildFloat, buildMap, disposeGroup, type MapView } from './mapview';
import type { Overlay } from './overlay';
import { outfitOf, Person } from './people';
import type { Gfx } from './gfx';
import { themeFor, type AreaTheme } from './themes';

const STEP_MS = 180;
const BUMP_MS = 350;
const OPPOSITE: Record<Direction, Direction> = { up: 'down', down: 'up', left: 'right', right: 'left' };
const CAMERA_HEIGHT = 10; // equal height and distance: a 45 degree look down
const CAMERA_BACK = 10;
const DOOR_OPEN = 1.9; // radians: doors swing inward
/** Rest Houses and shops keep the town's song. Marram Path and Driftquay borrow the route and town songs for now. */
const SONG: Record<string, SongName> = {
  town: 'town', rest: 'town', shop: 'town', route: 'route', hall: 'hall',
  marram: 'route', driftquay: 'town', driftquayRest: 'town', driftquayShop: 'town', driftquayHall: 'hall',
};

/** What the world asks of the rest of the game. */
export interface WorldHost {
  /** Leave the 3D world for one of the other screens. */
  openScreen(scene: string, data: object): void;
}

/**
 * The 3D overworld: builds the current map, moves the hero tile by tile, and lets the camera follow.
 * The rules (walls, warps, encounters, dialogue, Keepers) come from src/logic.
 */
export class World3D {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(38, 1, 0.1, 120);
  private readonly sun = new THREE.DirectionalLight(0xffffff, 2.4);
  private readonly sky = new THREE.HemisphereLight(0xbfe4ff, 0x5a7a4a, 1.5);
  private readonly focus = new THREE.Vector3();
  private readonly hero = new Person('hero');
  private readonly ambient = new Ambient();
  private readonly fx = new Effects();
  private talker?: Person; // the person whose words are on screen: they look at you, not around
  private view?: MapView;
  private background?: THREE.CanvasTexture;
  private people: Person[] = [];
  private floats = new Map<string, THREE.Group>(); // cork floats lying on this map, by "x,y"
  private location: Location = { ...START };
  private map: GameMap = MAPS[START.map];
  private theme: AreaTheme = themeFor(START.map);
  private afterDialog?: () => void;
  private busy = false; // warping or starting an encounter
  private frozen = false; // an HTML screen is on top: keep drawing, but leave the keys to it
  private walking = false;
  private progress = 0; // ms into the current step
  private steps = 0;
  private bumpWait = 0;
  private running = false;
  private last = 0;
  private clock = 0;
  private raf = 0;

  constructor(private readonly gfx: Gfx, private readonly overlay: Overlay, private readonly host: WorldHost) {

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = -11;
    cam.right = cam.top = 11;
    cam.near = 1;
    cam.far = 40;
    this.sun.shadow.bias = -0.0006;
    this.scene.add(this.sky, this.sun, this.sun.target, this.hero.root, this.ambient.group, this.fx.group);
    this.hero.fidget = false;

    this.applyQuality();
    window.addEventListener('quality', () => this.applyQuality());
    gfx.onResize(() => this.resize());
    this.overlay.onTap = () => this.confirm();
  }

  private applyQuality(): void {
    this.sun.castShadow = this.gfx.high;
    this.scene.traverse((o) => {
      const material = (o as THREE.Mesh).material;
      for (const m of Array.isArray(material) ? material : material ? [material] : []) m.needsUpdate = true;
    });
    this.resize();
  }

  private resize(): void {
    const { width: w, height: h } = this.gfx;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    // A tall, narrow window keeps the same width of world in view by widening the field of view.
    this.camera.fov = this.camera.aspect < 1 ? 38 + (1 - this.camera.aspect) * 28 : 38;
    this.camera.updateProjectionMatrix();
  }

  /** Shows the world at a place. `message` is read out first, and `celebrate` is a banner with sparkles. */
  enter(where: Arrival, firstTime = true): void {
    const { message, celebrate, ...at } = where;
    this.location = { ...(at.map ? (at as Location) : START) };
    this.afterDialog = undefined;
    this.busy = false;
    this.frozen = false;
    this.walking = false;
    this.progress = 0;
    this.bumpWait = 0;
    visit(player, this.location.map);
    this.loadMap();
    playMusic(SONG[this.location.map] ?? 'town');
    this.snapCamera();
    input.clear(); // presses from the screen before must not walk or talk here
    this.overlay.fade(false);
    if (firstTime) this.overlay.toast(celebrate ?? this.theme.title);
    if (celebrate) this.cheer();
    if (message) this.overlay.say(message);
    this.start();
  }

  /** A short celebration over the hero: a chime, a glow and three bursts of gold. */
  private cheer(): void {
    playHeal();
    this.gfx.glow(1.6, 1);
    for (let burst = 0; burst < 3; burst++) {
      window.setTimeout(() => this.fx.sparkles(this.hero.root.position.clone().setY(1.3), 0xf2c740, 22, 1, 3), burst * 400);
    }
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

  /** An HTML screen (pause menu, shop) is about to cover the world: it keeps drawing, and the screen reads the keys. */
  freeze(): void {
    this.frozen = true;
  }

  /** The screen is gone: play on where the world stopped. */
  resume(): void {
    this.frozen = false;
    this.busy = false;
    input.clear(); // presses meant for the screen that closed must not walk or talk
    this.start();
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
    for (const tile of [...this.floats.keys()]) this.removeFloat(tile);

    this.map = mapFor(this.location.map, player.badges); // road guards stand where the player's badges put them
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

    for (const { x, y } of this.location.map === 'marram' ? floatsOnGround(player) : []) {
      const float = buildFloat();
      float.position.set(x, 0, y);
      this.scene.add(float);
      this.floats.set(`${x},${y}`, float);
    }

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
    this.ambient.setup(this.map.rows[0].length, this.map.rows.length, this.theme.outdoors);
    this.fx.clear();
    this.talker = undefined;
    this.placeHero();
    this.view.doors.get(`${this.location.x},${this.location.y}`)?.rotation.set(0, DOOR_OPEN, 0); // came out of this door
  }

  // ---------- per frame ----------

  private frame(now: number): void {
    if (!this.running) return;
    this.raf = requestAnimationFrame((t) => this.frame(t));
    const dt = Math.min((now - this.last) / 1000, 0.05); // no jumps after the tab was hidden
    this.last = now;
    this.clock += dt;
    shaderTime.value = this.clock;
    this.update(dt * 1000);
    this.overlay.update(dt);
    this.animate(dt);
    this.gfx.render(this.scene, this.camera);
    if (!this.frozen) input.endFrame(); // the screen on top clears the presses itself
  }

  private update(elapsed: number): void {
    if (this.busy || this.frozen) return;
    if (this.overlay.asking) {
      for (const way of ['up', 'down', 'left', 'right'] as const) if (input.takePressed(way)) this.overlay.move(way);
      if (input.takePressed('cancel')) {
        playBlip();
        this.overlay.cancel();
      } else if (input.takePressed('confirm')) this.confirm();
      return;
    }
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
    for (const person of this.people) {
      person.fidget = !(this.overlay.open && person === this.talker);
      person.animate(dt, 0);
    }
    this.placeHero();
    this.swingDoors(dt);
    for (const float of this.floats.values()) {
      float.position.y = 0.04 + Math.sin(this.clock * 2.4 + float.position.x) * 0.04;
      float.rotation.y += dt * 0.8;
    }
    this.fx.update(dt);
    this.ambient.update(dt, this.clock, this.focus);

    // The camera glides after the hero.
    this.focus.lerp(this.focusTarget(), 1 - Math.exp(-dt * 9));
    this.camera.position.set(this.focus.x, CAMERA_HEIGHT, this.focus.z + CAMERA_BACK);
    this.camera.lookAt(this.focus.x, 0.3, this.focus.z);

    // The shadow box follows the hero.
    this.sun.position.set(this.focus.x + 6, 12, this.focus.z + 4);
    this.sun.target.position.set(this.focus.x, 0, this.focus.z);
    this.sun.target.updateMatrixWorld();
  }

  /** A door stands open while the hero is on its tile or stepping onto it, and swings shut after. */
  private swingDoors(dt: number): void {
    if (!this.view?.doors.size) return;
    const here = `${this.location.x},${this.location.y}`;
    const next = this.walking ? `${this.ahead().x},${this.ahead().y}` : here;
    for (const [tile, hinge] of this.view.doors) {
      const want = tile === here || tile === next ? DOOR_OPEN : 0;
      hinge.rotation.y += (want - hinge.rotation.y) * Math.min(1, dt * 12);
    }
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

  // ---------- the world's rules ----------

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
      const { x: hx, z: hz } = this.hero.root.position;
      this.fx.dust(new THREE.Vector3(hx - STEP[direction].x * 0.2, 0, hz - STEP[direction].y * 0.2), this.dustColor());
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
    const tile = `${this.location.x},${this.location.y}`;
    if (warp) this.useWarp(warp);
    else if (this.floats.has(tile)) this.takeFloat(tile);
    else if (startsEncounter(this.map, this.location.x, this.location.y)) this.encounter();
    else {
      this.tryStep(); // keep walking without a pause while a direction is held
      if (this.walking) this.progress = carry;
    }
  }

  private dustColor(): number {
    return new THREE.Color(this.theme.path).lerp(new THREE.Color(0xffffff), 0.35).getHex();
  }

  private ahead(): { x: number; y: number } {
    const step = STEP[this.location.facing];
    return { x: this.location.x + step.x, y: this.location.y + step.y };
  }

  private interact(): void {
    const { x, y } = this.ahead();
    const npc = npcAt(this.map, x, y);
    if (npc) {
      this.talker = this.people[this.map.npcs.indexOf(npc)];
      this.talker.face(OPPOSITE[this.location.facing]);
      this.talker.lookAhead();
    }
    const found = npc ?? signAt(this.map, x, y);
    if (!found) return;
    playBlip();
    const quest = npc && questTalk(player, npc);
    if (quest) {
      const { text, offer } = quest;
      if (offer) this.overlay.ask(text, (yes) => this.overlay.say(yes ? acceptQuest(player, offer) : 'PERHAPS ANOTHER TIME.'));
      else this.overlay.say(text);
      return;
    }
    const keeper = npc?.keeper;
    if (keeper && rematchOpen(player, keeper)) {
      this.offerRematch(keeper);
      return;
    }
    this.overlay.say(keeper && player.beaten.includes(keeper.id) ? keeper.after : found.text);
    if (npc) this.afterDialog = this.afterTalking(npc);
  }

  private offerRematch(keeper: Keeper): void {
    this.overlay.ask(`${keeper.after} CARE FOR A REMATCH?`, (yes) => {
      if (yes) this.startBattle({ ...rematchTeam(keeper), from: { ...this.location } });
      else this.overlay.say('ANOTHER TIME, THEN.');
    });
  }

  /** The hero has walked onto a cork float. */
  private takeFloat(tile: string): void {
    const message = pickFloat(player, this.location.x, this.location.y);
    if (!message) return;
    this.removeFloat(tile);
    playHeal();
    this.fx.sparkles(this.hero.root.position.clone().setY(0.9), 0xf2c740, 14);
    this.overlay.say(message);
  }

  private removeFloat(tile: string): void {
    const float = this.floats.get(tile);
    if (!float) return;
    this.scene.remove(float);
    disposeGroup(float);
    this.floats.delete(tile);
  }

  private afterTalking({ keeper, role, stock }: Npc): (() => void) | undefined {
    if (keeper && !player.beaten.includes(keeper.id)) {
      return () => this.startBattle({ ...keeperTeam(keeper), from: { ...this.location } });
    }
    if (role === 'nurse') {
      return () => {
        restAt(player, this.location.map);
        playHeal();
        this.overlay.say('Your team is fully restored!');
      };
    }
    if (role === 'clerk') return () => this.host.openScreen('shop', { stock: stock! });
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
    if (this.view) disposeGroup(this.view.group);
    disposeGroup(this.hero.root);
    disposeGroup(this.ambient.group);
    this.background?.dispose();
  }
}
