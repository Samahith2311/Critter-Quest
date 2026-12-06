import { expect, test, type Page } from '@playwright/test';

/**
 * One playthrough of the production build with the keyboard and mouse only (it has no test hooks):
 * new game, pick a starter, walk to Fernway Route, fight in the tall grass, save, reload, and continue.
 */

/** Holds an arrow key for about `steps` tiles (a step takes 180 ms). */
async function walk(page: Page, key: string, steps: number): Promise<void> {
  await page.keyboard.down(key);
  await page.waitForTimeout(steps * 180 + 60);
  await page.keyboard.up(key);
  await page.waitForTimeout(150);
}

const dialogOpen = (page: Page) => page.locator('#dialog').isVisible();
const inBattle = (page: Page) => page.locator('.bui').isVisible();

/** Reads on through any dialogue in the world. */
async function closeDialog(page: Page): Promise<void> {
  for (let i = 0; i < 12 && (await dialogOpen(page)); i++) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(250);
  }
}

test('new game, starter, walk, battle, save, reload, continue', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') problems.push(`${message.type()}: ${message.text()}`);
  });

  await page.goto('/');
  await page.getByRole('button', { name: 'PLAY' }).click();

  // New game and the first starter.
  await page.locator('.s-btn', { hasText: 'New Game' }).click();
  await expect(page.locator('.s-starter .s-heading')).toHaveText('Choose your first critter');
  await page.locator('.s-card').first().click();
  await page.locator('.s-btn', { hasText: 'Yes' }).click();
  await expect(page.locator('#screens')).toBeHidden();
  await closeDialog(page);

  // Up the path out of Mosswick to Fernway Route.
  await walk(page, 'ArrowUp', 9);
  await expect(page.locator('#toast')).toHaveText('Fernway Route', { timeout: 5000 });
  await closeDialog(page);

  // Up and down the tall grass until something leaps out.
  for (let i = 0; i < 40 && !(await inBattle(page)); i++) {
    await walk(page, i % 2 ? 'ArrowDown' : 'ArrowUp', 3);
  }
  await expect(page.locator('.bui')).toBeVisible({ timeout: 5000 });

  // Fight with the first move until the battle is over (won, lost, or the foe got away).
  for (let i = 0; i < 80 && (await inBattle(page)); i++) {
    const menu = page.locator('.bui.menu-open .bui-menu');
    if (await menu.isVisible()) {
      const fight = menu.locator('.item', { hasText: 'Fight' });
      if (await fight.isVisible()) await fight.click();
      else await menu.locator('.item:not(.off)').first().click(); // a move, a creature to send out, or a move to forget
    } else {
      await page.keyboard.press('Enter');
    }
    await page.waitForTimeout(350);
  }
  await expect(page.locator('.bui')).toHaveCount(0, { timeout: 15000 });
  // Read on through any message after the battle.
  await page.waitForTimeout(800);
  await closeDialog(page);

  // Save from the menu.
  await page.keyboard.press('KeyX');
  await page.locator('.s-btn', { hasText: 'Save' }).click();
  await page.locator('.s-btn', { hasText: 'Save game' }).click();
  await expect(page.locator('.s-note')).toHaveText('Game saved.');
  const lead = await page.evaluate(() => JSON.parse(localStorage.getItem('critter-quest-save')!).player.party[0].species as string);

  // Reload and continue.
  await page.reload();
  await page.getByRole('button', { name: 'PLAY' }).click();
  const resume = page.locator('.s-btn', { hasText: 'Continue' });
  await expect(resume).toBeVisible();
  await resume.click();
  await expect(page.locator('#screens')).toBeHidden();
  await page.keyboard.press('KeyX');
  await page.locator('.s-btn', { hasText: 'Team' }).click();
  await expect(page.locator('.s-screen')).toContainText(new RegExp(lead, 'i'));

  expect(problems).toEqual([]);
});
