/** Hustle Sprint: lobby, starting a run, pausing, quitting and the records. */
import { expect, test } from '@playwright/test';
import {
  collectConsoleErrors,
  expectNoConsoleErrors,
  gotoSeeded,
  makeE2eSave,
  openTab,
  readSave,
} from './helpers';

const NOW = Date.now();

let consoleErrors: string[] = [];
test.beforeEach(async ({ page }) => {
  consoleErrors = collectConsoleErrors(page);
});
test.afterEach(async () => {
  expectNoConsoleErrors(consoleErrors);
});

test('lobby shows the stage, the rules and the start button', async ({ page }) => {
  await gotoSeeded(page, makeE2eSave(NOW, { sprint: { stage: 2, wins: 3, bestScore: 900 } }));
  await openTab(page, 'Sprint');
  await expect(page.getByRole('heading', { name: 'Stage 2' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'START SPRINT' })).toBeVisible();
  await expect(page.getByText('Best score')).toBeVisible();
  await expect(page.getByText('3 rounds of 60 seconds')).toBeVisible();
});

test('starting a run shows the round intro, GO! begins play and Pause freezes it', async ({ page }) => {
  await gotoSeeded(page, makeE2eSave(NOW));
  await openTab(page, 'Sprint');
  await page.getByRole('button', { name: 'START SPRINT' }).click();

  const intro = page.getByRole('dialog', { name: 'Round 1' });
  await expect(intro).toBeVisible();
  await expect(intro.getByText('Time')).toBeVisible();

  await page.getByRole('button', { name: 'GO!' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Pause' })).toBeEnabled();

  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Quit to city' })).toBeVisible();
});

test('tap to earn works inside a sprint round', async ({ page }) => {
  await gotoSeeded(page, makeE2eSave(NOW));
  await openTab(page, 'Sprint');
  await page.getByRole('button', { name: 'START SPRINT' }).click();
  await page.getByRole('button', { name: 'GO!' }).click();
  const stage = page.getByRole('button', { name: /Tap to earn/ });
  await stage.click();
  await stage.click();
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
});

test('Quit to city returns to the City screen without touching main-game records', async ({ page }) => {
  await gotoSeeded(page, makeE2eSave(NOW, { economy: { coins: 777 } }));
  await openTab(page, 'Sprint');
  await page.getByRole('button', { name: 'START SPRINT' }).click();
  await page.getByRole('button', { name: 'GO!' }).click();
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Quit to city' }).click();

  await expect(page.getByText(/TAP TO SELL/)).toBeVisible();
  const save = await readSave(page);
  expect(save?.economy.coins).toBe(777);
  expect(save?.sprint.wins).toBe(0);
});
