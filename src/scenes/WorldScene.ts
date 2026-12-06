import * as Phaser from 'phaser';
import { PALETTE } from '../art/palette';
import { paintPixels } from '../art/canvas';
import { drawPerson, drawTile, OUTFITS, themeFor, TILE_SIZE, type PersonFrame } from '../art/tiles';
import { playBlip, playBump, playDoor, playEncounter, playHeal } from '../audio/sound';
import { input, type Direction } from '../input';
import { keeperTeam } from '../logic/battle';
import { healParty, pickWild, player } from '../logic/creature';
import {
  canWalk, MAPS, npcAt, signAt, START, startsEncounter, STEP, warpAt, type GameMap, type Location, type Npc, type Warp,
} from '../logic/world';
import { GAME_HEIGHT, GAME_WIDTH } from '../screen';
import type { BattleData } from './BattleScene';
import { pixelTexture } from './art';
import { Dialog } from './dialog';

const TILE = TILE_SIZE;
const STEP_MS = 180;
const BUMP_MS = 350;
const OPPOSITE: Record<Direction, Direction> = { up: 'down', down: 'up', left: 'right', right: 'left' };

const FRAMES: PersonFrame[] = ['down-0', 'down-1', 'up-0', 'up-1', 'side-0', 'side-1'];

/** Who a person looks like: the hero, a nurse, a clerk, Keepers, or one of two villager outfits. */
function outfitOf(npc: Npc, index: number): keyof typeof OUTFITS {
  if (npc.role === 'nurse') return 'nurse';
  if (npc.role === 'clerk') return 'clerk';
  if (npc.keeper) return npc.keeper.badge ? 'leader' : 'keeper';
  return index % 2 ? 'villagerAlt' : 'villager';
}

const art = (facing: Direction) => (facing === 'left' || facing === 'right' ? 'side' : facing);

export class WorldScene extends Phaser.Scene {
  private location!: Location;
  private map!: GameMap;
  private player!: Phaser.GameObjects.Image;
  private people: Phaser.GameObjects.Image[] = [];
  private outfits: (keyof typeof OUTFITS)[] = [];
  private dialog!: Dialog;
  private afterDialog?: () => void; // what the person we talked to does once the text is read
  private cover!: Phaser.GameObjects.Rectangle;
  private busy = false; // warping or starting an encounter
  private walking = false;
  private progress = 0; // ms into the current step
  private steps = 0;
  private bumpWait = 0;

  constructor() {
    super('world');
  }

  create(data: Partial<Location> & { message?: string }): void {
    const { message, ...location } = data;
    this.location = { ...(location.map ? (location as Location) : START) };
    this.map = MAPS[this.location.map];
    this.busy = false;
    this.walking = false;
    this.progress = 0;
    this.bumpWait = 0;
    this.afterDialog = undefined;

    this.outfits = this.map.npcs.map(outfitOf);
    for (const outfit of new Set<keyof typeof OUTFITS>(['hero', ...this.outfits])) {
      for (const frame of FRAMES) pixelTexture(this, `person-${outfit}-${frame}`, drawPerson(frame, OUTFITS[outfit]));
    }
    this.add.image(0, 0, this.drawMap()).setOrigin(0);
    this.people = this.map.npcs.map((npc, i) => {
      const image = this.add.image(npc.x * TILE, npc.y * TILE, `person-${this.outfits[i]}-${art(npc.facing)}-0`).setOrigin(0);
      return image.setFlipX(npc.facing === 'right');
    });
    this.player = this.add.image(0, 0, 'person-hero-down-0').setOrigin(0);
    this.place();

    this.cameras.main
      .setBounds(0, 0, this.map.rows[0].length * TILE, this.map.rows.length * TILE)
      .startFollow(this.player, true, 1, 1, -TILE / 2, -TILE / 2);

    this.dialog = new Dialog(this);
    if (message) this.dialog.show(message);
    this.cover = this.add
      .rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, Number.parseInt(PALETTE[0].slice(1), 16))
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(20)
      .setVisible(false);
  }

  update(_time: number, delta: number): void {
    if (this.busy) return;
    if (this.dialog.open) {
      const confirm = input.takePressed('confirm');
      const cancel = input.takePressed('cancel');
      if (confirm || cancel) {
        playBlip();
        this.dialog.advance();
        if (!this.dialog.open && this.afterDialog) {
          const next = this.afterDialog;
          this.afterDialog = undefined;
          next();
        }
      }
      return;
    }

    const elapsed = Math.min(delta, 50); // no jumps after the tab was hidden
    this.bumpWait -= elapsed;
    if (this.walking) this.walk(elapsed);
    else if (input.takePressed('confirm')) this.interact();
    else if (input.takePressed('cancel')) this.openMenu();
    else this.tryStep();
    this.place();
  }

  private openMenu(): void {
    this.busy = true;
    playBlip();
    this.scene.start('menu', { ...this.location });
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
    if (warp) this.enter(warp);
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
    if (npc) {
      const facing = OPPOSITE[this.location.facing];
      const i = this.map.npcs.indexOf(npc);
      this.people[i].setTexture(`person-${this.outfits[i]}-${art(facing)}-0`).setFlipX(facing === 'right');
    }
    const found = npc ?? signAt(this.map, x, y);
    if (!found) return;
    playBlip();
    const keeper = npc?.keeper;
    this.dialog.show(keeper && player.beaten.includes(keeper.id) ? keeper.after : found.text);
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
        this.dialog.show('Your team is fully restored!');
      };
    }
    if (role === 'clerk') return () => this.scene.start('shop', { ...this.location });
  }

  private enter(warp: Warp): void {
    this.busy = true;
    this.place();
    playDoor();
    this.cover.setVisible(true);
    const next: Location = { map: warp.to, x: warp.tx, y: warp.ty, facing: warp.facing };
    this.time.delayedCall(180, () => this.scene.restart(next));
  }

  private encounter(): void {
    this.startBattle({ foe: pickWild(this.map.wild!), from: { ...this.location } });
  }

  private startBattle(battle: BattleData): void {
    this.busy = true;
    this.place();
    playEncounter();
    this.time.addEvent({ delay: 100, repeat: 5, callback: () => this.cover.setVisible(!this.cover.visible) });
    this.time.delayedCall(700, () => this.scene.start('battle', battle));
  }

  private place(): void {
    const { x, y, facing } = this.location;
    const offset = this.walking ? Math.floor((TILE * this.progress) / STEP_MS) : 0;
    this.player.setPosition(x * TILE + STEP[facing].x * offset, y * TILE + STEP[facing].y * offset);
    const stride = this.walking && this.progress < STEP_MS / 2;
    // Walking up or down mirrors every other stride so the legs alternate.
    const mirror = facing === 'right' || (stride && art(facing) !== 'side' && this.steps % 2 === 0);
    this.player.setTexture(`person-hero-${art(facing)}-${stride ? 1 : 0}`).setFlipX(mirror);
  }

  /** Bakes the whole map into one texture. */
  private drawMap(): string {
    const key = `map-${this.location.map}`;
    if (this.textures.exists(key)) return key;
    const { rows } = this.map;
    const theme = themeFor(this.location.map);
    const texture = this.textures.createCanvas(key, rows[0].length * TILE, rows.length * TILE)!;
    rows.forEach((row, y) => {
      [...row].forEach((tile, x) => paintPixels(texture.context, drawTile(tile, theme, x * 3 + y * 5), x * TILE, y * TILE));
    });
    texture.refresh();
    return key;
  }
}
