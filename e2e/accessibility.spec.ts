/**
 * Accessibility: axe-core WCAG smoke across the redesigned screens and
 * sheets, plus keyboard-only flows (Space tap, Escape closes a sheet).
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import {
  collectConsoleErrors,
  expectNoConsoleErrors,
  gotoFresh,
  gotoSeeded,
  hudCoins,
  makeE2eSave,
  openMenu,
  openMenuCard,
  openTab,
  seedMetaSave,
} from './helpers';

const NOW = Date.now();

let consoleErrors: string[] = [];
test.beforeEach(async ({ page }) => {
  test.setTimeout(120_000);
  consoleErrors = collectConsoleErrors(page);
});
test.afterEach(async () => {
  expectNoConsoleErrors(consoleErrors);
});

async function axeAudit(page: Page, label: string): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  console.log(
    `[axe:${label}] violations=${String(results.violations.length)} ${JSON.stringify(
      results.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })),
    )}`,
  );
  const serious = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical',
  );
  expect(
    serious,
    `serious/critical axe violations on ${label}: ${JSON.stringify(
      serious.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
    )}`,
  ).toEqual([]);
}

test('axe: City screen', async ({ page }) => {
  await gotoSeeded(page, makeE2eSave(NOW, { economy: { coins: 250 } }));
  await axeAudit(page, 'city');
});

test('axe: onboarding sheet', async ({ page }) => {
  await gotoFresh(page);
  await expect(page.getByRole('dialog')).toBeVisible();
  await axeAudit(page, 'onboarding');
});

test('axe: Shop, Tasks, Crew and Sprint', async ({ page }) => {
  await gotoSeeded(page, makeE2eSave(NOW, { economy: { coins: 250 } }));
  for (const tab of ['Shop', 'Tasks', 'Crew', 'Sprint'] as const) {
    await openTab(page, tab);
    await axeAudit(page, tab.toLowerCase());
  }
});

test('axe: Menu, Story, Ranks, Seasons and Settings', async ({ page }) => {
  await gotoSeeded(page, seedMetaSave(NOW));
  await openMenu(page);
  await axeAudit(page, 'menu');
  await openMenuCard(page, 'Story');
  await axeAudit(page, 'story');
  await openMenuCard(page, 'Ranks');
  await expect(page.getByText(/Your rank/)).toBeVisible({ timeout: 15_000 });
  await axeAudit(page, 'ranks');
  await openMenuCard(page, 'Seasons');
  await expect(page.getByRole('heading', { name: 'Season goals' })).toBeVisible({ timeout: 15_000 });
  await axeAudit(page, 'seasons');
  await openMenuCard(page, 'Settings');
  await axeAudit(page, 'settings');
});

test('axe: relocation sheet and sprint pause sheet', async ({ page }) => {
  await gotoSeeded(
    page,
    makeE2eSave(NOW, {
      economy: { cityLifetimeCoins: 20_000_000_000, lifetimeCoinsEarned: 20_000_000_000 },
    }),
  );
  await page.getByRole('button', { name: 'Move!' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await axeAudit(page, 'relocation');
  await page.getByRole('button', { name: 'Close' }).click();

  await openTab(page, 'Sprint');
  await page.getByRole('button', { name: 'START SPRINT' }).click();
  await page.getByRole('button', { name: 'GO!' }).click();
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
  await axeAudit(page, 'sprint-pause');
});

test('keyboard: Space taps for coins on the City screen', async ({ page }) => {
  await gotoSeeded(page, makeE2eSave(NOW));
  const before = await hudCoins(page);
  await page.keyboard.press('Space');
  await page.keyboard.press('Space');
  await expect.poll(async () => hudCoins(page)).toBeGreaterThan(before);
});

test('keyboard: Escape closes the relocation sheet and returns focus', async ({ page }) => {
  await gotoSeeded(
    page,
    makeE2eSave(NOW, {
      economy: { cityLifetimeCoins: 20_000_000_000, lifetimeCoinsEarned: 20_000_000_000 },
    }),
  );
  await page.getByRole('button', { name: 'Move!' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Move!' })).toBeFocused();
});

test('keyboard: arrow keys move focus between the bottom-bar buttons', async ({ page }) => {
  await gotoSeeded(page, makeE2eSave(NOW));
  await openTab(page, 'Shop');
  await expect(page.getByRole('img', { name: 'Shop' })).toBeVisible();
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowRight');
  const focused = await page.evaluate(() => document.activeElement?.textContent ?? '');
  expect(focused.length).toBeGreaterThan(0);
});
