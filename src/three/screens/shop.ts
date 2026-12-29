import { playBlip, playBump, playConfirm } from '../../audio/sound';
import { ITEMS, player } from '../../logic/creature';
import { buy, itemUse } from '../../logic/shop';
import type { Host } from './manager';
import { button, el, Nav, type Screen } from './ui';

const WHY = { poor: 'Not enough coins.', full: 'You already carry enough.' };

/** The shop counter: buy one item at a time from this shop's `stock`. The frozen 3D shop stays behind it. */
export class ShopScreen implements Screen {
  readonly root = el('div', 's-screen');
  private readonly nav: Nav;
  private readonly coins = el('span', 's-coins');
  private readonly note = el('p', 's-note', 'What will you take?');
  private readonly haves: HTMLElement[] = [];

  constructor(host: Host, private readonly stock: string[]) {
    host.screens.useWorld();
    const box = el('div', 's-panel s-right s-shop');
    const head = el('div', 's-line');
    head.append(el('h2', 's-heading', 'Shop'), this.coins);
    const list = el('div', 's-list');
    const rows = stock.map((id) => {
      const item = ITEMS[id];
      const row = button('', 's-btn s-row');
      const line = el('span', 's-line');
      line.append(el('span', 's-label', item.name), el('span', 's-price', `${item.price} coins`));
      const have = el('span', 's-sub');
      this.haves.push(have);
      const about = el('span', 's-line');
      about.append(el('span', 's-sub', item.heal ? `${itemUse(item)} in battle` : itemUse(item)), have);
      row.append(line, about);
      list.append(row);
      return row;
    });
    box.append(head, list, this.note, el('p', 's-hint', 'Enter: buy · X: leave'));
    this.root.append(el('div', 's-scrim'), box);
    this.nav = new Nav({
      onPick: (i) => {
        const id = stock[i];
        const problem = buy(player, id);
        const { name } = ITEMS[id];
        this.note.textContent = problem ? WHY[problem] : `You bought ${name.endsWith('s') ? '' : 'a '}${name}!`; // "Wake Salts" takes no "a"
        if (problem) playBump();
        else playConfirm();
        this.refresh();
      },
      onBack: () => {
        playBlip();
        host.resumeWorld();
      },
    });
    this.nav.set(rows, 0);
    this.refresh();
  }

  private refresh(): void {
    this.coins.textContent = `Coins ${player.money}`;
    this.stock.forEach((id, i) => (this.haves[i].textContent = `You have ${player.bag[id] ?? 0}`));
  }

  update(): void {
    this.nav.poll();
  }
}
