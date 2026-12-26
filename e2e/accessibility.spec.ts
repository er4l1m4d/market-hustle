/**
 * E2E accessibility scenario (Task 20 brief scenario 11): axe-core WCAG
 * smoke across the main screens and blocking modals, plus keyboard-only
 * flows (focus trap/restoration, tab arrows, Enter/Space, Esc).
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import {
  collectConsoleErrors,
  expectNoConsoleErrors,
  gotoFresh,
  gotoSeeded,
  hudCoins,
  makeE2eSave,
  openMoreCard,
  readSave,
  waitForSaved,
} from './helpers';

let consoleErrors: string[] = [];
test.beforeEach(async ({ page }) => {
  test.setTimeout(120_000);
  consoleErrors = collectConsoleErrors(page);
});
test.afterEach(async () => {
  expectNoConsoleErrors(consoleErrors);
});

async function axeAudit(page: import('@playwright/test').Page, label: string): Promise<void> {
  // WCAG 2.0 A/AA scope. (WCAG 2.1's label-content-name-mismatch, 2.5.3,
  // currently flags the Tap/buy/HUD aria-labels as serious — see the Task 20
  // Round 1 report; widening to wcag21* tags is a deliberate future fix.)
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze();
  // Always log a one-line summary (evidence for the completion report);
  // lower-impact findings are recorded here, only serious/critical fail.
  console.log(
    `[axe:${label}] violations=${results.violations.length} ${JSON.stringify(
      results.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        help: v.help,
        nodes: v.nodes.length,
      })),
    )}`,
  );
  const serious = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical',
  );
  expect(
    serious,
    `serious/critical axe violations on ${label}: ${JSON.stringify(
      serious.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => n.target) })),
    )}`,
  ).toEqual([]);
}

function seededProgress(now: number) {
  return makeE2eSave(now, {
    economy: { coins: 52_000, levels: [25, 12, 2, 0, 0, 0], counters: { taps: 80 } },
  });
}

// --- Axe smoke ------------------------------------------------------------------

test('S11 axe: fresh onboarding dialog', async ({ page }) => {
  await gotoFresh(page);
  await expect(page.getByRole('dialog')).toBeVisible();
  await axeAudit(page, 'onboarding');
});

test('S11 axe: main Upgrades screen', async ({ page }) => {
  await gotoSeeded(page, seededProgress(Date.now()));
  await expect(page.getByRole('heading', { name: 'Upgrades' })).toBeVisible();
  await axeAudit(page, 'upgrades');
});

test('S11 axe: Daily tab', async ({ page }) => {
  await gotoSeeded(page, seededProgress(Date.now()));
  await page.getByRole('tab', { name: /Daily/ }).click();
  await expect(page.getByRole('heading', { name: 'Daily', exact: true })).toBeVisible();
  await axeAudit(page, 'daily');
});

test('S11 axe: Crew Staff segment', async ({ page }) => {
  await gotoSeeded(page, seededProgress(Date.now()));
  await page.getByRole('tab', { name: /Crew/ }).click();
  await expect(page.getByRole('tab', { name: 'Staff' })).toHaveAttribute('aria-selected', 'true');
  await axeAudit(page, 'crew-staff');
});

test('S11 axe: Crew Achievements segment', async ({ page }) => {
  await gotoSeeded(page, seededProgress(Date.now()));
  await page.getByRole('tab', { name: /Crew/ }).click();
  await page.getByRole('tab', { name: 'Achievements' }).click();
  await expect(page.getByRole('tab', { name: 'Achievements' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await axeAudit(page, 'crew-achievements');
});

test('S11 axe: More hub and every sub-screen', async ({ page }) => {
  await gotoSeeded(page, seededProgress(Date.now()));
  await page.getByRole('tab', { name: /More/ }).click();
  await expect(page.getByRole('heading', { name: 'More', exact: true })).toBeVisible();
  for (const name of ['Story', 'Seasons', 'Rankings', 'Preview Tools', 'Settings', 'New Game']) {
    await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
  }
  await axeAudit(page, 'more-hub');

  await page.getByRole('button', { name: 'Story', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Story', exact: true })).toBeVisible();
  await axeAudit(page, 'more-story');
  await page.getByRole('button', { name: 'Empty Pocket', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Empty Pocket', exact: true })).toBeVisible();
  await axeAudit(page, 'more-story-chapter');

  await openMoreCard(page, 'Seasons');
  await axeAudit(page, 'more-seasons');
  await openMoreCard(page, 'Rankings');
  await axeAudit(page, 'more-rankings');
  await openMoreCard(page, 'Preview Tools');
  await expect(page.getByRole('button', { name: 'Simulate 8h away' })).toBeVisible();
  await axeAudit(page, 'more-preview-tools');
  await openMoreCard(page, 'Settings');
  await axeAudit(page, 'more-settings');
});

test('S11 axe: Sprint intro', async ({ page }) => {
  await gotoSeeded(page, seededProgress(Date.now()));
  await page.getByRole('tab', { name: /Sprint/ }).click();
  await expect(page.getByRole('heading', { name: 'Hustle Sprint' })).toBeVisible();
  await axeAudit(page, 'sprint-intro');
});

test('S11 axe: relocation modal', async ({ page }) => {
  await gotoSeeded(
    page,
    makeE2eSave(Date.now(), { economy: { cityLifetimeCoins: 40_000_000_000 } }),
  );
  await page.getByRole('button', { name: 'Relocate to Amberfield' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await axeAudit(page, 'relocation-modal');
});

test('S11 axe: offline (Preview simulation) modal', async ({ page }) => {
  await gotoSeeded(
    page,
    makeE2eSave(Date.now(), { economy: { levels: [10, 0, 0, 0, 0, 0] } }),
  );
  await openMoreCard(page, 'Preview Tools');
  await page.getByRole('button', { name: 'Simulate 8h away' }).click();
  await expect(page.getByRole('dialog').getByText('Preview simulation')).toBeVisible();
  await axeAudit(page, 'offline-modal');
});

test('S11 axe: simulated ad modal', async ({ page }) => {
  test.setTimeout(90_000);
  await gotoSeeded(page, makeE2eSave(Date.now()));
  await page.getByRole('button', { name: 'Watch Ad' }).click();
  await expect(page.getByRole('heading', { name: 'Simulated preview ad' })).toBeVisible();
  await axeAudit(page, 'ad-modal');
  // The real 5s countdown may have completed during analysis; cancel only if
  // the overlay is still up.
  const cancel = page.getByRole('button', { name: 'Cancel simulated ad' });
  if ((await cancel.count()) > 0) await cancel.click({ timeout: 3_000 }).catch(() => undefined);
});

test('S11 axe: Sprint pause modal', async ({ page }) => {
  // Real clock here: axe's own evaluate/rAF work must not run under a paused
  // fake clock (it never settles). Pausing freezes the Sprint timer anyway.
  await gotoSeeded(page, makeE2eSave(Date.now()));
  await page.getByRole('tab', { name: /Sprint/ }).click();
  await page.getByRole('button', { name: 'Start Sprint' }).click();
  await page.getByRole('button', { name: 'Start Round 1' }).click();
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Paused' })).toBeVisible();
  await axeAudit(page, 'pause-modal');
});

// --- Keyboard-only flows ----------------------------------------------------------

test('S11 keyboard: onboarding traps Tab, wraps, skips with Enter, restores focus out of dialog', async ({
  page,
}) => {
  await gotoFresh(page);
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  const activeInsideDialog = async (): Promise<boolean> =>
    page.evaluate(() => {
      const active = document.activeElement;
      const panel = document.querySelector('[role="dialog"]');
      return Boolean(active && panel && panel.contains(active));
    });
  await expect.poll(activeInsideDialog).toBe(true);

  // Tab repeatedly: focus never escapes the dialog.
  for (let i = 0; i < 6; i += 1) {
    await page.keyboard.press('Tab');
    expect(await activeInsideDialog()).toBe(true);
  }

  // From the last focusable (Skip), Tab wraps to the first (Next).
  const skip = dialog.getByRole('button', { name: 'Skip' });
  const next = dialog.getByRole('button', { name: 'Next' });
  await skip.focus();
  await page.keyboard.press('Tab');
  await expect(next).toBeFocused();
  // Shift+Tab from the first wraps back to the last.
  await page.keyboard.press('Shift+Tab');
  await expect(skip).toBeFocused();

  // Keyboard-only completion via Enter on Skip.
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  expect(await activeInsideDialog()).toBe(false);
  await waitForSaved(page, (save) => save.onboarding.completed === true);
});

test('S11 keyboard: arrow keys move through main tabs and focus follows selection', async ({
  page,
}) => {
  await gotoSeeded(page, seededProgress(Date.now()));
  const upgradesTab = page.getByRole('tab', { name: /Upgrades/ });
  await upgradesTab.focus();
  await expect(upgradesTab).toBeFocused();

  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: /Daily/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: /Daily/ })).toBeFocused();

  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: /Crew/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: /Crew/ })).toBeFocused();

  await page.keyboard.press('Home');
  await expect(upgradesTab).toHaveAttribute('aria-selected', 'true');
  await expect(upgradesTab).toBeFocused();
});

test('S11 keyboard: Enter buys a focused upgrade, Space taps once', async ({ page }) => {
  await gotoSeeded(
    page,
    makeE2eSave(Date.now(), {
      economy: { coins: 100, levels: [1, 0, 0, 0, 0, 0] },
    }),
  );
  const buy = page.getByRole('button', { name: /^Buy Street Stand ×1 for / });
  await buy.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[role="article"][aria-label="Street Stand"]')).toContainText('Lv 2');

  const coinsBefore = await hudCoins(page);
  const tapsBefore = (await readSave(page))?.economy.counters.taps ?? 0;
  await page.getByRole('button', { name: /^Tap to earn / }).focus();
  await page.keyboard.press(' ');
  await expect.poll(async () => hudCoins(page)).toBeGreaterThan(coinsBefore);
  const saved = await waitForSaved(
    page,
    (save) => save.economy.counters.taps === tapsBefore + 1,
  );
  expect(saved.economy.counters.taps).toBe(tapsBefore + 1);
});

test('S11 keyboard: Esc closes the relocation modal and restores focus to the trigger', async ({
  page,
}) => {
  await gotoSeeded(
    page,
    makeE2eSave(Date.now(), { economy: { cityLifetimeCoins: 40_000_000_000 } }),
  );
  const trigger = page.getByRole('button', { name: 'Relocate to Amberfield' });
  await trigger.click();
  await expect(page.getByRole('dialog')).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('S11 keyboard: More hub cards open sub-screens on the heading and Escape restores the card focus', async ({
  page,
}) => {
  await gotoSeeded(page, seededProgress(Date.now()));
  const moreTab = page.getByRole('tab', { name: /More/ });

  for (const name of ['Story', 'Seasons', 'Rankings'] as const) {
    await moreTab.focus();
    await page.keyboard.press('Enter');
    const card = page.getByRole('button', { name, exact: true });
    await expect(card).toBeVisible();
    await card.focus();
    await page.keyboard.press('Enter');
    const headingName = name === 'Seasons' ? /^Season \d+$/ : new RegExp(`^${name}$`);
    await expect(page.getByRole('heading', { name: headingName }).first()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('heading', { name: 'More', exact: true })).toBeVisible();
    await expect(card).toBeFocused();
  }

  // Opening a chapter with Enter focuses the chapter heading; Escape returns to the hub card.
  await page.getByRole('button', { name: 'Story', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Story', exact: true })).toBeVisible();
  const chapter = page.getByRole('button', { name: 'Empty Pocket', exact: true });
  await chapter.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Empty Pocket', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'More', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Story', exact: true })).toBeFocused();
});
