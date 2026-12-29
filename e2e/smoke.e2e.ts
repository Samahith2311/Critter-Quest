import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

/**
 * Playthroughs of the production build with the keyboard and mouse only (it has no test hooks):
 * - new game, pick a starter, walk to Fernway Route, fight in the tall grass, save, reload, continue, and look at the
 *   Way Chart and the Tasks screen;
 * - continue a finished game from a prepared save, look at both screens with something in them, and take up a rematch;
 * - continue a version 2 save just as the two-town game wrote it, and save it as version 3 with nothing lost;
 * - continue another, walk east out of Driftquay to Heather Climb, and save and continue there;
 * - open every battle menu at small phone sizes, where nothing may cover the HP panels;
 * - continue at Kilnscar's gate, walk in, look at the Way Chart at many window sizes, rest and save there, and visit the
 *   shop;
 * - take up a side quest in Kilnscar, find a bell, deliver a hook, and read six cards on the Tasks screen at many sizes;
 * - take up the rematch with Leader Ingle, and win it once;
 * - go in at the Trial Hall door, beat Leader Ingle, and see the ending, the celebration, the three badges and the save.
 * The prepared saves are ones the game once wrote (src/logic/fixtures/), moved to stand where each test begins.
 */

/** Holds an arrow key for about `steps` tiles (a step takes 180 ms). */
async function walk(page: Page, key: string, steps: number): Promise<void> {
  await page.keyboard.down(key);
  await page.waitForTimeout(steps * 180 + 60);
  await page.keyboard.up(key);
  await page.waitForTimeout(150);
}

/** Holds Up until the next area names itself. A slow machine walks slower, so the time it takes is not assumed. */
async function walkNorthTo(page: Page, area: string): Promise<void> {
  await page.keyboard.down('ArrowUp');
  await expect(page.locator('#toast')).toHaveText(area, { timeout: 30_000 });
  await page.keyboard.up('ArrowUp');
  await page.waitForTimeout(400);
}

const dialogOpen = (page: Page) => page.locator('#dialog').isVisible();
/** The battle screen. The game paints an inert copy of it, too faint to see, while the first map with fights loads. */
const battle = (page: Page) => page.locator('.bui:not([inert])');
const inBattle = (page: Page) => battle(page).isVisible();
const button = (page: Page, text: string) => page.locator('#screens .s-btn', { hasText: text });
const heading = (page: Page) => page.locator('#screens .s-heading');

/** Reads on through any dialogue in the world. */
async function closeDialog(page: Page): Promise<void> {
  for (let i = 0; i < 12 && (await dialogOpen(page)); i++) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(250);
  }
}

/** Fights with the first move until the battle is over (won, lost, or the foe got away). */
async function fight(page: Page): Promise<void> {
  for (const until = Date.now() + 90_000; Date.now() < until && (await inBattle(page));) {
    const menu = page.locator('.bui.menu-open .bui-menu');
    if (await menu.isVisible()) {
      const attack = menu.locator('.item', { hasText: 'Fight' });
      if (await attack.isVisible()) await attack.click();
      else await menu.locator('.item:not(.off)').first().click(); // a move, a creature to send out, or a move to forget
    } else {
      await page.keyboard.press('Enter');
    }
    await page.waitForTimeout(350);
  }
  await expect(battle(page)).toHaveCount(0, { timeout: 15000 });
}

/** Everything the page complains about, to be checked empty at the end. */
function complaints(page: Page): string[] {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') problems.push(`${message.type()}: ${message.text()}`);
  });
  return problems;
}

/** Presses PLAY as soon as it can be seen. The page keeps a press that comes before the game's script. */
async function play(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'PLAY' }).click();
}

async function open(page: Page): Promise<void> {
  await page.goto('/');
  await play(page);
}

async function continueGame(page: Page): Promise<void> {
  const resume = button(page, 'Continue');
  await expect(resume).toBeVisible();
  await resume.click();
  await expect(page.locator('#screens')).toBeHidden();
}

/** Opens a screen from the pause menu, which must be showing. */
async function fromMenu(page: Page, entry: string): Promise<void> {
  await button(page, entry).click();
  await expect(heading(page)).toHaveText(entry);
}

test('PLAY pressed before any script has arrived says so at once, and starts the game when it can', async ({ page }) => {
  const problems = complaints(page);
  let arrive = () => {};
  const arrived = new Promise<void>((resolve) => (arrive = resolve));
  await page.route('**/*.js', async (route) => {
    await arrived;
    await route.continue();
  });
  await page.goto('/', { waitUntil: 'commit' }); // the page's load event waits for the script, so do not wait for it

  const start = page.locator('#play');
  await start.click();
  await expect(start).toHaveText('LOADING…');
  await expect(start).toHaveAttribute('aria-busy', 'true');
  await start.click(); // an impatient second press changes nothing
  await expect(page.locator('#landing')).toBeVisible();

  arrive();
  await expect(button(page, 'New Game')).toBeVisible();
  await expect(page.locator('#landing')).toBeHidden();
  expect(problems).toEqual([]);
});

test('says so when the game cannot be loaded, and tries again on the next press', async ({ page }) => {
  await page.route('**/game-*.js', (route) => route.abort());
  await page.goto('/');
  await play(page);
  await expect(page.locator('#play')).toHaveText('COULD NOT LOAD. TRY AGAIN');
  await page.unroute('**/game-*.js');
  await page.locator('#play').click(); // loads the page afresh
  await expect(page.locator('#critters img')).toHaveCount(3); // the script is here, and has focused the button
  await page.keyboard.press('Enter');
  await expect(button(page, 'New Game')).toBeVisible();
});

test('new game, starter, walk, battle, save, reload, continue, Way Chart and Tasks', async ({ page }) => {
  const problems = complaints(page);
  // Low graphics, so that a slow machine neither crawls nor puts up the "Low graphics" note over the area's name.
  await page.addInitScript(() => localStorage.setItem('samahith-quality', 'low'));
  await open(page);

  // New game and the first starter.
  await button(page, 'New Game').click();
  await expect(heading(page)).toHaveText('Choose your first critter');
  await page.locator('.s-card').first().click();
  await button(page, 'Yes').click();
  await expect(page.locator('#screens')).toBeHidden();
  await closeDialog(page);

  // Up the path out of Mosswick to Fernway Route.
  await walkNorthTo(page, 'Fernway Route');
  await closeDialog(page);

  // Up and down the tall grass until something leaps out. A walk that drifts back into town goes north again.
  for (let i = 0; i < 60 && !(await inBattle(page)); i++) {
    if (await page.locator('#toast').textContent() === 'Mosswick') await walkNorthTo(page, 'Fernway Route');
    else await walk(page, i % 2 ? 'ArrowDown' : 'ArrowUp', 3);
  }
  await expect(battle(page)).toBeVisible({ timeout: 10_000 });

  await fight(page);
  // Read on through any message after the battle.
  await page.waitForTimeout(800);
  await closeDialog(page);

  // Save from the menu.
  await page.keyboard.press('KeyX');
  await fromMenu(page, 'Save');
  await button(page, 'Save game').click();
  await expect(page.locator('.s-note')).toHaveText('Game saved.');
  const lead = await page.evaluate(() => JSON.parse(localStorage.getItem('critter-quest-save')!).player.party[0].species as string);

  // Reload and continue.
  await page.reload();
  await play(page);
  await continueGame(page);
  await page.keyboard.press('KeyX');
  await button(page, 'Team').click();
  await expect(page.locator('.s-screen')).toContainText(new RegExp(lead, 'i'));
  await page.keyboard.press('KeyX');

  // A new game has only Mosswick on the Way Chart, and nothing on the Tasks screen.
  await fromMenu(page, 'Way Chart');
  await expect(page.locator('.s-chart')).toContainText('Mosswick');
  await expect(page.locator('.s-chart')).not.toContainText('Driftquay');
  await button(page, 'Back').click();
  await fromMenu(page, 'Tasks');
  await expect(page.locator('.s-empty')).toContainText('No tasks yet');
  await button(page, 'Back').click();
  await button(page, 'Resume').click();
  await expect(page.locator('#screens')).toBeHidden();

  expect(problems).toEqual([]);
});

/** A finished game: both badges and every Keeper beaten, a quest under way, standing west of Keeper Wren. */
function championSave(): string {
  const save = JSON.parse(readFileSync('src/logic/fixtures/save-v2-two-badges.json', 'utf8'));
  save.player.quests = { floats: 'active' };
  save.where = { map: 'route', x: 12, y: 9, facing: 'right' };
  return JSON.stringify(save);
}

test('a finished game: Way Chart, a task under way, and a rematch turned down and then taken', async ({ page }) => {
  const problems = complaints(page);
  await page.addInitScript((save) => localStorage.setItem('critter-quest-save', save), championSave());
  await open(page);
  await continueGame(page);
  await expect(page.locator('#dialog')).toContainText('the road east of Driftquay is open!'); // once, for a save this old
  await closeDialog(page);
  await expect(page.locator('#dialog')).toBeHidden();

  await page.keyboard.press('KeyX');
  await fromMenu(page, 'Way Chart');
  await expect(page.locator('.s-chart button')).toHaveText(['Driftquay', 'Mosswick']);
  await button(page, 'Back').click();
  await fromMenu(page, 'Tasks');
  await expect(page.locator('.s-task')).toContainText('Three Cork Floats');
  await button(page, 'Back').click();
  await button(page, 'Resume').click();
  await expect(page.locator('#screens')).toBeHidden();

  // Talk to Keeper Wren: the offer is a Yes or No question, shown once the words have all appeared.
  const choice = (text: string) => page.locator('#dialog .choice button', { hasText: text });
  await page.keyboard.press('Enter');
  await expect(page.locator('#dialog')).toContainText('CARE FOR A REMATCH?');
  await choice('No').click();
  await expect(page.locator('#dialog')).toContainText('ANOTHER TIME, THEN.');
  await closeDialog(page);
  await expect(page.locator('#dialog')).toBeHidden();

  await page.keyboard.press('Enter');
  await expect(page.locator('#dialog')).toContainText('CARE FOR A REMATCH?');
  await choice('Yes').click();
  await expect(battle(page)).toContainText('Keeper Wren wants a battle!', { timeout: 10000 });

  expect(problems).toEqual([]);
});

test('a version 2 save, exactly as the two-town game wrote it: Continue keeps everything, and saving makes it version 3', async ({ page }) => {
  const problems = complaints(page);
  const text = readFileSync('src/logic/fixtures/save-v2-finished.json', 'utf8');
  const old = JSON.parse(text);
  expect(old.version).toBe(2);
  await page.goto('/');
  await page.evaluate((save) => localStorage.setItem('critter-quest-save', save), text);
  await play(page);
  await expect(button(page, 'Continue')).toContainText('Bonfang Lv 34 · Driftquay · 10 caught');
  await continueGame(page);
  await expect(page.locator('#dialog')).toContainText('the road east of Driftquay is open!');
  await closeDialog(page);
  await expect(page.locator('#dialog')).toBeHidden();

  await page.keyboard.press('KeyX');
  await button(page, 'Team').click();
  for (const name of ['Bonfang', 'Rushstilt', 'Pipwing', 'Mossop', 'Tidecap']) await expect(page.locator('.s-screen')).toContainText(name);
  await page.keyboard.press('KeyX');
  await fromMenu(page, 'Badges');
  await expect(page.locator('.s-badge:not(.s-unwon) .s-label')).toHaveText(['Gale Badge', 'Anchor Badge']);
  await button(page, 'Back').click();
  await fromMenu(page, 'Save');
  await button(page, 'Save game').click();
  await expect(page.locator('.s-note')).toHaveText('Game saved.');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('critter-quest-save')!));
  expect(saved).toEqual({ version: 3, player: { ...old.player, told: ['eastRoad'] }, where: old.where });
  expect(problems).toEqual([]);
});

test('the road east: news of it once, up to Heather Climb, and a save there', async ({ page }) => {
  const problems = complaints(page);
  const save = JSON.parse(readFileSync('src/logic/fixtures/save-v2-finished.json', 'utf8'));
  save.where = { map: 'driftquay', x: 13, y: 7, facing: 'right' };
  await page.goto('/');
  await page.evaluate((text) => localStorage.setItem('critter-quest-save', text), JSON.stringify(save));
  await play(page);
  await continueGame(page);
  await expect(page.locator('#dialog')).toContainText('the road east of Driftquay is open!');
  await closeDialog(page);

  await page.keyboard.down('ArrowRight');
  await expect(page.locator('#toast')).toHaveText('Heather Climb', { timeout: 30_000 });
  await page.keyboard.up('ArrowRight');
  await page.waitForTimeout(400);

  // On the Way Chart it is a road: the star stands by it, and only the two towns can be picked.
  await page.keyboard.press('KeyX');
  await fromMenu(page, 'Way Chart');
  await expect(page.locator('.s-chart')).toContainText('★ Heather Climb');
  await expect(page.locator('.s-chart button')).toHaveText(['Driftquay', 'Mosswick']);
  await button(page, 'Back').click();
  await fromMenu(page, 'Save');
  await button(page, 'Save game').click();
  await expect(page.locator('.s-note')).toHaveText('Game saved.');

  await page.reload();
  await play(page);
  await continueGame(page);
  await expect(page.locator('#toast')).toHaveText('Heather Climb');
  await expect(page.locator('#dialog')).toBeHidden(); // told already
  expect(problems).toEqual([]);
});

/** Loads the finished game, told of the road east and in low graphics, standing at a place, its lead at a level if given. */
async function startAt(page: Page, map: string, x: number, y: number, facing: string, level?: number, won: { badges?: string[]; beaten?: string[]; quests?: Record<string, string>; found?: string[] } = {}): Promise<void> {
  const save = JSON.parse(readFileSync('src/logic/fixtures/save-v2-finished.json', 'utf8'));
  save.where = { map, x, y, facing };
  save.player.told = ['eastRoad'];
  save.player.badges.push(...won.badges ?? []);
  save.player.beaten.push(...won.beaten ?? []);
  Object.assign(save.player.quests, won.quests);
  save.player.floats.push(...won.found ?? []);
  if (level) Object.assign(save.player.party[0], { level, xp: level ** 3, hp: 999 }); // loading brings the HP down to the most it can be
  await page.goto('/');
  await page.evaluate((text) => {
    localStorage.setItem('samahith-quality', 'low');
    localStorage.setItem('critter-quest-save', text);
  }, JSON.stringify(save));
  await page.reload();
  await play(page);
  await continueGame(page);
}

test('battle menus on small phones: nothing covers the HP panels, and the pad brings every choice into view', async ({ browser }) => {
  const page = await browser.newPage({ hasTouch: true, isMobile: true, baseURL: 'http://localhost:4173', viewport: { width: 320, height: 568 } }); // the touch pads take room too
  const problems = complaints(page);
  await startAt(page, 'kilnscarHall', 5, 2, 'up', 80, { badges: ['anvil'], beaten: ['kiln-ingle'] });
  await page.keyboard.press('Enter');
  await page.locator('#dialog .choice button', { hasText: 'Yes' }).click();
  await expect(battle(page)).toContainText('Leader Ingle wants a battle!', { timeout: 10_000 });
  const menu = page.locator('.bui.menu-open .bui-menu');
  await expect(async () => {
    await page.keyboard.press('Enter');
    await expect(menu).toBeVisible({ timeout: 300 });
  }).toPass({ timeout: 30_000 });

  for (const choice of [null, 'Fight', 'Item', 'Team']) {
    if (choice) await menu.locator('.item', { hasText: choice }).click();
    for (const [width, height] of [[320, 480], [360, 640], [390, 844], [568, 320], [640, 360], [667, 375], [844, 390], [320, 568]]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(150);
      const faults = await page.evaluate(() => {
        const shown = ['.bui-panel.foe', '.bui-panel.mine', '.bui-msg', '.bui-info', '.bui-menu'].flatMap((part) => {
          const box = document.querySelector(`.bui:not([inert]) ${part}`)?.getBoundingClientRect();
          return box?.width ? [{ part, box }] : [];
        });
        const covered = shown.flatMap(({ part, box: a }, i) => shown.slice(i + 1)
          .filter(({ box: b }) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1)
          .map((other) => `${other.part} covers ${part}`));
        const menu = shown.find(({ part }) => part === '.bui-menu')!.box;
        return menu.height < 100 ? [...covered, `the menu is only ${Math.round(menu.height)} pixels high`] : covered;
      });
      expect.soft(faults, `${choice ?? 'the first menu'} at ${width}x${height}`).toEqual([]);
    }
    if (choice === 'Team') {
      for (let i = 0; i < 5; i++) await page.locator('#pad [data-button="down"]').tap();
      await expect(menu.locator('.item').last()).toHaveClass(/sel/);
      await expect(menu.locator('.item').last()).toBeInViewport({ ratio: 0.95 });
    }
    if (choice) await page.keyboard.press('KeyX');
  }
  expect(problems).toEqual([]);
});

test('Kilnscar: in at the open gate, the Way Chart at every size, a rest, and a save there', async ({ page }) => {
  const problems = complaints(page);
  await startAt(page, 'climb', 7, 2, 'up');
  await walkNorthTo(page, 'Kilnscar');

  await page.keyboard.press('KeyX');
  await fromMenu(page, 'Way Chart');
  await expect(page.locator('.s-chart button')).toHaveText(['★ Kilnscar', 'Driftquay', 'Mosswick']);
  for (const [width, height] of [[320, 568], [390, 844], [500, 540], [900, 520], [844, 390], [568, 320], [1024, 600], [1920, 1080], [1280, 720]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(150);
    const hidden = await page.locator('.s-chart-panel').evaluate((panel) => panel.scrollHeight - panel.clientHeight);
    expect(hidden, `pixels of the chart cut off at ${width}x${height}`).toBeLessThanOrEqual(0);
  }

  // Travel sets the player down at the Rest House door. In, up to the nurse, and rest.
  await button(page, 'Kilnscar').click();
  await expect(page.locator('#screens')).toBeHidden();
  await page.waitForTimeout(400);
  await walkNorthTo(page, 'Rest House');
  await walk(page, 'ArrowUp', 6);
  await page.keyboard.press('Enter');
  await expect(page.locator('#dialog')).toContainText('KILNSCAR REST HOUSE');
  for (let i = 0; i < 4 && !(await page.locator('#dialog').textContent())?.includes('fully restored'); i++) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(250);
  }
  await expect(page.locator('#dialog')).toContainText('fully restored');
  await closeDialog(page);

  await page.keyboard.press('KeyX');
  await fromMenu(page, 'Save');
  await button(page, 'Save game').click();
  await expect(page.locator('.s-note')).toHaveText('Game saved.');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('critter-quest-save')!));
  expect(saved.where.map).toBe('kilnscarRest');
  expect(saved.player.restHouse).toBe('kilnscarRest');
  expect(saved.player.visited).toEqual(['town', 'driftquay', 'kilnscar']);
  await page.reload();
  await play(page);
  await continueGame(page);
  await expect(page.locator('#toast')).toHaveText('Rest House');
  expect(problems).toEqual([]);
});

test('Kilnscar: the shop sells seven items, with the note always in sight', async ({ page }) => {
  const problems = complaints(page);
  await startAt(page, 'kilnscarShop', 4, 3, 'up');
  await page.keyboard.press('Enter');
  await expect(page.locator('#dialog')).toContainText('WHAT CAN I GET YOU?');
  await closeDialog(page);
  await expect(heading(page)).toHaveText('Shop');
  await expect(page.locator('.s-row .s-label'))
    .toHaveText(['Snare', 'Braid Snare', 'Riveted Snare', 'Tonic', 'Big Tonic', 'Kettle Tonic', 'Wake Salts']);
  await button(page, 'Riveted Snare').click();
  await expect(page.locator('.s-note')).toHaveText('You bought a Riveted Snare!');
  for (const [width, height] of [[1280, 720], [1366, 768], [390, 844], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(150);
    await expect(page.locator('.s-note'), `${width}x${height}`).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.s-coins'), `${width}x${height}`).toBeInViewport({ ratio: 1 });
  }
  expect(problems).toEqual([]);
});

test('Kilnscar: a side quest turned down and then taken, a bell found, a hook delivered, and all six on the Tasks screen', async ({ browser }) => {
  const page = await browser.newPage({ hasTouch: true, isMobile: true, baseURL: 'http://localhost:4173', viewport: { width: 1280, height: 720 } });
  const problems = complaints(page);
  const dialog = page.locator('#dialog');
  const answer = (text: string) => page.locator('#dialog .choice button', { hasText: text });

  await startAt(page, 'kilnscar', 3, 10, 'left');
  await page.keyboard.press('Enter');
  await expect(dialog).toContainText("I'M SENARA");
  await answer('No').click();
  await expect(dialog).toContainText('PERHAPS ANOTHER TIME.');
  await closeDialog(page);
  await page.keyboard.press('Enter');
  await answer('Yes').click();
  await expect(dialog).toContainText('GLINT OF BRASS');
  await closeDialog(page);

  // The last bell, one step away, behind the lone rock on Heather Climb.
  const all = { ledger: 'active', bells: 'active', pages: 'active', hook: 'active' };
  await startAt(page, 'climb', 14, 19, 'up', undefined, { quests: all, found: ['bell-ford', 'bell-ridge'] });
  await walk(page, 'ArrowUp', 1);
  await expect(dialog).toContainText('You found the last flock bell! Take them back to Senara.');
  await closeDialog(page);

  await page.keyboard.press('KeyX');
  await fromMenu(page, 'Tasks');
  const cards = page.locator('.s-task');
  await expect(cards).toHaveCount(6);
  await expect(page.locator('.s-task.s-unwon .s-label')).toHaveText(['The Sealed Note']);
  await expect(cards.nth(3)).toContainText('Go back to Senara in Kilnscar.');
  for (const [width, height] of [[320, 568], [360, 640], [390, 844], [568, 320], [640, 360], [667, 375], [844, 390], [1366, 768], [1920, 1080], [1280, 720]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(150);
    const faults = await page.evaluate(() => {
      const panel = document.querySelector('.s-tasks-panel')!;
      const list = panel.querySelector('.s-list')!;
      const inside = (part: Element, whole: Element) => {
        const [a, b] = [part.getBoundingClientRect(), whole.getBoundingClientRect()];
        return a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1;
      };
      const reached = [...list.children].filter((card) => {
        card.scrollIntoView({ block: 'nearest' });
        return inside(card, list) && inside(list, panel);
      });
      const lines = [...list.children].map((card) => [...card.querySelectorAll('span')].map((s) => s.getBoundingClientRect().left));
      return [
        !inside(panel, document.querySelector('#screen')!) && 'the panel leaves the game area',
        !inside(panel.querySelector('.s-btn')!, panel) && 'Back is out of sight',
        reached.length < 6 && `only ${reached.length} cards can be read whole`,
        list.scrollWidth > list.clientWidth && 'the cards are too wide',
        lines.some((lefts) => new Set(lefts).size > 1) && 'a card is split into columns',
      ].filter(Boolean);
    });
    expect(faults, `${width}x${height}`).toEqual([]);
  }
  await button(page, 'Back').click();
  await fromMenu(page, 'Save');
  await button(page, 'Save game').click();
  await expect(page.locator('.s-note')).toHaveText('Game saved.');
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('critter-quest-save')!).player);
  expect((await saved()).floats).toEqual(['float-rocks', 'float-pool', 'bell-ford', 'bell-ridge', 'bell-rock']);
  expect((await saved()).quests).toEqual({ note: 'done', floats: 'active', ...all });

  // Hollis takes the hook first, and then talks of the floats as before.
  await startAt(page, 'driftquay', 12, 4, 'up', undefined, { quests: all });
  await page.keyboard.press('Enter');
  await expect(dialog).toContainText('MY BOAT HOOK FROM TIBB!');
  await expect(dialog).toContainText('You got 2 × Wake Salts, 350 coins.');
  await closeDialog(page);
  await page.keyboard.press('Enter');
  await expect(dialog).toContainText('STILL A FLOAT SHORT?');
  expect(problems).toEqual([]);
});

test('Kilnscar: the rematch with Leader Ingle, asked on phones, turned down, then won once with no badge or ending', async ({ browser }) => {
  const page = await browser.newPage({ hasTouch: true, isMobile: true, baseURL: 'http://localhost:4173' }); // the touch pads take room too
  const problems = complaints(page);
  await startAt(page, 'kilnscarHall', 5, 2, 'up', 80, { badges: ['anvil'], beaten: ['kiln-ingle'] });
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('critter-quest-save')!).player);
  const before = await saved();
  const choice = (text: string) => page.locator('#dialog .choice button', { hasText: text });

  await page.keyboard.press('Enter');
  await expect(page.locator('#dialog')).toContainText('CARE FOR A REMATCH?');
  await expect(choice('No')).toBeVisible();
  for (const [width, height] of [[320, 568], [360, 640], [390, 844], [568, 320], [640, 360], [667, 375], [844, 390], [1280, 720]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(150);
    const faults = await page.evaluate(() => {
      const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      const inside = (a: DOMRect, b: DOMRect) => a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom;
      const [game, dialog, tools] = [box('#screen'), box('#dialog'), box('#tools')];
      const buttons = [...document.querySelectorAll('#dialog .choice button')].map((b) => b.getBoundingClientRect());
      return [
        !inside(dialog, game) && 'the box is outside the game area',
        !buttons.every((b) => inside(b, dialog)) && 'a button is outside the box',
        !buttons.every((b) => b.height >= 44 && b.width >= 44) && 'a button is too small for a thumb',
        dialog.top < tools.bottom && dialog.right > tools.left && 'the tool buttons cover the box',
      ].filter(Boolean);
    });
    expect(faults, `${width}x${height}`).toEqual([]);
  }
  await choice('No').click();
  await expect(page.locator('#dialog')).toContainText('ANOTHER TIME, THEN.');
  await closeDialog(page);

  await page.keyboard.press('Enter');
  await choice('Yes').click();
  await expect(battle(page)).toContainText('Leader Ingle wants a battle!', { timeout: 10_000 });
  await fight(page);
  await expect(page.locator('#toast')).toHaveText('Kilnscar Trial Hall'); // straight back to the hall
  await expect(page.locator('.s-credits')).toHaveCount(0);

  await page.keyboard.press('Enter');
  await expect(page.locator('#dialog')).toContainText('MY FIRE IS ALWAYS LIT FOR YOU.');
  await expect(page.locator('#dialog')).not.toContainText('REMATCH');
  await closeDialog(page);
  await page.keyboard.press('KeyX');
  await fromMenu(page, 'Save');
  await button(page, 'Save game').click();
  await expect(page.locator('.s-note')).toHaveText('Game saved.');
  const after = await saved();
  expect(after.money).toBe(before.money + 1200);
  expect(after.badges).toEqual(before.badges);
  expect(after.beaten).toEqual(before.beaten);
  expect(after.rematched).toEqual([...before.rematched, 'kiln-ingle']);
  expect(problems).toEqual([]);
});

test('Kilnscar: in at the Trial Hall door, Leader Ingle beaten, the ending, three badges, and a save', async ({ page }) => {
  const problems = complaints(page);
  await startAt(page, 'kilnscar', 7, 5, 'up', 70);
  await walkNorthTo(page, 'Kilnscar Trial Hall');
  await walk(page, 'ArrowUp', 11); // up the middle, between the channels, to Leader Ingle
  await page.keyboard.press('Enter');
  await expect(page.locator('#dialog')).toContainText('I AM INGLE');
  await closeDialog(page);
  await expect(battle(page)).toContainText('Leader Ingle wants a battle!', { timeout: 10_000 });
  await fight(page);

  // The ending names everything there is, and the badge is celebrated in the hall after it.
  await expect(page.locator('.s-credits')).toContainText('3 towns, 3 routes, 3 Trial Halls and 3 badges', { timeout: 15_000 });
  await button(page, 'Keep playing').click();
  await expect(page.locator('#toast')).toHaveText('Anvil Badge!');
  await expect(page.locator('#dialog')).toContainText('The Anvil Badge is yours!');
  await closeDialog(page);

  await page.keyboard.press('KeyX');
  await fromMenu(page, 'Badges');
  await expect(page.locator('.s-badge .s-label')).toHaveText(['Gale Badge', 'Anchor Badge', 'Anvil Badge']);
  await expect(page.locator('.s-unwon')).toHaveCount(0);
  for (const [width, height] of [[320, 568], [360, 640], [390, 844], [568, 320], [667, 375], [844, 390], [1366, 768], [1920, 1080], [1280, 720]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(150);
    for (const part of [...await page.locator('.s-badge').all(), button(page, 'Back')]) {
      await expect(part, `${width}x${height}`).toBeInViewport({ ratio: 1 });
    }
  }
  await button(page, 'Back').click();
  await fromMenu(page, 'Way Chart');
  for (const town of ['Mosswick', 'Driftquay', 'Kilnscar']) await expect(page.locator('.s-chart')).toContainText(town);
  await button(page, 'Back').click();
  await fromMenu(page, 'Save');
  await button(page, 'Save game').click();
  await expect(page.locator('.s-note')).toHaveText('Game saved.');

  await page.reload();
  await play(page);
  await continueGame(page);
  await expect(page.locator('#toast')).toHaveText('Kilnscar Trial Hall');
  await expect(page.locator('#dialog')).toBeHidden(); // the ending and the celebration came once
  const { player, where } = await page.evaluate(() => JSON.parse(localStorage.getItem('critter-quest-save')!));
  expect(player.badges).toEqual(['gale', 'anchor', 'anvil']);
  expect(player.beaten).toContain('kiln-ingle');
  expect(where.map).toBe('kilnscarHall');
  expect(problems).toEqual([]);
});
