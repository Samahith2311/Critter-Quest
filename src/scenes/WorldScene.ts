import * as Phaser from 'phaser';
import { PALETTE } from '../art/palette';
import { createSprite, drawGrid } from '../art/sprites';
import { PEOPLE, TILES } from '../art/tiles';
import { playBlip, playBump, playDoor, playEncounter, playHeal } from '../audio/sound';
import { input, type Direction } from '../input';
import { keeperTeam } from '../logic/battle';
import { healParty, pickWild, player } from '../logic/creature';
import {
  canWalk, MAPS, npcAt, signAt, START, startsEncounter, STEP, warpAt, type GameMap, type Location, type Npc, type Warp,
} from '../logic/world';
import { GAME_HEIGHT, GAME_WIDTH } from '../screen';
import type { BattleData } from './BattleScene';
import { Dialog } from './dialog';

const TILE = 16;
const STEP_MS = 180;
const BUMP_MS = 350;
const OPPOSITE: Record<Direction, Direction> = { up: 'down', down: 'up', left: 'right', right: 'left' };

/** Townsfolk reuse the hero art with the two middle shades swapped. */
const swapShades = (rows: string[]) => rows.map((row) => row.replace(/[12]/g, (shade) => (shade === '1' ? '2' : '1')));

const art = (facing: Direction) => (facing === 'left' || facing === 'right' ? 'side' : facing);

export class WorldScene extends Phaser.Scene {
  private location!: Location;
  private map!: GameMap;
  private player!: Phaser.GameObjects.Image;
  private people: Phaser.GameObjects.Image[] = [];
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

    for (const [name, rows] of Object.entries(PEOPLE)) {
      createSprite(this, `hero-${name}`, rows);
      createSprite(this, `folk-${name}`, swapShades(rows));
    }
    this.add.image(0, 0, this.drawMap()).setOrigin(0);
    this.people = this.map.npcs.map((npc) => {
      const image = this.add.image(npc.x * TILE, npc.y * TILE, `folk-${art(npc.facing)}-0`).setOrigin(0);
      return image.setFlipX(npc.facing === 'right');
    });
    this.player = this.add.image(0, 0, 'hero-down-0').setOrigin(0);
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
      this.people[this.map.npcs.indexOf(npc)].setTexture(`folk-${art(facing)}-0`).setFlipX(facing === 'right');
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
    this.player.setTexture(`hero-${art(facing)}-${stride ? 1 : 0}`).setFlipX(mirror);
  }

  /** Bakes the whole map into one texture. */
  private drawMap(): string {
    const key = `map-${this.location.map}`;
    if (this.textures.exists(key)) return key;
    const { rows } = this.map;
    const texture = this.textures.createCanvas(key, rows[0].length * TILE, rows.length * TILE)!;
    rows.forEach((row, y) => {
      [...row].forEach((tile, x) => {
        const grid = TILES[tile];
        for (let top = 0; top < TILE; top += grid.length) {
          for (let left = 0; left < TILE; left += grid.length) {
            drawGrid(texture.context, grid, x * TILE + left, y * TILE + top);
          }
        }
      });
    });
    texture.refresh();
    return key;
  }
}
