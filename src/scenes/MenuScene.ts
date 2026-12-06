import * as Phaser from 'phaser';
import { playBlip, playBump } from '../audio/sound';
import { input } from '../input';
import { teamLine } from '../logic/battle';
import { deposit, makeLead, PARTY_SIZE, withdraw } from '../logic/collection';
import { ITEMS, player, SPECIES, xpAt } from '../logic/creature';
import { moveCursor } from '../logic/menu';
import { browserStore, saveGame } from '../logic/save';
import { paginate, type Location } from '../logic/world';
import { TYPE_COLOR } from '../art/palette';
import { critterKey } from './art';
import { write } from './text';

type Mode = 'main' | 'team' | 'bag' | 'deposit' | 'withdraw' | 'guide' | 'entry' | 'save';

const MAIN: [Mode, string][] = [
  ['team', 'TEAM'], ['bag', 'BAG'], ['deposit', 'DEPOSIT'], ['withdraw', 'WITHDRAW'], ['guide', 'FIELD GUIDE'], ['save', 'SAVE'],
];
const TITLES: Record<Mode, string> = {
  main: 'MENU', team: 'YOUR TEAM', bag: 'BAG', save: 'SAVE', deposit: 'LEAVE WHO IN STORAGE?', withdraw: 'TAKE WHO ALONG?',
  guide: 'FIELD GUIDE', entry: 'FIELD GUIDE',
};
const ROWS = 8; // list rows that fit between the title and the footer

/** The overworld menu: team order, storage and the Field Guide. */
export class MenuScene extends Phaser.Scene {
  private from!: Location;
  private mode: Mode = 'main';
  private cursor = 0;
  private note = ''; // result of the last save

  constructor() {
    super('menu');
  }

  create(from: Location): void {
    this.from = from;
    this.note = '';
    this.open('main');
  }

  update(): void {
    const direction = input.takePressed('up') ? 'up' : input.takePressed('down') ? 'down' : null;
    const confirm = input.takePressed('confirm');
    const cancel = input.takePressed('cancel');

    if (cancel) {
      playBlip();
      if (this.mode === 'main') this.scene.start('world', this.from);
      else if (this.mode === 'entry') {
        this.mode = 'guide';
        this.draw();
      } else this.open('main', MAIN.findIndex(([mode]) => mode === this.mode));
    } else if (direction && this.mode !== 'entry') {
      this.cursor = moveCursor(this.cursor, direction, this.options().length, 1);
      this.draw();
    } else if (confirm) this.choose();
  }

  private open(mode: Mode, cursor = 0): void {
    this.mode = mode;
    this.cursor = cursor;
    this.draw();
  }

  private options(): string[] {
    switch (this.mode) {
      case 'main':
        return MAIN.map(([, label]) => label);
      case 'team':
      case 'deposit':
        return player.party.map(teamLine);
      case 'withdraw':
        return player.storage.map(teamLine);
      case 'bag':
        return Object.keys(player.bag).filter((id) => player.bag[id] > 0).map((id) => `${ITEMS[id].name} X${player.bag[id]}`);
      case 'guide':
        return Object.entries(SPECIES).map(([id, { name }], i) => {
          const status = player.caught.includes(id) ? 'CAUGHT' : player.seen.includes(id) ? 'SEEN' : '';
          return `${i + 1} ${(status ? name : '-----').padEnd(10)}${status}`;
        });
      default:
        return [];
    }
  }

  private choose(): void {
    const { cursor } = this;
    let ok = true;
    switch (this.mode) {
      case 'main':
        if (MAIN[cursor][0] === 'save') {
          ok = saveGame(browserStore(), player, this.from);
          this.note = ok ? 'GAME SAVED.' : 'COULD NOT SAVE.';
        } else this.open(MAIN[cursor][0]);
        break;
      case 'bag':
        ok = false; // tonics are used in battle
        break;
      case 'team':
        makeLead(player, cursor);
        this.cursor = 0;
        break;
      case 'deposit':
        ok = deposit(player, cursor);
        break;
      case 'withdraw':
        ok = withdraw(player, cursor);
        break;
      case 'guide':
        ok = player.seen.includes(Object.keys(SPECIES)[cursor]);
        if (ok) this.mode = 'entry';
        break;
      case 'entry':
        return;
    }
    if (ok) playBlip();
    else playBump();
    // A list can shrink under the cursor; the entry page has no list and keeps it.
    if (this.mode !== 'entry') this.cursor = Math.max(0, Math.min(this.cursor, this.options().length - 1));
    this.draw();
  }

  private draw(): void {
    this.children.removeAll(true);
    write(this, 8, 4, TITLES[this.mode]);
    write(this, 8, 134, 'X OR B: BACK');
    if (this.mode === 'entry') {
      this.drawEntry();
      return;
    }

    const options = this.options();
    const first = Math.max(0, Math.min(this.cursor - 3, options.length - ROWS));
    options.slice(first, first + ROWS).forEach((option, i) => {
      write(this, 2, 20 + i * 12, `${first + i === this.cursor ? '>' : ' '}${option}`);
    });

    if (this.mode === 'main') {
      write(this, 8, 110, `COINS ${player.money}  BADGE ${player.badge ? 'GALE' : 'NONE'}`);
      write(this, 8, 122, this.note);
    } else if (this.mode === 'bag') {
      if (!options.length) write(this, 8, 20, 'YOUR BAG IS EMPTY.');
    } else if (this.mode === 'team') {
      const lead = player.party[this.cursor];
      write(this, 8, 110, `NEXT LEVEL IN ${xpAt(lead.level + 1) - lead.xp} XP`);
      write(this, 8, 122, 'Z OR A: SEND FIRST');
    } else if (this.mode === 'deposit' || this.mode === 'withdraw') {
      if (!options.length) write(this, 8, 20, 'STORAGE IS EMPTY.');
      write(this, 8, 122, `TEAM ${player.party.length}/${PARTY_SIZE}  STORED ${player.storage.length}`);
    } else if (this.mode === 'guide') {
      write(this, 8, 122, `SEEN ${player.seen.length}  CAUGHT ${player.caught.length}`);
    }
  }

  private drawEntry(): void {
    const id = Object.keys(SPECIES)[this.cursor];
    const { name, type, entry } = SPECIES[id];
    const g = this.add.graphics();
    g.fillStyle(TYPE_COLOR[type].light, 0.6).fillRoundedRect(6, 18, 52, 52, 4);
    g.fillStyle(TYPE_COLOR[type].base).fillRect(66, 40, 6 * type.length + 6, 10);
    this.add.image(8, 20, critterKey(id)).setOrigin(0).setDisplaySize(48, 48);
    write(this, 66, 28, name);
    write(this, 68, 41, type);
    const text = player.caught.includes(id) ? entry : 'Catch one to learn more.';
    paginate(text.toUpperCase(), 24, 4)[0].forEach((line, i) => write(this, 8, 80 + i * 12, line));
  }
}
