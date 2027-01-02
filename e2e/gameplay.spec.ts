/**
 * Core gameplay flows against the redesigned shell: onboarding, tapping,
 * buying, daily claims, moving city, persistence and storage failures.
 */
import { expect, test, type Page } from '@playwright/test';
import {
  collectConsoleErrors,
  expectNoConsoleErrors,
  gotoFresh,
  gotoSeeded,
  hudCoins,
  makeE2eSave,
  openMenu,
  openTab,
  readSave,
  rpSum,
  seedRaw,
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

async function completeOnboarding(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

test('onboarding: welcome sheet, then the core-loop tour starts', async ({ page }) => {
  await gotoFresh(page);
  await expect(page.getByRole('dialog', { name: 'Welcome to Market Hustle' })).toBeVisible();
  await page.getByRole('button', { name: 'Show me around' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Tour step 1 of 5' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Keep tapping' })).toBeDisabled();
  const tap = page.getByRole('button', { name: /Tap to earn/ });
  for (let i = 0; i < 12; i += 1) await tap.click();
  await expect(page.getByRole('group', { name: 'Tour step 2 of 5' })).toBeVisible();
  await expect(page.getByText(/TAP TO SELL/)).toBeVisible();
  await waitForSaved(page, (save) => save.onboarding.completed === true);
});

test('first visit to a page shows its own tour', async ({ page }) => {
  await gotoSeeded(page, makeE2eSave(NOW));
  await openTab(page, 'Shop');
  const tour = page.getByRole('group', { name: 'Tour step 1 of 1' });
  await expect(tour).toBeVisible();
  await expect(tour).toContainText('Upgrades');
  await tour.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('group', { name: /Tour step/ })).toHaveCount(0);
  const save = await waitForSaved(page, (s) => s.onboarding.tipsSeen.includes('tour-shop'));
  expect(save.onboarding.tipsSeen).toContain('tour-shop');
});

test('tapping the stage earns coins and tracks the tap counter', async ({ page }) => {
  await gotoSeeded(page, makeE2eSave(NOW));
  const before = await hudCoins(page);
  const tap = page.getByRole('button', { name: /Tap to earn/ });
  await tap.click();
  await tap.click();
  await expect.poll(async () => hudCoins(page)).toBeGreaterThan(before);
  const save = await waitForSaved(page, (s) => s.economy.counters.taps >= 2);
  expect(save.economy.counters.taps).toBeGreaterThanOrEqual(2);
});

test('buys Street Stand with the quick-buy card', async ({ page }) => {
  await gotoSeeded(page, makeE2eSave(NOW, { economy: { coins: 100 } }));
  await page.getByRole('button', { name: /^Buy Street Stand for/ }).click();
  const save = await waitForSaved(page, (s) => s.economy.levels[0] >= 1);
  expect(save.economy.levels[0]).toBe(1);
});

test('Shop: locked tiers show their unlock rule and ×10 buys ten levels', async ({ page }) => {
  await gotoSeeded(page, makeE2eSave(NOW, { economy: { coins: 100_000 } }));
  await openTab(page, 'Shop');
  await expect(page.getByRole('listitem', { name: 'Corner Shop' })).toContainText('Get Street Stand to Lv');
  await page.getByRole('button', { name: '×10', exact: true }).click();
  await page.getByRole('button', { name: /^Buy Street Stand for/ }).click();
  const save = await waitForSaved(page, (s) => s.economy.levels[0] >= 10);
  expect(save.economy.levels[0]).toBe(10);
});

test('Shop: an empty wallet disables the buy button', async ({ page }) => {
  await gotoSeeded(page, makeE2eSave(NOW));
  await openTab(page, 'Shop');
  await expect(page.getByRole('button', { name: /^Buy Street Stand for/ })).toBeDisabled();
});

test('Tasks: claims the daily streak reward and credits RP', async ({ page }) => {
  await gotoSeeded(page, makeE2eSave(NOW));
  await openTab(page, 'Tasks');
  await page.getByRole('button', { name: /Claim/ }).first().click();
  const save = await waitForSaved(page, (s) => rpSum(s) > 0);
  expect(rpSum(save)).toBeGreaterThan(0);
});

test('Tasks: a completed daily goal can be claimed', async ({ page }) => {
  await gotoSeeded(
    page,
    makeE2eSave(NOW, {
      daily: { counters: { taps: 10, levelsBought: 0, coinsEarned: 0, adsWatched: 0, offlineHauls: 0, boostMs: 0, sprintRounds: 0, sprintWins: 0 } },
    }),
  );
  await openTab(page, 'Tasks');
  await expect(page.getByText('Tap the market')).toBeVisible();
  const before = await readSave(page);
  await page.getByRole('button', { name: /^\+5/ }).first().click();
  const save = await waitForSaved(page, (s) => rpSum(s) > (before ? rpSum(before) : 0));
  expect(rpSum(save)).toBeGreaterThan(before ? rpSum(before) : 0);
});

test('moving city: Move! opens the relocation sheet and Move now relocates', async ({ page }) => {
  await gotoSeeded(
    page,
    makeE2eSave(NOW, {
      economy: { cityLifetimeCoins: 20_000_000_000, lifetimeCoinsEarned: 20_000_000_000 },
    }),
  );
  await page.getByRole('button', { name: 'Move!' }).click();
  await expect(page.getByRole('dialog', { name: /^Move to / })).toBeVisible();
  await page.getByRole('button', { name: 'Move now' }).click();
  const save = await waitForSaved(page, (s) => s.economy.relocationCount === 1);
  expect(save.economy.relocationCount).toBe(1);
});

test('progress survives a reload', async ({ page }) => {
  await gotoSeeded(page, makeE2eSave(NOW, { economy: { coins: 100 } }));
  await page.getByRole('button', { name: /^Buy Street Stand for/ }).click();
  await waitForSaved(page, (s) => s.economy.levels[0] >= 1);
  await page.reload();
  await expect(page.getByText(/TAP TO SELL/)).toBeVisible();
  await openTab(page, 'Shop');
  await expect(page.getByRole('listitem', { name: 'Street Stand' })).toContainText('Lv 1');
});

test('a corrupt save resets fresh and shows the damaged banner', async ({ page }) => {
  await seedRaw(page, 'market-hustle:save:v1', '{not json');
  await page.goto('/');
  await expect(page.getByText(/damaged/i)).toBeVisible({ timeout: 10_000 });
});

test('New game: confirming erases progress but keeps settings', async ({ page }) => {
  await gotoSeeded(
    page,
    makeE2eSave(NOW, {
      economy: { coins: 5000 },
      settings: { sfx: false, music: true, reduceMotion: false },
    }),
  );
  await openMenu(page);
  await page.getByRole('button', { name: /^Settings/ }).click();
  await page.getByRole('button', { name: 'Reset progress' }).click();
  await expect(page.getByRole('dialog', { name: 'Start over?' })).toBeVisible();
  await page.getByRole('button', { name: 'Erase progress' }).click();
  const save = await waitForSaved(page, (s) => s.economy.coins === 0);
  expect(save.settings.sfx).toBe(false);
});

test('storage that throws shows the session banner and the game still plays', async ({ page }) => {
  await page.addInitScript(() => {
    const fail = (): never => {
      throw new Error('storage unavailable');
    };
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get: () => ({ getItem: fail, setItem: fail, removeItem: fail }),
    });
  });
  await page.goto('/');
  await expect(page.getByText(/can’t be saved in this session/i)).toBeVisible({ timeout: 10_000 });
  await page.getByRole('button', { name: 'Skip' }).click().catch(() => undefined);
  const tap = page.getByRole('button', { name: /Tap to earn/ });
  await tap.click();
  await expect(page.getByText(/TAP TO SELL/)).toBeVisible();
});
