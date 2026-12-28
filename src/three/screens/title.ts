import { playConfirm, playCry, playMusic } from '../../audio/sound';
import { chooseStarter, STARTERS } from '../../logic/collection';
import { player, resetPlayer, SPECIES } from '../../logic/creature';
import { newsFor } from '../../logic/news';
import { browserStore, canSave, loadGame, readSave } from '../../logic/save';
import { START } from '../../logic/world';
import { GAME_TITLE } from '../../title';
import type { ShowOptions } from '../showcase';
import { themeFor } from '../themes';
import type { Host } from './manager';
import { SettingsScreen } from './settings';
import { button, el, meter, Nav, type Screen, typeChip } from './ui';

const STAGE: ShowOptions = { backdrop: 'garden', layout: 'row', slots: STARTERS.map((species) => ({ species })), selected: -1, shift: { x: 0, y: 0.03 } };

/** The first screen: the name over a meadow with the three starters, then Continue / New Game / Settings. */
export class TitleScreen implements Screen {
  readonly root = el('div', 's-screen s-title');
  private readonly nav: Nav;

  constructor(private readonly host: Host) {
    host.screens.stage(STAGE);
    this.root.append(el('h1', 's-logo', GAME_TITLE), el('p', 's-tagline', 'Catch critters. Cross two towns. Win both badges.'));

    const saved = readSave(browserStore());
    const items: { label: string; sub?: string; run: () => void }[] = [];
    if (saved) {
      const lead = saved.player.party[0];
      items.push({
        label: 'Continue',
        sub: `${SPECIES[lead.species].name} Lv ${lead.level} · ${themeFor(saved.where.map).title} · ${saved.player.caught.length} caught`,
        run: () => this.continueGame(),
      });
    }
    items.push({ label: 'New Game', run: () => this.newGame() });
    items.push({ label: 'Settings', run: () => host.screens.show(new SettingsScreen(() => host.screens.show(new TitleScreen(host)))) });

    const menu = el('div', 's-menu s-panel');
    const buttons = items.map((item) => {
      const b = button('', 's-btn s-big');
      b.append(el('span', 's-label', item.label));
      if (item.sub) b.append(el('span', 's-sub', item.sub));
      menu.append(b);
      return b;
    });
    this.root.append(menu, el('p', 's-hint', 'Arrows to move · Enter to choose · or click'));
    if (!canSave(browserStore())) {
      this.root.append(el('p', 's-warning', 'Saving is unavailable in this browser, so progress lasts until you close the page.'));
    }
    this.nav = new Nav({ onPick: (i) => items[i].run() });
    this.nav.set(buttons, 0);
    playMusic('title');
  }

  update(): void {
    this.nav.poll();
  }

  private continueGame(): void {
    const where = loadGame(browserStore(), player);
    playConfirm();
    if (!where) return this.newGame(); // the save went bad after the title was drawn
    const message = newsFor(player);
    this.host.enterWorld(message ? { ...where, message } : where);
  }

  private newGame(): void {
    playConfirm();
    resetPlayer();
    this.host.screens.show(new StarterScreen(this.host));
  }
}

const STATS: [string, 'hp' | 'atk' | 'def' | 'spd'][] = [['HP', 'hp'], ['Attack', 'atk'], ['Defence', 'def'], ['Speed', 'spd']];

/** Pick one of the three starters from the 3D row; a yes/no asks before it is final. */
export class StarterScreen implements Screen {
  readonly root = el('div', 's-screen s-starter');
  private readonly nav: Nav;
  private ask?: { root: HTMLElement; nav: Nav };

  constructor(private readonly host: Host) {
    host.screens.stage({ ...STAGE, selected: 0, shift: { x: 0, y: 0.12 } });
    this.root.append(el('h2', 's-heading', 'Choose your first critter'));

    const cards = el('div', 's-cards');
    const blurb = el('p', 's-blurb');
    const buttons = STARTERS.map((id) => {
      const species = SPECIES[id];
      const card = button('', 's-btn s-card');
      card.append(el('span', 's-label', species.name), typeChip(species.type));
      for (const [label, key] of STATS) {
        const row = el('span', 's-stat');
        row.append(el('span', '', label), meter(species.base[key] / 100, 'linear-gradient(#ffe27a, #f0b92a)'));
        card.append(row);
      }
      cards.append(card);
      return card;
    });
    this.nav = new Nav({
      columns: 3,
      onPick: (i) => this.confirm(i),
      onMove: (i) => {
        host.screens.showcase.select(i);
        playCry(STARTERS[i]);
        blurb.textContent = SPECIES[STARTERS[i]].entry;
      },
    });
    this.root.append(cards, blurb, el('p', 's-hint', 'Left / right to look · Enter to pick'));
    this.nav.set(buttons, 0);
  }

  update(): void {
    if (this.ask) this.ask.nav.poll();
    else this.nav.poll();
  }

  private confirm(index: number): void {
    const id = STARTERS[index];
    const name = SPECIES[id].name;
    const modal = el('div', 's-modal');
    const box = el('div', 's-panel s-dialog');
    const yes = button('Yes', 's-btn s-big');
    const no = button('Not yet', 's-btn s-big');
    const row = el('div', 's-row2');
    row.append(yes, no);
    box.append(el('h3', '', `Take ${name}?`), el('p', '', `${name} will be your first partner.`), row);
    modal.append(box);
    this.root.append(modal);
    const close = () => {
      modal.remove();
      this.ask = undefined;
    };
    const nav = new Nav({
      columns: 2,
      onPick: (i) => {
        if (i === 1) return close();
        chooseStarter(player, id);
        playConfirm();
        this.host.screens.showcase.cheer(index);
        this.host.enterWorld({ ...START, message: 'Take good care of each other. Press X or B for your menu.' });
      },
      onBack: close,
    });
    nav.set([yes, no], 0);
    this.ask = { root: modal, nav };
  }
}
