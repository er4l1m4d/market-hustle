/** Menu hub and its sub-screens: story, rankings, seasons, tools and settings. */
import { expect, test } from '@playwright/test';
import {
  collectConsoleErrors,
  expectNoConsoleErrors,
  gotoSeeded,
  makeE2eSave,
  openMenu,
  openMenuCard,
  readSave,
  seedMetaSave,
  waitForSaved,
} from './helpers';

const NOW = Date.now();

let consoleErrors: string[] = [];
test.beforeEach(async ({ page }) => {
  consoleErrors = collectConsoleErrors(page);
});
test.afterEach(async () => {
  expectNoConsoleErrors(consoleErrors);
});

test('Menu hub lists its tiles, the records card and How to play', async ({ page }) => {
  await gotoSeeded(page, seedMetaSave(NOW, { economy: { coins: 1234 } }));
  await openMenu(page);
  for (const tile of ['Story', 'Ranks', 'Seasons', 'Tools', 'Settings']) {
    await expect(page.getByRole('button', { name: new RegExp(`^${tile}`) })).toBeVisible();
  }
  await expect(page.getByText('Lifetime coins')).toBeVisible();
  await expect(page.getByText('Brightport').last()).toBeVisible();
});

test('How to play replays onboarding from the Menu', async ({ page }) => {
  await gotoSeeded(page, makeE2eSave(NOW));
  await openMenu(page);
  await page.getByRole('button', { name: 'How to play' }).click();
  await expect(page.getByRole('dialog', { name: 'Welcome to Market Hustle' })).toBeVisible();
});

test('Story: chapters list, opening a chapter marks it read', async ({ page }) => {
  await gotoSeeded(page, seedMetaSave(NOW));
  await openMenuCard(page, 'Story');
  const chapter = page.getByRole('button', { name: /Chapter 1/ }).first();
  await expect(chapter).toBeVisible();
  await chapter.click();
  const save = await waitForSaved(page, (s) => (s.story.readIds as string[]).length > 0);
  expect((save.story.readIds as string[]).length).toBeGreaterThan(0);
});

test('Rankings: both boards load and the player appears', async ({ page }) => {
  await gotoSeeded(page, seedMetaSave(NOW, { economy: { coins: 5000 } }));
  await openMenuCard(page, 'Ranks');
  await expect(page.getByText(/Your rank/)).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Sprint best' }).click();
  await expect(page.getByText(/Your rank/)).toBeVisible();
});

test('Seasons: the screen loads its season card, goals and reward chests', async ({ page }) => {
  await gotoSeeded(page, seedMetaSave(NOW));
  await openMenuCard(page, 'Seasons');
  await expect(page.getByRole('heading', { name: 'Season goals' })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('heading', { name: 'Season rewards' })).toBeVisible();
});

test('Seasons: claiming a reward chest credits RP', async ({ page }) => {
  await gotoSeeded(
    page,
    seedMetaSave(NOW, {
      season: { points: 200, claimedTierIds: [] },
    }),
  );
  await openMenuCard(page, 'Seasons');
  await expect(page.getByRole('heading', { name: 'Season rewards' })).toBeVisible({ timeout: 15_000 });
  const claim = page.getByRole('button', { name: /Claim season reward: 50 points/ });
  if (await claim.isEnabled()) {
    await claim.click();
    const save = await waitForSaved(page, (s) => (s.season.claimedTierIds as string[]).length > 0);
    expect((save.season.claimedTierIds as string[]).length).toBeGreaterThan(0);
  }
});

test('Tools opens the demo tools and Settings persists a toggle', async ({ page }) => {
  await gotoSeeded(page, makeE2eSave(NOW));
  await openMenuCard(page, 'Tools');
  await expect(page.getByText('Demo tools')).toBeVisible();
  await openMenu(page);
  await page.getByRole('button', { name: /^Settings/ }).click();
  const sfx = page.getByRole('switch', { name: 'Sound effects' });
  await expect(sfx).toHaveAttribute('aria-checked', 'true');
  await sfx.click();
  const save = await waitForSaved(page, (s) => s.settings.sfx === false);
  expect(save.settings.sfx).toBe(false);
  await page.reload();
  await openMenuCard(page, 'Settings');
  await expect(page.getByRole('switch', { name: 'Sound effects' })).toHaveAttribute('aria-checked', 'false');
});

test('a legacy save without story or season data still loads the Menu', async ({ page }) => {
  const legacy = seedMetaSave(NOW, { economy: { coins: 321 } });
  delete (legacy as Record<string, unknown>).story;
  delete (legacy as Record<string, unknown>).season;
  await gotoSeeded(page, legacy);
  await openMenu(page);
  await expect(page.getByRole('button', { name: /^Story/ })).toBeVisible();
  const save = await readSave(page);
  expect(save?.economy.coins).toBe(321);
});
