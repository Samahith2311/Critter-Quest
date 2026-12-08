// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCreature, player, resetPlayer, SPECIES } from '../../logic/creature';
import { SAVE_KEY } from '../../logic/save';
import { sound } from '../../tools';
import { getQuality } from '../quality';
import type { Host } from './manager';
import { BadgesScreen, GuideScreen, PauseMenu, SaveScreen, StorageScreen } from './menu';
import { SettingsScreen } from './settings';
import { ShopScreen } from './shop';

/** A host with no 3D behind it: the screens only ask it to show a stage or the frozen world. */
const fakeHost = () => {
  const host = {
    screens: { stage: vi.fn(), useWorld: vi.fn(), show: vi.fn(), showcase: { select: vi.fn() } },
    enterWorld: vi.fn(),
    resumeWorld: vi.fn(),
  };
  return host as typeof host & Host;
};
const mount = <T extends { root: HTMLElement }>(screen: T): T => {
  document.body.replaceChildren(screen.root);
  return screen;
};
const rows = (root: HTMLElement) => [...root.querySelectorAll<HTMLButtonElement>('.s-btn')];
const note = (root: HTMLElement) => root.querySelector('.s-note')!.textContent;
const where = { map: 'town', x: 7, y: 8, facing: 'down' } as const;

beforeEach(() => {
  resetPlayer();
  localStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('badges screen', () => {
  const cards = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('.s-badge')];
  const names = (root: HTMLElement) => cards(root).map((c) => c.querySelector('.s-label')!.textContent);

  it('shows both badges, who gives each, and which is still to win', () => {
    player.badges = ['gale'];
    const screen = mount(new BadgesScreen(fakeHost(), vi.fn()));
    expect(screen.root.querySelector('.s-heading')!.textContent).toBe('Badges');
    expect(names(screen.root)).toEqual(['Gale Badge', 'Anchor Badge']);
    const [gale, anchor] = cards(screen.root);
    expect(gale.textContent).toContain('Leader Fenn · Mosswick');
    expect(gale.textContent).toContain('Won');
    expect(gale.classList.contains('s-unwon')).toBe(false);
    expect(anchor.textContent).toContain('Leader Oriel · Driftquay');
    expect(anchor.textContent).toContain('Not won yet');
    expect(anchor.classList.contains('s-unwon')).toBe(true);
    expect(note(screen.root)).toBe('1 of 2 badges');
  });

  it('shows both as won once both are held, each with its own emblem', () => {
    player.badges = ['gale', 'anchor'];
    const screen = mount(new BadgesScreen(fakeHost(), vi.fn()));
    expect(cards(screen.root).filter((c) => c.classList.contains('s-unwon'))).toHaveLength(0);
    expect(note(screen.root)).toBe('2 of 2 badges');
    const [first, second] = cards(screen.root).map((c) => c.querySelector('svg')!.innerHTML);
    expect(first).not.toBe(second);
  });

  it('opens from the pause menu, which no longer lists the badges itself', () => {
    player.party = [createCreature('kindlet', 5)];
    player.badges = ['gale'];
    const host = fakeHost();
    const menu = mount(new PauseMenu(host, where));
    expect(menu.root.textContent).not.toContain('Gale');
    rows(menu.root).find((b) => b.textContent === 'Badges')!.click();
    expect(host.screens.show).toHaveBeenCalledWith(expect.any(BadgesScreen));
  });
});

describe('shop screen', () => {
  const mosswick = ['snare', 'tonic', 'bigTonic'];

  it('sells only what this shop stocks, in its order', () => {
    player.money = 100;
    const shop = mount(new ShopScreen(fakeHost(), ['bigTonic', 'snare']));
    expect(rows(shop.root).map((row) => row.querySelector('.s-label')!.textContent)).toEqual(['Big Tonic', 'Snare']);
    rows(shop.root)[0].click();
    expect(player.bag.bigTonic).toBe(2);
    expect(player.money).toBe(50);
    expect(rows(shop.root)[0].textContent).toContain('You have 2');
  });

  it('sells Wake Salts and a Braid Snare where a shop stocks them', () => {
    player.money = 200;
    const shop = mount(new ShopScreen(fakeHost(), ['wakeSalts', 'braidSnare']));
    expect(rows(shop.root)[0].textContent).toContain('Wakes a fainted creature');
    rows(shop.root)[0].click();
    expect(note(shop.root)).toBe('You bought Wake Salts!');
    rows(shop.root)[1].click();
    expect(note(shop.root)).toBe('You bought a Braid Snare!');
    expect(player.bag).toMatchObject({ wakeSalts: 1, braidSnare: 1 });
    expect(player.money).toBe(40);
  });

  it('sells an item for coins and shows the new count', () => {
    player.money = 35;
    const shop = mount(new ShopScreen(fakeHost(), mosswick));
    rows(shop.root)[1].click(); // Tonic, 20 coins
    expect(note(shop.root)).toBe('You bought a Tonic!');
    expect(shop.root.querySelector('.s-coins')!.textContent).toBe('Coins 15');
    expect(player.bag.tonic).toBe(4);
    expect(rows(shop.root)[1].textContent).toContain('You have 4');
  });

  it('refuses when you are short of coins or already carry 99', () => {
    player.money = 10;
    const shop = mount(new ShopScreen(fakeHost(), mosswick));
    rows(shop.root)[2].click(); // Big Tonic, 50 coins
    expect(note(shop.root)).toBe('Not enough coins.');
    expect(player.money).toBe(10);
    player.money = 999;
    player.bag.snare = 99;
    rows(shop.root)[0].click();
    expect(note(shop.root)).toBe('You already carry enough.');
    expect(player.bag.snare).toBe(99);
  });
});

describe('Field Guide screen', () => {
  const tiles = (root: HTMLElement) => [...root.querySelectorAll<HTMLButtonElement>('.s-tile')];
  const detail = (root: HTMLElement) => root.querySelector('.s-detail')!.textContent;

  it('lists every creature once and counts them', () => {
    const guide = mount(new GuideScreen(fakeHost(), vi.fn()));
    expect(tiles(guide.root)).toHaveLength(18);
    expect(note(guide.root)).toBe('Seen 0 · Caught 0 of 18');
  });

  it('hints where an unmet creature lives, and reads out the entry once it is caught', () => {
    const [first, second] = Object.keys(SPECIES);
    player.seen = [second];
    player.caught = [second];
    const guide = mount(new GuideScreen(fakeHost(), vi.fn()));
    expect(detail(guide.root)).toBe(`Not met yet${SPECIES[first].habitat}`);
    tiles(guide.root)[1].dispatchEvent(new Event('pointerenter'));
    expect(detail(guide.root)).toContain(SPECIES[second].entry);
  });
});

describe('storage screen', () => {
  const team = (n: number) => Array.from({ length: n }, () => createCreature('mossop', 5));

  it('says the team is full when a seventh would join', () => {
    player.party = team(6);
    player.storage = [createCreature('pipwing', 3)];
    const screen = mount(new StorageScreen(fakeHost(), vi.fn()));
    const [storageRow] = screen.root.querySelectorAll<HTMLButtonElement>('.s-col:last-child .s-btn');
    storageRow.click();
    expect(note(screen.root)).toBe('Your team is full.');
    expect(player.party).toHaveLength(6);
    expect(player.storage).toHaveLength(1);
  });

  it('keeps one creature that can fight in the team', () => {
    const [fighter, knockedOut] = team(2);
    knockedOut.hp = 0;
    player.party = [fighter, knockedOut];
    const screen = mount(new StorageScreen(fakeHost(), vi.fn()));
    screen.root.querySelector<HTMLButtonElement>('.s-col .s-btn')!.click(); // the only one still standing
    expect(note(screen.root)).toBe('Your team needs a creature that can still fight.');
    expect(player.party).toHaveLength(2);
  });

  it('moves a creature across both ways', () => {
    player.party = team(2);
    const screen = mount(new StorageScreen(fakeHost(), vi.fn()));
    screen.root.querySelector<HTMLButtonElement>('.s-col .s-btn')!.click();
    expect(note(screen.root)).toBe('Mossop went to storage.');
    expect([player.party.length, player.storage.length]).toEqual([1, 1]);
    screen.root.querySelector<HTMLButtonElement>('.s-col:last-child .s-btn')!.click();
    expect(note(screen.root)).toBe('Mossop joined your team.');
    expect(screen.root.querySelector('.s-col h3')!.textContent).toBe('Team 2/6');
  });
});

describe('save screen', () => {
  const open = () => {
    player.party = [createCreature('kindlet', 5)];
    return mount(new SaveScreen(fakeHost(), where, vi.fn()));
  };

  it('saves to this browser', () => {
    const screen = open();
    rows(screen.root)[0].click();
    expect(note(screen.root)).toBe('Game saved.');
    expect(JSON.parse(localStorage.getItem(SAVE_KEY)!).where).toEqual(where);
  });

  it('says so, and lets you play on, when storage is full or blocked', () => {
    const screen = open();
    const failing = (name: string) => ({ getItem: () => null, setItem: () => { throw new DOMException('no', name); } });
    vi.stubGlobal('localStorage', failing('QuotaExceededError'));
    rows(screen.root)[0].click();
    expect(note(screen.root)).toMatch(/storage for the game is full/);
    vi.stubGlobal('localStorage', failing('SecurityError'));
    rows(screen.root)[0].click();
    expect(note(screen.root)).toMatch(/^Saving is unavailable/);
  });

  it('Back leaves without saving', () => {
    const back = vi.fn();
    player.party = [createCreature('kindlet', 5)];
    const screen = mount(new SaveScreen(fakeHost(), where, back));
    rows(screen.root)[1].click();
    expect(back).toHaveBeenCalled();
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
  });
});

describe('settings screen', () => {
  const values = (root: HTMLElement) => [...root.querySelectorAll('.s-value')].map((v) => v.textContent);

  it('changes sound, graphics and speed, and remembers them', () => {
    sound.setVolume(0.8);
    const settings = mount(new SettingsScreen(vi.fn()));
    const [, soundRow, graphics, speed] = rows(settings.root);
    expect(values(settings.root)).toEqual(['80%', 'On', 'High (shadows)', 'Normal']);
    soundRow.click();
    graphics.click();
    speed.click();
    expect(values(settings.root)).toEqual(['80%', 'Off', 'Low (faster)', 'Fast']);
    expect(getQuality()).toBe('low');
    expect(JSON.parse(localStorage.getItem('samahith-audio')!)).toMatchObject({ muted: true });
    expect(localStorage.getItem('samahith-speed')).toBe('fast');
    soundRow.click(); // back on, for the next test
  });

  it('moves the volume with the slider, and follows changes made elsewhere', () => {
    const settings = mount(new SettingsScreen(vi.fn()));
    const slider = settings.root.querySelector<HTMLInputElement>('.s-slider')!;
    slider.value = '35';
    slider.dispatchEvent(new Event('input'));
    expect(sound.volume).toBeCloseTo(0.35);
    expect(values(settings.root)[0]).toBe('35%');
    sound.setVolume(0.6); // as the toolbar slider would
    expect(values(settings.root)[0]).toBe('60%');
    expect(slider.value).toBe('60');
  });

  it('stops listening once closed, and Back goes back', () => {
    const back = vi.fn();
    const settings = mount(new SettingsScreen(back));
    settings.destroy();
    sound.setVolume(0.2);
    expect(values(settings.root)[0]).not.toBe('20%');
    rows(settings.root).at(-1)!.click();
    expect(back).toHaveBeenCalled();
  });
});
