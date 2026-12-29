import { playBlip, playBump, playConfirm } from '../../audio/sound';
import { deposit, makeLead, PARTY_SIZE, withdraw } from '../../logic/collection';
import { type Creature, ITEMS, MOVES, player, SPECIES, xpAt } from '../../logic/creature';
import { browserStore, saveGame } from '../../logic/save';
import { itemUse } from '../../logic/shop';
import { BADGES, MAPS, type Location } from '../../logic/world';
import { themeFor } from '../themes';
import type { Host } from './manager';
import { SettingsScreen } from './settings';
import { TasksScreen } from './tasks';
import { button, el, hpBar, meter, Nav, panel, type Screen, typeChip } from './ui';
import { WayChartScreen } from './waychart';

/** The game area is narrow (a phone, or the space between the touch pads): panels go below the 3D model. */
const narrow = (): boolean => (document.getElementById('screens')?.clientWidth ?? window.innerWidth) < 760;
const nameOf = (c: Creature): string => SPECIES[c.species].name;

/** Puts one creature (or a silhouette) on the studio stage, to the left of the panel (above it on a narrow window). */
function preview(host: Host, species: string | null, silhouette = false, shiftX = 0.2): void {
  host.screens.stage({
    backdrop: 'studio', layout: 'single', slots: species ? [{ species, silhouette }] : [],
    tint: species && !silhouette ? SPECIES[species].type : null, shift: narrow() ? { x: 0, y: 0.2 } : { x: shiftX, y: 0 },
  });
}

/** A row for a creature: name, level, type, HP numbers and bar. */
function creatureRow(c: Creature, lead = false, compact = false): HTMLButtonElement {
  const row = button('', compact ? 's-btn s-row s-compact' : 's-btn s-row');
  const top = el('span', 's-line');
  top.append(el('span', 's-label', `${lead ? '★ ' : ''}${nameOf(c)}`), typeChip(SPECIES[c.species].type), el('span', 's-sub', `Lv ${c.level}`));
  const hp = compact ? top : el('span', 's-line');
  hp.append(hpBar(c.hp, c.maxHp), el('span', 's-sub', `${c.hp}/${c.maxHp}`));
  row.append(top);
  if (!compact) row.append(hp);
  return row;
}

/** The Field Guide stands three tiles across, or two where three would cut the longest names (as in screens.css). */
const guideColumns = (): number => ((document.getElementById('screens')?.clientWidth ?? window.innerWidth) <= 480 ? 2 : 3);

/** The menu has ten entries: on a narrow or short game area they stand in two columns (as in screens.css). */
const compactMenu = (): boolean => {
  const area = document.getElementById('screens');
  return (area?.clientWidth ?? window.innerWidth) <= 760 || (area?.clientHeight ?? window.innerHeight) <= 880;
};

/** The pause menu over the frozen 3D world. */
export class PauseMenu implements Screen {
  readonly root: HTMLElement;
  private readonly nav: Nav;

  constructor(private readonly host: Host, private readonly from: Location, cursor = 0) {
    host.screens.useWorld();
    const { root, body } = panel('Menu', 's-right s-menu');
    this.root = root;
    const entries: [string, () => Screen][] = [
      ['Team', () => new TeamScreen(host, this.back)],
      ['Bag', () => new BagScreen(host, this.back)],
      ['Storage', () => new StorageScreen(host, this.back)],
      ['Field Guide', () => new GuideScreen(host, this.back)],
      ['Badges', () => new BadgesScreen(host, this.back)],
      ['Tasks', () => new TasksScreen(host, this.back)],
      ['Way Chart', () => new WayChartScreen(host, from, this.back)],
      ['Save', () => new SaveScreen(host, from, this.back)],
      ['Settings', () => new SettingsScreen(this.back)],
    ];
    const list = el('div', 's-list s-menu-list');
    const buttons = [...entries.map(([label]) => label), 'Resume'].map((label) => {
      const b = button(label, 's-btn s-big');
      list.append(b);
      return b;
    });
    const info = el('p', 's-note', `Coins ${player.money} · Caught ${player.caught.length}/${Object.keys(SPECIES).length}`);
    body.append(list, info, el('p', 's-hint', 'X or Esc to close'));
    this.nav = new Nav({
      get columns() {
        return compactMenu() ? 2 : 1; // read on every press, so turning a phone keeps the arrows right
      },
      onPick: (i) => {
        playBlip();
        if (i === entries.length) host.resumeWorld();
        else {
          this.cursor = i;
          host.screens.show(entries[i][1]());
        }
      },
      onBack: () => host.resumeWorld(),
    });
    this.nav.set(buttons, cursor);
    this.cursor = cursor;
  }

  private cursor: number;

  /** Used by the sub-screens to come back with the cursor where it was. */
  private readonly back = (): void => this.host.screens.show(new PauseMenu(this.host, this.from, this.cursor));

  update(): void {
    this.nav.poll();
  }
}

/** The town each badge is won in, and its emblem: our own drawing on a 48 by 48 field. */
const BADGE_LOOK: Record<string, { town: string; emblem: string }> = {
  gale: { town: 'Mosswick', emblem: '<path d="M11 19h19a4.5 4.5 0 1 0-4.5-4.5"/><path d="M9 25h27a4.5 4.5 0 1 1-4.5 4.5"/><path d="M14 31h11"/>' },
  anchor: { town: 'Driftquay', emblem: '<circle cx="24" cy="13" r="3.5"/><path d="M24 17v20M17 22h14M12 28c1 6 6 9 12 9s11-3 12-9"/>' },
  anvil: { town: 'Kilnscar', emblem: '<path d="M18 20h20v4c-5 0-8 2-8 5v3h4v6H16v-6h4v-3c0-5-5-6-10-9z"/><path d="M24 14V9M16 14l-3-4M32 14l3-4"/>' },
};
const leaderOf = (badge: string): string =>
  Object.values(MAPS).flatMap((map) => map.npcs).find((npc) => npc.keeper?.badge === badge)!.keeper!.name;

/** Every badge there is, in the order they are met: the ones still to win are greyed out. */
export class BadgesScreen implements Screen {
  readonly root: HTMLElement;
  private readonly nav: Nav;

  constructor(host: Host, back: () => void) {
    host.screens.useWorld();
    const { root, body } = panel('Badges');
    this.root = root;
    const list = el('div', 's-list s-badges');
    for (const [id, name] of Object.entries(BADGES)) {
      const won = player.badges.includes(id);
      const card = el('div', won ? 's-badge' : 's-badge s-unwon');
      const emblem = el('span', 's-emblem');
      emblem.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${BADGE_LOOK[id].emblem}</svg>`; // our own constant markup
      const words = el('div', 's-words');
      words.append(
        el('span', 's-label', `${name} Badge`),
        el('span', 's-sub', `${leaderOf(id)} · ${BADGE_LOOK[id].town}`),
        el('span', 's-sub', won ? 'Won' : 'Not won yet'),
      );
      card.append(emblem, words);
      list.append(card);
    }
    const count = Object.keys(BADGES).filter((id) => player.badges.includes(id)).length;
    const leave = button('Back', 's-btn s-big');
    body.append(list, el('p', 's-note', `${count} of ${Object.keys(BADGES).length} badges`), leave);
    this.nav = new Nav({
      onPick: () => {
        playBlip();
        back();
      },
      onBack: () => {
        playBlip();
        back();
      },
    });
    this.nav.set([leave], 0);
  }

  update(): void {
    this.nav.poll();
  }
}

/** The team: a list on the right, the chosen creature on the 3D stage, and its moves. */
export class TeamScreen implements Screen {
  readonly root: HTMLElement;
  private readonly nav: Nav;
  private readonly list = el('div', 's-list');
  private readonly detail = el('div', 's-detail');
  private readonly note = el('p', 's-note');

  constructor(private readonly host: Host, back: () => void) {
    const { root, body } = panel('Your team');
    this.root = root;
    body.append(this.list, this.detail, this.note, el('p', 's-hint', 'Enter: send first · X: back'));
    this.nav = new Nav({
      onPick: (i) => {
        makeLead(player, i);
        playConfirm();
        this.note.textContent = `${nameOf(player.party[0])} leads the team.`;
        this.fill(0);
      },
      onBack: () => {
        playBlip();
        back();
      },
      onMove: (i) => this.show(i),
    });
    this.fill(0);
  }

  private fill(cursor: number): void {
    const rows = player.party.map((c, i) => creatureRow(c, i === 0, true));
    this.list.replaceChildren(...rows);
    this.nav.set(rows, cursor);
  }

  private show(i: number): void {
    const c = player.party[i];
    if (!c) return;
    preview(this.host, c.species);
    this.detail.replaceChildren();
    const stats = el('div', 's-stats');
    for (const [label, value] of [['Attack', c.atk], ['Defence', c.def], ['Speed', c.spd]] as const) stats.append(el('span', '', `${label} ${value}`));
    const next = xpAt(c.level + 1) - c.xp;
    const have = c.xp - xpAt(c.level);
    this.detail.append(
      stats,
      el('p', 's-sub', `Next level in ${next} XP`),
      meter(have / (have + next), 'linear-gradient(#7cc4ff, #3d82e8)'),
    );
    const moves = el('div', 's-moves');
    for (const id of c.moves) {
      const move = MOVES[id];
      const row = el('div', 's-move');
      row.append(move.type ? typeChip(move.type) : el('span', 's-chip plain', 'plain'), el('span', 's-label', move.name), el('span', 's-sub', `Pow ${move.power} · ${c.uses[id]}/${move.uses}`));
      moves.append(row);
    }
    this.detail.append(moves);
  }

  update(): void {
    this.nav.poll();
  }
}

/** Team on the left, storage on the right: pick a creature to move it across. */
export class StorageScreen implements Screen {
  readonly root: HTMLElement;
  private readonly cols = [el('div', 's-list'), el('div', 's-list')];
  private readonly heads = [el('h3'), el('h3')];
  private readonly navs: [Nav, Nav];
  private readonly note = el('p', 's-note');
  private active: 0 | 1 = 0;

  constructor(private readonly host: Host, back: () => void) {
    const { root, body } = panel('Storage', 's-right s-roomy');
    this.root = root;
    const grid = el('div', 's-two');
    ([0, 1] as const).forEach((c) => {
      const col = el('div', 's-col');
      col.append(this.heads[c], this.cols[c]);
      grid.append(col);
    });
    body.append(grid, this.note, el('p', 's-hint', 'Left / right: switch side · Enter: move across · X: back'));
    const make = (side: 0 | 1) => new Nav({
      onPick: (i) => this.move(side, i),
      onBack: () => {
        playBlip();
        back();
      },
      onMove: (i) => this.look(side, i),
      onArrow: (direction) => {
        const to = direction === 'left' ? 0 : direction === 'right' ? 1 : null;
        if (to === null || to === side) return false;
        this.setActive(to);
        return true;
      },
    });
    this.navs = [make(0), make(1)];
    this.fill();
    this.setActive(0, false);
  }

  private list(side: 0 | 1): Creature[] {
    return side === 0 ? player.party : player.storage;
  }

  private fill(): void {
    ([0, 1] as const).forEach((side) => {
      const creatures = this.list(side);
      this.heads[side].textContent = side === 0 ? `Team ${creatures.length}/${PARTY_SIZE}` : `Storage ${creatures.length}`;
      const rows = creatures.map((c) => creatureRow(c));
      this.cols[side].replaceChildren(...rows);
      if (!rows.length) this.cols[side].append(el('p', 's-empty', side === 0 ? 'No one here.' : 'Storage is empty.'));
      this.navs[side].set(rows, this.navs[side].cursor);
    });
  }

  private setActive(side: 0 | 1, sound = true): void {
    if (side !== this.active && this.list(side).length === 0) {
      playBump();
      return;
    }
    this.active = side;
    this.cols.forEach((col, i) => col.parentElement!.classList.toggle('active', i === side));
    this.look(side, this.navs[side].cursor);
    if (sound) playBlip();
  }

  private look(side: 0 | 1, i: number): void {
    if (side !== this.active) return;
    const c = this.list(side)[i];
    preview(this.host, c ? c.species : null, false, 0.3);
  }

  private move(side: 0 | 1, i: number): void {
    const c = this.list(side)[i];
    if (!c) return;
    const ok = side === 0 ? deposit(player, i) : withdraw(player, i);
    if (ok) {
      playConfirm();
      this.note.textContent = side === 0 ? `${nameOf(c)} went to storage.` : `${nameOf(c)} joined your team.`;
    } else {
      playBump();
      this.note.textContent = side === 0 ? 'Your team needs a creature that can still fight.' : 'Your team is full.';
    }
    this.fill();
    this.look(this.active, Math.min(this.navs[this.active].cursor, Math.max(0, this.list(this.active).length - 1)));
  }

  update(): void {
    this.navs[this.active].poll();
  }
}

/** Every creature: caught ones in 3D with their entry, the rest as silhouettes. */
export class GuideScreen implements Screen {
  readonly root: HTMLElement;
  private readonly nav: Nav;
  private readonly detail = el('div', 's-detail');

  constructor(private readonly host: Host, back: () => void) {
    const { root, body } = panel('Field Guide', 's-right s-guide');
    this.root = root;
    const ids = Object.keys(SPECIES);
    body.append(el('p', 's-note', `Seen ${player.seen.length} · Caught ${player.caught.length} of ${ids.length}`));
    const grid = el('div', 's-grid');
    const tiles = ids.map((id, i) => {
      const caught = player.caught.includes(id);
      const seen = caught || player.seen.includes(id);
      const tile = button('', `s-btn s-tile${caught ? ' caught' : ''}`);
      tile.append(el('span', 's-sub', `#${i + 1}`), el('span', 's-label', seen ? SPECIES[id].name : '?????'));
      if (seen) tile.append(typeChip(SPECIES[id].type));
      grid.append(tile);
      return tile;
    });
    body.append(grid, this.detail, el('p', 's-hint', 'Arrows: look · X: back'));
    this.nav = new Nav({
      get columns() {
        return guideColumns();
      },
      onPick: () => playBlip(),
      onBack: () => {
        playBlip();
        back();
      },
      onMove: (i) => this.show(ids[i]),
    });
    this.nav.set(tiles, 0);
  }

  private show(id: string): void {
    const caught = player.caught.includes(id);
    const seen = caught || player.seen.includes(id);
    preview(this.host, id, !caught);
    const { name, type, entry, habitat } = SPECIES[id];
    this.detail.replaceChildren();
    const head = el('div', 's-line');
    head.append(el('span', 's-label', seen ? name : 'Not met yet'));
    if (seen) head.append(typeChip(type));
    this.detail.append(head, el('p', 's-text', caught ? entry : seen ? 'Catch one to learn more.' : habitat));
  }

  update(): void {
    this.nav.poll();
  }
}

/** What you are carrying. Items are used in battle, so picking one here only says so. */
export class BagScreen implements Screen {
  readonly root: HTMLElement;
  private readonly nav: Nav;

  constructor(host: Host, back: () => void) {
    host.screens.useWorld();
    const { root, body } = panel('Bag');
    this.root = root;
    const owned = Object.keys(player.bag).filter((id) => player.bag[id] > 0);
    const list = el('div', 's-list');
    const note = el('p', 's-note', owned.length ? 'Items are used in a battle.' : 'Your bag is empty.');
    const rows = owned.map((id) => {
      const item = ITEMS[id];
      const row = button('', 's-btn s-row');
      const line = el('span', 's-line');
      line.append(el('span', 's-label', item.name), el('span', 's-sub', `x${player.bag[id]}`));
      row.append(line, el('span', 's-sub', itemUse(item)));
      list.append(row);
      return row;
    });
    body.append(list, note, el('p', 's-hint', 'X: back'));
    this.nav = new Nav({
      onPick: () => {
        playBump();
        note.textContent = 'Items are used in a battle.';
      },
      onBack: () => {
        playBlip();
        back();
      },
    });
    this.nav.set(rows, 0);
  }

  update(): void {
    this.nav.poll();
  }
}

const SAVE_NOTES = {
  saved: 'Game saved.',
  blocked: 'Saving is unavailable: this browser is not letting the game store anything. You can keep playing.',
  full: "Could not save: this browser's storage for the game is full. You can keep playing.",
};

/** Saves to this browser. */
export class SaveScreen implements Screen {
  readonly root: HTMLElement;
  private readonly nav: Nav;

  constructor(host: Host, from: Location, back: () => void) {
    host.screens.useWorld();
    const { root, body } = panel('Save');
    this.root = root;
    const lead = player.party[0];
    const info = el('p', 's-text', `${themeFor(from.map).title} · ${nameOf(lead)} Lv ${lead.level} · ${player.caught.length} caught · ${player.money} coins`);
    const note = el('p', 's-note', 'Saving replaces your old save in this browser.');
    const save = button('Save game', 's-btn s-big');
    const cancel = button('Back', 's-btn s-big');
    const list = el('div', 's-list');
    list.append(save, cancel);
    body.append(info, list, note);
    this.nav = new Nav({
      onPick: (i) => {
        if (i === 1) return back();
        const result = saveGame(browserStore(), player, from);
        if (result === 'saved') playConfirm();
        else playBump();
        note.textContent = SAVE_NOTES[result];
      },
      onBack: () => {
        playBlip();
        back();
      },
    });
    this.nav.set([save, cancel], 0);
  }

  update(): void {
    this.nav.poll();
  }
}
