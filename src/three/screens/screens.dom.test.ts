// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { input } from '../../input';
import { createCreature, player, resetPlayer, SPECIES } from '../../logic/creature';
import v2Finished from '../../logic/fixtures/save-v2-finished.json';
import { NEWS } from '../../logic/news';
import { SAVE_KEY, saveGame } from '../../logic/save';
import { sound } from '../../tools';
import { getQuality } from '../quality';
import type { Host } from './manager';
import { EndingScreen } from './ending';
import { BadgesScreen, GuideScreen, PauseMenu, SaveScreen, StorageScreen } from './menu';
import { SettingsScreen } from './settings';
import { ShopScreen } from './shop';
import { TasksScreen } from './tasks';
import { TitleScreen } from './title';
import { WayChartScreen } from './waychart';
import { BADGES, TOWNS, travelSpot, type Location } from '../../logic/world';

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

describe('continue, with a finished save from the two-town game', () => {
  const load = () => {
    const host = fakeHost();
    const title = mount(new TitleScreen(host));
    rows(title.root).find((b) => b.textContent!.startsWith('Continue'))!.click();
    return host.enterWorld.mock.calls[0][0];
  };
  beforeEach(() => localStorage.setItem(SAVE_KEY, JSON.stringify(v2Finished)));

  it('goes to where it was saved with everything it had, and the news that the road east is open, until the next save', () => {
    expect(load()).toEqual({ ...v2Finished.where, message: NEWS.eastRoad.text });
    expect(player).toMatchObject(v2Finished.player);
    expect(load()).toHaveProperty('message'); // closed without saving, so the save still has not told it
    saveGame(localStorage, player, v2Finished.where as Location);
    expect(load()).toEqual(v2Finished.where);
  });
});

describe('badges screen', () => {
  const cards = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('.s-badge')];
  const names = (root: HTMLElement) => cards(root).map((c) => c.querySelector('.s-label')!.textContent);

  it('shows all three badges, who gives each, and which are still to win', () => {
    player.badges = ['gale'];
    const screen = mount(new BadgesScreen(fakeHost(), vi.fn()));
    expect(screen.root.querySelector('.s-heading')!.textContent).toBe('Badges');
    expect(names(screen.root)).toEqual(['Gale Badge', 'Anchor Badge', 'Anvil Badge']);
    const [gale, anchor, anvil] = cards(screen.root);
    expect(anvil.textContent).toContain('Leader Ingle · Kilnscar');
    expect(anvil.classList.contains('s-unwon')).toBe(true);
    expect(gale.textContent).toContain('Leader Fenn · Mosswick');
    expect(gale.textContent).toContain('Won');
    expect(gale.classList.contains('s-unwon')).toBe(false);
    expect(anchor.textContent).toContain('Leader Oriel · Driftquay');
    expect(anchor.textContent).toContain('Not won yet');
    expect(anchor.classList.contains('s-unwon')).toBe(true);
    expect(note(screen.root)).toBe('1 of 3 badges');
  });

  it('shows all as won once all are held, each with its own emblem', () => {
    player.badges = ['gale', 'anchor', 'anvil'];
    const screen = mount(new BadgesScreen(fakeHost(), vi.fn()));
    expect(cards(screen.root).filter((c) => c.classList.contains('s-unwon'))).toHaveLength(0);
    expect(note(screen.root)).toBe('3 of 3 badges');
    expect(new Set(cards(screen.root).map((c) => c.querySelector('svg')!.innerHTML)).size).toBe(3);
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

describe('ending credits', () => {
  it('tells of the finished game: every town, route, hall and badge, the count of creatures and what is still to do', () => {
    player.party = [createCreature('kindlet', 30)];
    player.caught = ['kindlet'];
    const text = mount(new EndingScreen(fakeHost(), where)).root.textContent!;
    expect(text).toContain('Mosswick, Driftquay and Kilnscar cheer for you.');
    expect(text).toContain('3 towns, 3 routes, 3 Trial Halls and 3 badges');
    expect([TOWNS.length, Object.keys(BADGES).length, Object.keys(SPECIES).length], 'and the data agrees').toEqual([3, 3, 27]);
    expect(text).toContain('Caught 1 of 27 creatures');
    expect(text).toContain('16 rematches and 6 side quests');
    for (const part of ['The Anvil Badge is yours.', 'Way Chart', 'three.js (MIT licence)']) expect(text).toContain(part);
  });

  it('follow a title screen that already names the three towns and badges', () => {
    expect(mount(new TitleScreen(fakeHost())).root.querySelector('.s-tagline')!.textContent)
      .toBe('Catch critters. Cross three towns. Win three badges.');
  });

  it('goes back to the hall for the celebration that was waiting there', () => {
    player.party = [createCreature('kindlet', 30)];
    player.badges = ['gale', 'anchor', 'anvil'];
    const arrival = { ...where, celebrate: 'Anvil Badge!', message: 'The Anvil Badge is yours!' };
    const host = fakeHost();
    rows(mount(new EndingScreen(host, arrival)).root)[0].click();
    expect(host.enterWorld).toHaveBeenCalledWith(arrival);
  });
});

describe('pause menu', () => {
  it('has its ten entries', () => {
    player.party = [createCreature('kindlet', 5)];
    expect(rows(mount(new PauseMenu(fakeHost(), where)).root).map((b) => b.textContent))
      .toEqual(['Team', 'Bag', 'Storage', 'Field Guide', 'Badges', 'Tasks', 'Way Chart', 'Save', 'Settings', 'Resume']);
  });
});

describe('Way Chart', () => {
  const towns = (root: HTMLElement) => [...root.querySelectorAll<HTMLButtonElement>('button.s-town')];
  const onRoute = { map: 'route', x: 7, y: 10, facing: 'up' } as const;

  it('offers only the towns visited, and travels to outside that Rest House door', () => {
    const first = mount(new WayChartScreen(fakeHost(), onRoute, vi.fn()));
    expect(towns(first.root).map((b) => b.dataset.town)).toEqual(['town']);

    player.visited = ['town', 'driftquay'];
    const host = fakeHost();
    const chart = mount(new WayChartScreen(host, onRoute, vi.fn()));
    expect(towns(chart.root).map((b) => b.dataset.town)).toEqual(['driftquay', 'town']); // north at the top
    expect(chart.root.textContent).toContain('★ Fernway');
    expect(chart.root.textContent).not.toMatch(/town map/i);
    towns(chart.root)[0].click();
    expect(host.enterWorld).toHaveBeenCalledWith(travelSpot('driftquay'));
  });

  const places = (root: HTMLElement) => [...root.querySelector('.s-chart')!.children].map((place) => place.textContent);

  it('names all three roads, which cannot be picked, and keeps Kilnscar a question mark until it is visited', () => {
    player.visited = ['town', 'driftquay'];
    const chart = mount(new WayChartScreen(fakeHost(), { map: 'climb', x: 1, y: 19, facing: 'right' }, vi.fn()));
    expect(places(chart.root)).toEqual(['?', '★ Heather Climb', 'Driftquay', 'Marram Path', 'Fernway', 'Mosswick']);
    expect(towns(chart.root).map((b) => b.dataset.town)).toEqual(['driftquay', 'town']);
  });

  it('offers all three towns once Kilnscar is visited, and travels there too', () => {
    player.visited = ['town', 'driftquay', 'kilnscar'];
    const host = fakeHost();
    const chart = mount(new WayChartScreen(host, onRoute, vi.fn()));
    expect(places(chart.root)).toEqual(['Kilnscar', 'Heather Climb', 'Driftquay', 'Marram Path', '★ Fernway', 'Mosswick']);
    expect(towns(chart.root).map((b) => b.dataset.town)).toEqual(['kilnscar', 'driftquay', 'town']);
    towns(chart.root)[0].click();
    expect(host.enterWorld).toHaveBeenCalledWith({ map: 'kilnscar', x: 4, y: 9, facing: 'down' });
  });

  it('cannot travel from inside a building', () => {
    player.visited = ['town', 'driftquay'];
    const host = fakeHost();
    const chart = mount(new WayChartScreen(host, { map: 'rest', x: 4, y: 5, facing: 'up' }, vi.fn()));
    expect(note(chart.root)).toBe('Step outside to travel.');
    expect(towns(chart.root).every((b) => b.disabled)).toBe(true);
    towns(chart.root)[0].click();
    expect(host.enterWorld).not.toHaveBeenCalled();
  });
});

describe('Tasks screen', () => {
  const cards = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('.s-task')];

  it('says so when nothing has been taken up', () => {
    const tasks = mount(new TasksScreen(fakeHost(), vi.fn()));
    expect(tasks.root.querySelector('.s-heading')!.textContent).toBe('Tasks');
    expect(tasks.root.textContent).toContain('No tasks yet. People in Driftquay may need a hand.');
    expect(cards(tasks.root)).toHaveLength(0);
  });

  it('shows each accepted quest with its giver, next step, progress and reward, and marks finished ones Done', () => {
    player.quests = { note: 'done', floats: 'active' };
    player.floats = ['float-pool', 'float-bend'];
    const [floats, delivered] = cards(mount(new TasksScreen(fakeHost(), vi.fn())).root);
    expect(floats.textContent).toContain('Three Cork Floats');
    expect(floats.textContent).toContain('Hollis · 2 of 3 floats');
    expect(floats.textContent).toContain('Walk over the floats on Marram Path.');
    expect(floats.textContent).toContain('Reward: 3 × Braid Snare, 150 coins');
    expect(delivered.textContent).toContain('Mab · Note delivered');
    expect(delivered.textContent).toContain('Done');
    expect(delivered.classList.contains('s-unwon')).toBe(true);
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
    expect(tiles(guide.root)).toHaveLength(27);
    expect(note(guide.root)).toBe('Seen 0 · Caught 0 of 27');
  });

  it.each([[1280, 3], [335, 2]])('in a game area %i wide, the down arrow goes one row of %i on', (width, columns) => {
    const area = document.createElement('div');
    area.id = 'screens';
    Object.defineProperty(area, 'clientWidth', { value: width });
    const guide = new GuideScreen(fakeHost(), vi.fn());
    area.append(guide.root);
    document.body.replaceChildren(area);
    input.press('ArrowDown', 'down');
    guide.update();
    input.releaseAll();
    expect(tiles(guide.root).findIndex((tile) => tile.classList.contains('sel'))).toBe(columns);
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
