import { TYPE_COLOR, css } from '../palette';
import { input, type Direction } from '../input';
import type { TypeId } from '../logic/creature';

export type Side = 'foe' | 'mine';

export interface MenuItem {
  label: string;
  sub?: string; // small text on the right, such as a count or HP
  type?: TypeId | null; // colours a chip
  ratio?: number; // 0..1: draws an HP bar under the label
  disabled?: boolean;
  detail?: string[]; // lines for the info card while this item is highlighted
}

export interface MenuOptions {
  items: MenuItem[];
  variant: 'grid' | 'list';
  title?: string;
  canGoBack: boolean;
  onPick(index: number): void;
  onBack(): void;
}

const hpClass = (hp: number, max: number) => (hp / max > 0.5 ? 'good' : hp / max > 0.2 ? 'warn' : 'bad');
const DIRECTIONS: Direction[] = ['up', 'down', 'left', 'right'];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

/**
 * The battle screen's HTML layer: the two status panels, the message box, every menu, floating damage numbers and the
 * level-up banner. It holds no battle rules; BattleScene3D tells it what to show and listens for what the player picks.
 */
export class BattleUI {
  private readonly root = el('div', 'bui');
  private readonly panels: Record<Side, { box: HTMLElement; name: HTMLElement; level: HTMLElement; fill: HTMLElement; hp?: HTMLElement; xp?: HTMLElement }>;
  private readonly message = el('div', 'bui-msg');
  private readonly text = el('p');
  private readonly more = el('i', '', '\u25BC');
  private readonly menuBox = el('div', 'bui-menu');
  private readonly info = el('div', 'bui-info');
  /** Holds the message, the info card and the menu; on a small game area they stack in it (see index.html). */
  private readonly dock = el('div', 'bui-dock');
  private readonly bars: Record<Side, { shown: number; target: number; max: number }> = {
    foe: { shown: 0, target: 0, max: 1 },
    mine: { shown: 0, target: 0, max: 1 },
  };
  private full = '';
  private typed = 0;
  private menu?: MenuOptions;
  private cursor = 0;
  private buttons: HTMLElement[] = [];
  private waiting = false; // a message is on screen, a press moves on
  private onAdvance?: () => void;

  constructor(parent: HTMLElement, panels = true) {
    const panel = (side: Side) => {
      const box = el('div', `bui-panel ${side}`);
      const head = el('div', 'head');
      const name = el('b');
      const level = el('span');
      head.append(name, level);
      const bar = el('div', 'bar');
      const fill = el('div', 'fill good');
      bar.append(fill);
      box.append(head, bar);
      const result = { box, name, level, fill } as BattleUI['panels'][Side];
      if (side === 'mine') {
        result.hp = el('div', 'nums');
        const xpBar = el('div', 'xp');
        result.xp = el('div', 'xpfill');
        xpBar.append(result.xp);
        box.append(result.hp, xpBar);
      }
      return result;
    };
    this.panels = { foe: panel('foe'), mine: panel('mine') };
    this.text.textContent = '';
    this.message.append(this.text, this.more);
    this.menuBox.hidden = true;
    this.info.hidden = true;
    this.dock.append(this.message, this.info, this.menuBox);
    this.root.append(this.panels.foe.box, this.panels.mine.box, this.dock);
    this.message.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.press();
    });
    this.panels.foe.box.hidden = this.panels.mine.box.hidden = !panels;
    parent.append(this.root);
  }

  /**
   * Shows the panels for a moment, too faint to see and out of reach of taps. A browser's first painting of them can
   * hold up a frame by 0.15 s, which is better spent while a map loads than as the first battle opens.
   */
  static prepaint(parent: HTMLElement): void {
    const ui = new BattleUI(parent);
    ui.root.setAttribute('inert', '');
    ui.root.style.opacity = '0.01'; // at 0 the browser would skip the painting
    for (const side of ['foe', 'mine'] as Side[]) ui.setSide(side, 'A', 1, 1, 1, true);
    requestAnimationFrame(() => window.setTimeout(() => ui.destroy(), 200));
  }

  destroy(): void {
    this.root.remove();
  }

  /** Name, level and starting HP of both sides (and the XP bar for yours). */
  setSide(side: Side, name: string, level: number, hp: number, max: number, instant: boolean): void {
    const p = this.panels[side];
    p.name.textContent = name;
    p.level.textContent = `Lv ${level}`;
    const bar = this.bars[side];
    bar.max = max;
    bar.target = hp;
    if (instant) bar.shown = hp;
    this.paintBar(side);
  }

  setHp(side: Side, hp: number, max: number): void {
    this.bars[side].target = hp;
    this.bars[side].max = max;
  }

  /** 0..1 progress to the next level; `instant` skips the slide. */
  setXp(ratio: number, instant = false): void {
    const fill = this.panels.mine.xp!;
    if (instant) fill.style.transition = 'none';
    fill.style.width = `${Math.max(0, Math.min(1, ratio)) * 100}%`;
    if (instant) {
      void fill.offsetWidth;
      fill.style.transition = '';
    }
  }

  private paintBar(side: Side): void {
    const { shown, max } = this.bars[side];
    const p = this.panels[side];
    p.fill.style.width = `${Math.max(0, (shown / max) * 100)}%`;
    p.fill.className = `fill ${hpClass(shown, max)}`;
    if (p.hp) p.hp.textContent = `${Math.round(shown)} / ${max}`;
  }

  /** The HP a bar is showing right now, so numbers can be matched to it. */
  update(dt: number): void {
    for (const side of ['foe', 'mine'] as Side[]) {
      const bar = this.bars[side];
      if (bar.shown !== bar.target) {
        const step = (bar.max * dt) / 0.6;
        bar.shown = bar.shown < bar.target ? Math.min(bar.target, bar.shown + step) : Math.max(bar.target, bar.shown - step);
        this.paintBar(side);
      }
    }
    if (this.typed < this.full.length) {
      this.typed = Math.min(this.full.length, this.typed + dt * 75);
      this.text.textContent = this.full.slice(0, Math.floor(this.typed));
      if (this.typed >= this.full.length) this.message.classList.add('done');
    }
    this.poll();
  }

  /** Keyboard: arrows and WASD move through a menu, Z/Enter picks, X/Esc goes back or reads on. */
  private poll(): void {
    const confirm = input.takePressed('confirm');
    const cancel = input.takePressed('cancel');
    const direction = DIRECTIONS.find((d) => input.takePressed(d));
    if (this.menu) {
      if (direction) this.move(direction);
      else if (confirm) this.pick(this.cursor);
      else if (cancel && this.menu.canGoBack) this.menu.onBack();
    } else if (confirm || cancel) this.press();
  }

  // ---------- messages ----------

  /** Types a message. A press finishes it; a second press calls `done`. */
  say(message: string, done: () => void): void {
    this.hideMenu();
    this.full = message;
    this.typed = 0;
    this.text.textContent = '';
    this.message.classList.remove('done');
    this.message.hidden = false;
    this.more.style.visibility = '';
    this.waiting = true;
    this.onAdvance = done;
  }

  private press(): void {
    if (!this.waiting) return;
    if (this.typed < this.full.length) {
      this.typed = this.full.length;
      this.text.textContent = this.full;
      this.message.classList.add('done');
      return;
    }
    this.waiting = false;
    const next = this.onAdvance;
    this.onAdvance = undefined;
    next?.();
  }

  /** Shows a message with no waiting, for the prompt above a menu. */
  prompt(message: string): void {
    this.full = message;
    this.typed = message.length;
    this.text.textContent = message;
    this.message.classList.add('done');
    this.more.style.visibility = 'hidden';
    this.waiting = false;
    this.message.hidden = false;
  }

  // ---------- menus ----------

  showMenu(options: MenuOptions): void {
    this.menu = options;
    this.cursor = options.items.findIndex((i) => !i.disabled);
    if (this.cursor < 0) this.cursor = 0;
    this.menuBox.hidden = false;
    this.root.classList.add('menu-open');
    this.menuBox.className = `bui-menu ${options.variant}`;
    this.menuBox.replaceChildren();
    if (options.title) this.menuBox.append(el('h3', '', options.title));
    const list = el('div', 'items');
    this.buttons = options.items.map((item, i) => {
      const b = el('button', 'item');
      b.type = 'button';
      if (item.type !== undefined) {
        const chip = el('span', 'chip');
        chip.style.background = item.type ? css(TYPE_COLOR[item.type].base) : '#aab3c2';
        b.append(chip);
      }
      const label = el('span', 'label', item.label);
      b.append(label);
      if (item.sub) b.append(el('span', 'sub', item.sub));
      if (item.ratio !== undefined) {
        const bar = el('span', 'mini');
        const fill = el('span', `fill ${hpClass(item.ratio, 1)}`);
        fill.style.width = `${item.ratio * 100}%`;
        bar.append(fill);
        b.append(bar);
      }
      b.disabled = false;
      b.classList.toggle('off', !!item.disabled);
      b.addEventListener('pointerenter', () => this.highlight(i));
      b.addEventListener('click', () => this.pick(i));
      return b;
    });
    list.append(...this.buttons);
    this.menuBox.append(list);
    if (options.canGoBack) {
      const back = el('button', 'back', 'Back (X)');
      back.type = 'button';
      back.addEventListener('click', () => options.onBack());
      this.menuBox.append(back);
    }
    this.highlight(this.cursor);
  }

  hideMenu(): void {
    this.menu = undefined;
    this.menuBox.hidden = true;
    this.info.hidden = true;
    this.root.classList.remove('menu-open');
  }

  private highlight(index: number): void {
    this.cursor = index;
    this.buttons.forEach((b, i) => b.classList.toggle('sel', i === index));
    const detail = this.menu?.items[index]?.detail;
    this.info.hidden = !detail?.length;
    if (detail?.length) this.info.replaceChildren(...detail.map((line) => el('div', '', line)));
  }

  private move(direction: Direction): void {
    const grid = this.menu!.variant === 'grid';
    const count = this.menu!.items.length;
    const columns = grid ? 2 : 1;
    let next = this.cursor;
    if (direction === 'left' && grid && this.cursor % 2) next--;
    else if (direction === 'right' && grid && this.cursor % 2 === 0 && this.cursor + 1 < count) next++;
    else if (direction === 'up') next -= columns;
    else if (direction === 'down') next += columns;
    if (next < 0 || next >= count || next === this.cursor) return;
    this.highlight(next);
    this.buttons[next].scrollIntoView?.({ block: 'nearest' }); // a long list scrolls on a small screen
  }

  private pick(index: number): void {
    const menu = this.menu;
    if (!menu || menu.items[index]?.disabled) return;
    menu.onPick(index);
  }

  // ---------- extras ----------

  /** A number or word that floats up from a screen position and fades. */
  float(text: string, x: number, y: number, kind: 'damage' | 'heal' | 'crit' | 'info'): void {
    const node = el('div', `bui-float ${kind}`, text);
    node.style.left = `${x}px`;
    node.style.top = `${y}px`;
    this.root.append(node);
    window.setTimeout(() => node.remove(), 1300);
  }

  banner(text: string): void {
    const node = el('div', 'bui-banner', text);
    this.root.append(node);
    window.setTimeout(() => node.remove(), 1700);
  }

  /** Hides everything but the status panels, for cinematic moments. */
  setCinematic(on: boolean): void {
    this.root.classList.toggle('cinematic', on);
  }
}
