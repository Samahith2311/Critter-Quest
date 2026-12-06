import * as Phaser from 'phaser';
import { FONT_KEY } from '../art/font';
import { COLOR, TYPE_COLOR, type Rgb } from '../art/palette';
import { drawBackground, drawPlatform, themeFor } from '../art/tiles';
import { playBlip, playBump, playFaint, playHeal, playHit } from '../audio/sound';
import { input, type Direction } from '../input';
import {
  canSwitch, nameOf, snapshot, startBattle, takeTurn, teamLine, type Action, type Battle, type BattleEvent, type Fx,
  type KeeperSide,
} from '../logic/battle';
import { FALLBACK_MOVE, healParty, ITEMS, MOVES, player, SPECIES, usableMoves, type Creature } from '../logic/creature';
import { resolveLearning } from '../logic/collection';
import { moveCursor } from '../logic/menu';
import { paginate, START, type Location } from '../logic/world';
import { critterKey, pixelTexture } from './art';
import { colour, drawBox } from './dialog';

export interface BattleData { foe: Creature; from: Location; keeper?: KeeperSide }

type Mode = 'message' | 'main' | 'moves' | 'items' | 'team' | 'target' | 'forget';
type Page = { lines: string[]; event: BattleEvent };
type Side = 'foe' | 'mine';
type View = Omit<BattleEvent, 'text' | 'sound' | 'fx'>;

const SOUNDS = { hit: playHit, faint: playFaint, heal: playHeal };
const DIRECTIONS: Direction[] = ['up', 'down', 'left', 'right'];
const DRAIN_MS = 600; // a full bar empties in this long
const SIZE = 48; // creature sprites are shown at 48x48 whatever size the picture is
const HOME: Record<Side, { x: number; y: number }> = { foe: { x: 104, y: 2 }, mine: { x: 8, y: 54 } };
const CENTER = (side: Side) => ({ x: HOME[side].x + SIZE / 2, y: HOME[side].y + SIZE / 2 + 2 });

const hpColor = (hp: number, maxHp: number): Rgb =>
  hp / maxHp > 0.5 ? COLOR.hp.good : hp / maxHp > 0.2 ? COLOR.hp.warn : COLOR.hp.bad;
const random = (min: number, max: number) => min + Math.random() * (max - min);

export class BattleScene extends Phaser.Scene {
  private battle!: Battle;
  private from!: Location;
  private pages: Page[] = [];
  private mode: Mode = 'message';
  private cursor = 0;
  private item = ''; // chosen item while picking its target
  private shown = { who: '', hp: 0, foeWho: '', foeHp: 0 }; // the bar values on screen, catching up with the real ones
  private ready = false; // the intro has finished
  private startSpecies = new Map<Creature, string>(); // to spot evolutions after the fight
  private stage!: Phaser.GameObjects.Container; // background, sprites and status panels
  private ui!: Phaser.GameObjects.Container; // the message box and menus, rebuilt on every change
  private fxLayer!: Phaser.GameObjects.Container;
  private sprites!: Record<Side, Phaser.GameObjects.Image>;
  private busy: Record<Side, boolean> = { foe: false, mine: false }; // a faint animation is running
  private hud!: Phaser.GameObjects.Graphics;
  private hudText!: Record<'foeName' | 'foeLevel' | 'name' | 'level' | 'hp', Phaser.GameObjects.BitmapText>;

  constructor() {
    super('battle');
  }

  create({ foe, from, keeper }: BattleData): void {
    this.from = from;
    this.battle = startBattle(player, foe, keeper);
    this.startSpecies = new Map(player.party.map((c) => [c, c.species]));
    this.ready = false;
    this.busy = { foe: false, mine: false };
    this.cursor = 0;

    const view = snapshot(this.battle);
    this.shown = { who: `${view.active}${view.species}`, hp: view.hp, foeWho: view.foeSpecies, foeHp: view.foeHp };

    const theme = themeFor(from.map);
    pixelTexture(this, `bg-${theme}`, drawBackground(theme));
    pixelTexture(this, `platform-${theme}`, drawPlatform(theme));
    const image = (x: number, y: number, key: string) => this.add.image(x, y, key).setOrigin(0);
    const text = () => this.add.bitmapText(0, 0, FONT_KEY, '');
    this.hud = this.add.graphics();
    this.hudText = { foeName: text(), foeLevel: text(), name: text(), level: text(), hp: text() };
    this.sprites = {
      foe: image(HOME.foe.x, HOME.foe.y, critterKey(view.foeSpecies)).setDisplaySize(SIZE, SIZE),
      mine: image(HOME.mine.x, HOME.mine.y, critterKey(view.species, 'back')).setDisplaySize(SIZE, SIZE),
    };
    this.stage = this.add.container(0, 0, [
      image(0, 0, `bg-${theme}`), image(98, 40, `platform-${theme}`), image(2, 92, `platform-${theme}`),
      this.sprites.foe, this.sprites.mine, this.hud, ...Object.values(this.hudText),
    ]);
    this.ui = this.add.container(0, 0);
    this.fxLayer = this.add.container(0, 0);
    this.queue([
      { ...view, text: keeper ? `${keeper.name} wants a battle!` : `A wild ${nameOf(foe)} leaps out!` },
      ...(keeper ? [{ ...view, text: `${keeper.name} sends out ${nameOf(foe)}!` }] : []),
      { ...view, text: `${nameOf(player.party[view.active])} steps up!` },
    ]);
    this.drawHud(view);
    this.intro();
  }

  /** Blinds open, then both creatures slide in; messages wait until it is over. */
  private intro(): void {
    const blinds = Array.from({ length: 9 }, (_, i) => this.add.rectangle(0, i * 16, 160, 16, colour(0)).setOrigin(0).setDepth(30));
    blinds.forEach((blind, i) => {
      this.tweens.add({ targets: blind, scaleY: 0, y: i * 16 + 8, delay: 80 + i * 45, duration: 280, onComplete: () => blind.destroy() });
    });
    this.sprites.foe.x = 200;
    this.sprites.mine.x = -60;
    this.tweens.add({ targets: this.sprites.foe, x: HOME.foe.x, delay: 250, duration: 420, ease: 'Cubic.easeOut' });
    this.tweens.add({ targets: this.sprites.mine, x: HOME.mine.x, delay: 350, duration: 420, ease: 'Cubic.easeOut' });
    this.time.delayedCall(950, () => {
      this.ready = true;
      this.startPage();
    });
  }

  update(_time: number, delta: number): void {
    if (!this.ready) return;
    if (this.drainBars(Math.min(delta, 50))) this.drawHud(this.view());
    const direction = DIRECTIONS.find((d) => input.takePressed(d));
    const confirm = input.takePressed('confirm');
    const cancel = input.takePressed('cancel');

    if (this.mode === 'message') {
      if (confirm || cancel) this.nextPage();
      return;
    }
    if (direction) {
      const list = this.mode === 'team' || this.mode === 'target' || this.mode === 'forget';
      this.cursor = moveCursor(this.cursor, direction, this.options().length, list ? 1 : 2);
      this.draw();
    } else if (confirm) this.choose();
    else if (cancel && this.mode !== 'main' && this.mode !== 'forget' && !this.battle.mustSwitch) {
      playBlip();
      this.open(this.mode === 'target' ? 'items' : 'main');
    }
  }

  private view(): View {
    return this.pages[0]?.event ?? snapshot(this.battle);
  }

  /** Moves the shown HP toward the page's HP; a different creature appears at once. Returns true if it moved. */
  private drainBars(delta: number): boolean {
    const view = this.view();
    const { shown } = this;
    const before = [shown.hp, shown.foeHp];
    if (shown.who !== `${view.active}${view.species}`) [shown.who, shown.hp] = [`${view.active}${view.species}`, view.hp];
    if (shown.foeWho !== view.foeSpecies) [shown.foeWho, shown.foeHp] = [view.foeSpecies, view.foeHp];
    const approach = (now: number, target: number, max: number) =>
      now < target ? Math.min(target, now + (max * delta) / DRAIN_MS) : Math.max(target, now - (max * delta) / DRAIN_MS);
    shown.hp = approach(shown.hp, view.hp, view.maxHp);
    shown.foeHp = approach(shown.foeHp, view.foeHp, view.foeMaxHp);
    return shown.hp !== before[0] || shown.foeHp !== before[1];
  }

  /** Sets the message pages without showing them yet. */
  private queue(events: BattleEvent[]): void {
    this.pages = events.flatMap((event) =>
      paginate(event.text.toUpperCase()).map((lines, i) => ({
        lines, event: i ? { ...event, sound: undefined, fx: undefined } : event,
      })),
    );
    this.mode = 'message';
  }

  /** Queues messages; each one carries the HP to display with it. */
  private show(events: BattleEvent[]): void {
    this.queue(events);
    this.startPage();
  }

  private startPage(): void {
    const { sound, fx } = this.pages[0]?.event ?? {};
    if (sound) SOUNDS[sound]();
    this.draw();
    if (fx) this.play(fx);
  }

  private nextPage(): void {
    playBlip();
    this.pages.shift();
    if (this.pages.length) this.startPage();
    else if (this.battle.learning.length) this.open('forget');
    else if (this.battle.outcome) this.leave();
    else this.open(this.battle.mustSwitch ? 'team' : 'main');
  }

  private open(mode: Mode): void {
    this.mode = mode;
    this.cursor = 0;
    this.draw();
  }

  private ownedItems(): string[] {
    return Object.keys(player.bag).filter((id) => player.bag[id] > 0);
  }

  /** All known moves, so spent ones stay visible; only the fallback once none can be used. */
  private menuMoves(): string[] {
    const mine = player.party[this.battle.active];
    const usable = usableMoves(mine);
    return usable[0] === FALLBACK_MOVE ? usable : mine.moves;
  }

  private options(): string[] {
    switch (this.mode) {
      case 'main':
        return ['FIGHT', 'ITEM', 'TEAM', 'RUN'];
      case 'moves':
        return this.menuMoves().map((id) => MOVES[id].name);
      case 'forget':
        return [...this.battle.learning[0].creature.moves.map((id) => MOVES[id].name), 'SKIP'];
      case 'items':
        return this.ownedItems().map((id) => `${ITEMS[id].name} X${player.bag[id]}`);
      default:
        return player.party.map(teamLine);
    }
  }

  private choose(): void {
    playBlip();
    const { cursor } = this;
    switch (this.mode) {
      case 'main':
        if (cursor === 0) this.open('moves');
        else if (cursor === 1) {
          if (this.ownedItems().length) this.open('items');
          else playBump();
        } else if (cursor === 2) this.open('team');
        else this.act({ kind: 'run' });
        break;
      case 'moves': {
        const move = this.menuMoves()[cursor];
        if (usableMoves(player.party[this.battle.active]).includes(move)) this.act({ kind: 'move', move });
        else playBump();
        break;
      }
      case 'items':
        this.item = this.ownedItems()[cursor];
        if (ITEMS[this.item].catchBonus) this.act({ kind: 'item', item: this.item, index: 0 });
        else this.open('target');
        break;
      case 'target':
        this.act({ kind: 'item', item: this.item, index: cursor });
        break;
      case 'forget': {
        const learning = this.battle.learning.shift()!;
        const said: string[] = [];
        resolveLearning(learning, cursor < learning.creature.moves.length ? cursor : null, (text) => said.push(text));
        this.show(said.map((text) => ({ ...snapshot(this.battle), text })));
        break;
      }
      case 'team':
        if (canSwitch(this.battle, cursor)) this.act({ kind: 'switch', index: cursor });
        else playBump();
        break;
    }
  }

  private act(action: Action): void {
    this.show(takeTurn(this.battle, action));
  }

  /** Creatures that changed species during the fight get an evolution scene before play goes on. */
  private leave(): void {
    const lost = this.battle.outcome === 'lost';
    if (lost) healParty(player.party);
    const next: [string, object] = lost
      ? ['world', { ...START, message: 'You hurry back to Mosswick, and your team recovers.' }]
      : this.battle.outcome === 'won' && this.battle.keeper?.badge ? ['ending', this.from] : ['world', this.from];
    const evolutions = player.party
      .filter((c) => this.startSpecies.has(c) && c.species !== this.startSpecies.get(c))
      .map((c) => ({ from: this.startSpecies.get(c)!, into: c.species }));
    if (evolutions.length) this.scene.start('evolve', { evolutions, next });
    else this.scene.start(...next);
  }

  // ---------- drawing ----------

  private label(x: number, y: number, value: string): Phaser.GameObjects.BitmapText {
    const text = this.add.bitmapText(x, y, FONT_KEY, value.toUpperCase());
    this.ui.add(text);
    return text;
  }

  /** A cream panel with a dark border. */
  private panel(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number): void {
    g.fillStyle(colour(0)).fillRect(x, y, w, h);
    g.fillStyle(colour(3)).fillRect(x + 1, y + 1, w - 2, h - 2);
    g.fillStyle(colour(2)).fillRect(x + 1, y + h - 3, w - 2, 2);
  }

  private bar(g: Phaser.GameObjects.Graphics, x: number, y: number, hp: number, maxHp: number): void {
    g.fillStyle(colour(0)).fillRect(x, y, 70, 6);
    g.fillStyle(COLOR.hp.back).fillRect(x + 1, y + 1, 68, 4);
    g.fillStyle(hpColor(hp, maxHp)).fillRect(x + 1, y + 1, Math.ceil((68 * hp) / maxHp), 4);
    g.fillStyle(0xffffff, 0.35).fillRect(x + 1, y + 1, Math.ceil((68 * hp) / maxHp), 1);
  }

  /** Name, level and HP bar for both sides. Cheap, so it can run every frame while a bar drains. */
  private drawHud(view: View): void {
    const { hud, hudText: t, shown } = this;
    hud.clear();
    this.panel(hud, 2, 2, 94, 26);
    this.bar(hud, 6, 18, shown.foeHp, view.foeMaxHp);
    this.panel(hud, 62, 58, 96, 36);
    this.bar(hud, 68, 74, shown.hp, view.maxHp);
    const set = (text: Phaser.GameObjects.BitmapText, x: number, y: number, value: string) =>
      text.setPosition(x, y).setText(value.toUpperCase());
    set(t.foeName, 6, 5, SPECIES[view.foeSpecies].name);
    set(t.foeLevel, 66, 5, `LV${view.foeLevel}`);
    set(t.name, 68, 61, SPECIES[view.species].name);
    set(t.level, 128, 61, `LV${view.level}`);
    set(t.hp, 68, 83, `${Math.round(shown.hp)}/${view.maxHp}`);
  }

  /** Keeps the two sprites in step with the message on screen. */
  private applyView(view: View): void {
    const set = (side: Side, key: string, visible: boolean) => {
      const sprite = this.sprites[side];
      if (sprite.texture.key !== key) {
        sprite.setTexture(key).setDisplaySize(SIZE, SIZE);
        if (visible) this.tweens.add({ targets: sprite, alpha: { from: 0, to: 1 }, duration: 260 });
      }
      if (!this.busy[side]) sprite.setVisible(visible);
    };
    set('foe', critterKey(view.foeSpecies), view.foeHp > 0 && !view.caught);
    set('mine', critterKey(view.species, 'back'), view.hp > 0);
  }

  /** Redraws the screen for the current mode; it only changes on button presses. */
  private draw(): void {
    this.ui.removeAll(true);
    const list = this.mode === 'team' || this.mode === 'target' || this.mode === 'forget';
    this.stage.setVisible(!list);
    const options = this.mode === 'message' ? [] : this.options();

    if (list) {
      this.drawList(options);
      return;
    }
    const view = this.view();
    this.applyView(view);
    this.drawHud(view);

    if (this.mode === 'moves') {
      const id = this.menuMoves()[this.cursor];
      const move = MOVES[id];
      const mine = player.party[this.battle.active];
      const g = this.add.graphics();
      this.panel(g, 62, 96, 96, 11);
      g.fillStyle(move.type ? TYPE_COLOR[move.type].base : COLOR.stone).fillRect(65, 99, 5, 5);
      this.ui.add(g);
      this.label(73, 98, `${move.type ?? '--'} ${move.power} ${move.uses ? `${mine.uses[id]}/${move.uses}` : '-'}`);
    }

    this.ui.add(drawBox(this));
    if (this.mode === 'message') {
      this.pages[0]?.lines.forEach((line, i) => this.label(8, 112 + i * 12, line));
      return;
    }
    // Two columns inside the box (inner edge 158px); with the cursor, move names are 13 characters wide.
    const g = this.add.graphics();
    this.ui.add(g);
    options.forEach((_, i) => {
      if (i === this.cursor) g.fillStyle(colour(2)).fillRect((i % 2 ? 81 : 3) - 1, 112 + Math.floor(i / 2) * 14 - 2, 77, 12);
    });
    options.forEach((option, i) => {
      this.label(i % 2 ? 81 : 3, 112 + Math.floor(i / 2) * 14, `${i === this.cursor ? '>' : ' '}${option}`);
    });
  }

  /** The team, target and forget screens fill the whole screen. */
  private drawList(options: string[]): void {
    const g = this.add.graphics();
    g.fillStyle(colour(3)).fillRect(0, 0, 160, 144);
    g.fillStyle(colour(2)).fillRect(0, 0, 160, 26);
    g.fillStyle(colour(0)).fillRect(0, 26, 160, 1);
    this.ui.add(g);

    if (this.mode === 'forget') {
      const { creature, move } = this.battle.learning[0];
      const type = MOVES[move].type;
      const chip = this.add.graphics();
      chip.fillStyle(type ? TYPE_COLOR[type].base : COLOR.stone).fillRect(8, 19, 5, 5);
      this.ui.add(chip);
      this.label(8, 4, `${SPECIES[creature.species].name} WANTS`);
      this.label(16, 18, `${MOVES[move].name} ${type ?? '--'} ${MOVES[move].power}`);
      this.label(8, 32, 'FORGET WHICH MOVE?');
      this.listRows(options, 50);
      return;
    }
    this.label(8, 10, this.mode === 'team' ? 'SEND OUT WHO?' : 'USE IT ON WHO?');
    this.listRows(options, 34);
    if (!this.battle.mustSwitch) this.label(8, 132, 'X OR B: BACK');
  }

  private listRows(options: string[], top: number): void {
    const band = this.add.graphics();
    this.ui.add(band);
    options.forEach((option, i) => {
      if (i === this.cursor) band.fillStyle(colour(2)).fillRect(4, top + i * 14 - 3, 152, 13);
      this.label(8, top + i * 14, `${i === this.cursor ? '>' : ' '}${option}`);
    });
  }

  // ---------- animation ----------

  private play(fx: Fx): void {
    switch (fx.kind) {
      case 'attack':
        this.attackFx(fx);
        break;
      case 'faint':
        this.faintFx(fx.byFoe ? 'foe' : 'mine');
        break;
      case 'heal':
        this.sparkles(CENTER('mine'), COLOR.hp.good, 10, -1);
        break;
      case 'snare':
        this.throwBall();
        break;
      case 'caught':
        this.sparkles(CENTER('foe'), COLOR.gold, 14, 0);
        break;
    }
  }

  private particle(x: number, y: number, w: number, h: number, color: Rgb): Phaser.GameObjects.Rectangle {
    const dot = this.add.rectangle(x, y, w, h, color);
    this.fxLayer.add(dot);
    return dot;
  }

  /** Small squares that drift away and fade. `rise` is -1 up, 1 down, 0 outward in all directions. */
  private sparkles(at: { x: number; y: number }, color: Rgb, count: number, rise: number): void {
    for (let i = 0; i < count; i++) {
      const dot = this.particle(at.x + random(-14, 14), at.y + random(-8, 14), 2, 2, i % 3 ? color : 0xffffff);
      const angle = random(0, Math.PI * 2);
      this.tweens.add({
        targets: dot,
        x: dot.x + (rise === 0 ? Math.cos(angle) * 22 : random(-6, 6)),
        y: dot.y + (rise === 0 ? Math.sin(angle) * 22 : rise * random(14, 28)),
        alpha: 0,
        duration: random(420, 700),
        onComplete: () => dot.destroy(),
      });
    }
  }

  private throwBall(): void {
    const from = CENTER('mine');
    const to = CENTER('foe');
    const ball = this.add.circle(from.x, from.y, 4, COLOR.gold).setStrokeStyle(1, COLOR.ink);
    this.fxLayer.add(ball);
    this.tweens.add({ targets: ball, x: to.x, duration: 380, onComplete: () => ball.destroy() });
    this.tweens.add({ targets: ball, y: { from: from.y, to: from.y - 34 }, duration: 190, yoyo: true, ease: 'Sine.easeOut' });
  }

  private attackFx(fx: Extract<Fx, { kind: 'attack' }>): void {
    const [from, to] = fx.byFoe ? ([CENTER('foe'), CENTER('mine')] as const) : ([CENTER('mine'), CENTER('foe')] as const);
    const attacker = this.sprites[fx.byFoe ? 'foe' : 'mine'];
    const target = this.sprites[fx.byFoe ? 'mine' : 'foe'];
    const tone = fx.type ? TYPE_COLOR[fx.type] : { base: COLOR.white, light: COLOR.white, dark: COLOR.stone };
    const reach = Math.sign(to.x - from.x) * 10;

    this.tweens.add({ targets: attacker, x: attacker.x + reach, duration: 90, yoyo: true, ease: 'Sine.easeOut' });
    const shot = this.add.circle(from.x, from.y, 4, tone.base).setStrokeStyle(1, tone.light);
    this.fxLayer.add(shot);
    this.tweens.add({
      targets: shot,
      x: fx.miss ? to.x + reach * 4 : to.x,
      y: fx.miss ? to.y - 18 : to.y,
      alpha: fx.miss ? 0.2 : 1,
      duration: 230,
      delay: 70,
      onComplete: () => {
        shot.destroy();
        if (fx.miss) this.tweens.add({ targets: target, y: target.y - 8, duration: 110, yoyo: true });
        else this.impact(fx, to, target, tone);
      },
    });
  }

  /** The burst when a move lands: type-shaped particles, a flash and a shake on the target. */
  private impact(
    fx: Extract<Fx, { kind: 'attack' }>, at: { x: number; y: number }, target: Phaser.GameObjects.Image,
    tone: { base: Rgb; light: Rgb; dark: Rgb },
  ): void {
    const count = Math.max(6, 10 + (fx.crit ? 8 : 0) + (fx.effect > 1 ? 4 : 0) - (fx.effect < 1 ? 4 : 0));
    for (let i = 0; i < count; i++) {
      const color = [tone.base, tone.light, tone.dark][i % 3];
      const angle = (i / count) * Math.PI * 2;
      let dot: Phaser.GameObjects.Rectangle;
      let dx = Math.cos(angle) * random(14, 26);
      let dy = Math.sin(angle) * random(14, 26);
      switch (fx.type) {
        case 'ember': // flames rise
          dot = this.particle(at.x + random(-8, 8), at.y + random(-4, 10), 3, 3, color);
          dx = random(-10, 10);
          dy = -random(16, 34);
          break;
        case 'brine': // droplets fly out and fall
          dot = this.particle(at.x, at.y, 3, 3, color);
          dy = Math.abs(dy) * 0.6 + 10;
          break;
        case 'moss': // leaves spin outward
          dot = this.particle(at.x, at.y, 4, 2, color);
          dot.setAngle(random(0, 180));
          this.tweens.add({ targets: dot, angle: dot.angle + 240, duration: 480 });
          break;
        case 'gale': // streaks sweep sideways
          dot = this.particle(at.x - 10, at.y + random(-14, 14), 9, 2, color);
          dx = random(18, 34) * (i % 2 ? 1 : -1);
          dy = random(-3, 3);
          break;
        default:
          dot = this.particle(at.x, at.y, 2, 2, color);
      }
      this.tweens.add({ targets: dot, x: dot.x + dx, y: dot.y + dy, alpha: 0, duration: random(380, 560), onComplete: () => dot.destroy() });
    }
    if (fx.effect > 1) {
      const ring = this.add.circle(at.x, at.y, 6).setStrokeStyle(2, tone.light);
      this.fxLayer.add(ring);
      this.tweens.add({ targets: ring, scale: 4, alpha: 0, duration: 380, onComplete: () => ring.destroy() });
    }
    if (fx.crit) this.cameras.main.shake(160, 0.012);
    this.hitFlash(target);
  }

  /** The target blinks white and shakes. */
  private hitFlash(sprite: Phaser.GameObjects.Image): void {
    const x = sprite.x;
    const white = () => sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    const normal = () => sprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    white();
    this.tweens.add({ targets: sprite, x: { from: x - 3, to: x + 3 }, duration: 45, repeat: 3, yoyo: true, onComplete: () => sprite.setX(x) });
    this.time.delayedCall(110, normal);
    this.time.delayedCall(200, white);
    this.time.delayedCall(280, normal);
  }

  /** The knocked out creature sinks and fades; applyView keeps it visible until this is over. */
  private faintFx(side: Side): void {
    const sprite = this.sprites[side];
    const home = HOME[side];
    this.busy[side] = true;
    sprite.setVisible(true).setAlpha(1).setPosition(home.x, home.y);
    this.tweens.add({
      targets: sprite,
      y: home.y + 22,
      alpha: 0,
      duration: 520,
      ease: 'Quad.easeIn',
      onComplete: () => {
        this.busy[side] = false;
        sprite.setPosition(home.x, home.y).setAlpha(1);
        this.applyView(this.view());
      },
    });
  }
}
