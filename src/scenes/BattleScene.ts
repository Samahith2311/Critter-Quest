import * as Phaser from 'phaser';
import { playBlip, playBump, playFaint, playHeal, playHit } from '../audio/sound';
import { input, type Direction } from '../input';
import { resolveLearning } from '../logic/collection';
import {
  canSwitch, nameOf, snapshot, startBattle, takeTurn, teamLine, type Action, type Battle, type BattleEvent, type KeeperSide,
} from '../logic/battle';
import { FALLBACK_MOVE, healParty, ITEMS, MOVES, player, SPECIES, usableMoves, type Creature } from '../logic/creature';
import { moveCursor } from '../logic/menu';
import { paginate, START, type Location } from '../logic/world';
import { colour, drawBox } from './dialog';
import { write } from './text';

export interface BattleData { foe: Creature; from: Location; keeper?: KeeperSide }

type Mode = 'message' | 'main' | 'moves' | 'items' | 'team' | 'target' | 'forget';
type Page = { lines: string[]; event: BattleEvent };

const SOUNDS = { hit: playHit, faint: playFaint, heal: playHeal };
const DIRECTIONS: Direction[] = ['up', 'down', 'left', 'right'];
const DRAIN_MS = 600; // a full bar empties in this long

export class BattleScene extends Phaser.Scene {
  private battle!: Battle;
  private from!: Location;
  private pages: Page[] = [];
  private mode: Mode = 'message';
  private cursor = 0;
  private item = ''; // chosen item while picking its target
  private shown = { who: '', hp: 0, foeWho: '', foeHp: 0 }; // the bar values on screen, catching up with the real ones

  constructor() {
    super('battle');
  }

  create({ foe, from, keeper }: BattleData): void {
    this.from = from;
    this.battle = startBattle(player, foe, keeper);
    const view = snapshot(this.battle);
    this.shown = { who: `${view.active}${view.species}`, hp: view.hp, foeWho: `${view.foeSpecies}`, foeHp: view.foeHp };
    this.show([
      { ...view, text: keeper ? `${keeper.name} wants a battle!` : `A wild ${nameOf(foe)} leaps out!` },
      ...(keeper ? [{ ...view, text: `${keeper.name} sends out ${nameOf(foe)}!` }] : []),
      { ...view, text: `${nameOf(player.party[view.active])} steps up!` },
    ]);
  }

  update(_time: number, delta: number): void {
    if (this.drainBars(Math.min(delta, 50))) this.draw();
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

  /** Moves the shown HP toward the page's HP; a different creature appears at once. Returns true if it moved. */
  private drainBars(delta: number): boolean {
    const view = this.pages[0]?.event ?? snapshot(this.battle);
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

  /** Queues messages; each one carries the HP to display with it. */
  private show(events: BattleEvent[]): void {
    this.pages = events.flatMap((event) =>
      paginate(event.text.toUpperCase()).map((lines, i) => ({ lines, event: i ? { ...event, sound: undefined } : event })),
    );
    this.mode = 'message';
    this.startPage();
  }

  private startPage(): void {
    const sound = this.pages[0]?.event.sound;
    if (sound) SOUNDS[sound]();
    this.draw();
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

  private leave(): void {
    if (this.battle.outcome === 'lost') {
      healParty(player.party);
      this.scene.start('world', { ...START, message: 'You hurry back to Mosswick, and your team recovers.' });
    } else if (this.battle.outcome === 'won' && this.battle.keeper?.badge) {
      this.scene.start('ending', this.from);
    } else {
      this.scene.start('world', this.from);
    }
  }

  private text(x: number, y: number, value: string): void {
    write(this, x, y, value);
  }

  /** Name, level and HP bar. */
  private status(x: number, y: number, species: string, level: number, hp: number, maxHp: number): void {
    this.text(x, y, SPECIES[species].name);
    this.text(x, y + 10, `LV${level}`);
    const bar = this.add.graphics();
    bar.fillStyle(colour(0)).fillRect(x, y + 20, 66, 5);
    bar.fillStyle(colour(3)).fillRect(x + 1, y + 21, 64, 3);
    bar.fillStyle(colour(1)).fillRect(x + 1, y + 21, Math.ceil((64 * hp) / maxHp), 3);
  }

  /** Redraws the whole screen; it only changes on button presses. */
  private draw(): void {
    this.children.removeAll(true);
    const options = this.mode === 'message' ? [] : this.options();

    if (this.mode === 'forget') {
      const { creature, move } = this.battle.learning[0];
      this.text(8, 8, `${SPECIES[creature.species].name} WANTS`);
      this.text(8, 18, `${MOVES[move].name} ${MOVES[move].type ?? '--'} ${MOVES[move].power}`);
      this.text(8, 28, 'FORGET WHICH MOVE?');
      options.forEach((option, i) => this.text(8, 46 + i * 14, `${i === this.cursor ? '>' : ' '}${option}`));
      return;
    }
    if (this.mode === 'team' || this.mode === 'target') {
      this.text(8, 8, this.mode === 'team' ? 'SEND OUT WHO?' : 'USE IT ON WHO?');
      options.forEach((option, i) => this.text(8, 28 + i * 14, `${i === this.cursor ? '>' : ' '}${option}`));
      if (!this.battle.mustSwitch) this.text(8, 132, 'X OR B: BACK');
      return;
    }

    const view = this.pages[0]?.event ?? snapshot(this.battle);
    const mine = player.party[view.active];

    this.status(4, 4, view.foeSpecies, view.foeLevel, this.shown.foeHp, view.foeMaxHp);
    if (view.foeHp > 0 && !view.caught) this.add.image(104, 2, `critter-${view.foeSpecies}`).setOrigin(0).setScale(3);
    if (view.hp > 0) this.add.image(8, 54, `critter-${view.species}`).setOrigin(0).setScale(3);
    this.status(86, 56, view.species, view.level, this.shown.hp, view.maxHp);
    this.text(86, 83, `${Math.round(this.shown.hp)}/${view.maxHp}`);

    if (this.mode === 'moves') {
      const id = this.menuMoves()[this.cursor];
      const move = MOVES[id];
      this.text(62, 92, `${move.type ?? '--'} ${move.power}`);
      this.text(62, 100, `USES ${move.uses ? `${mine.uses[id]}/${move.uses}` : '-'}`);
    }

    drawBox(this);
    if (this.mode === 'message') {
      this.pages[0]?.lines.forEach((line, i) => this.text(8, 112 + i * 12, line));
      return;
    }
    // Two columns inside the box (inner edge 158px); with the cursor, move names are 13 characters wide.
    options.forEach((option, i) => {
      this.text(i % 2 ? 81 : 3, 112 + Math.floor(i / 2) * 14, `${i === this.cursor ? '>' : ' '}${option}`);
    });
  }
}
