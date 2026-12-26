/**
 * E2E meta-feature scenarios: Story chapters, Seasons goals/tiers/rollover,
 * Rankings boards, backdrop taps on More sub-screens, and the additive
 * pre-redesign save migration. All deterministic runs use the paused fake
 * clock at FAKE_NOW so countdowns and season boundaries never drift.
 */
import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import {
  FAKE_NOW,
  SAVE_KEY,
  bodyTextHas,
  collectConsoleErrors,
  expectNoConsoleErrors,
  findBackdropPoint,
  gotoSeeded,
  hudCoins,
  hudRp,
  installClock,
  makeE2eSave,
  openMoreCard,
  readSave,
  rpSum,
  seedMetaSave,
  seedRaw,
  seasonIndexAt,
  waitForDom,
  waitForSaved,
} from './helpers';

let consoleErrors: string[] = [];
test.beforeEach(async ({ page }) => {
  consoleErrors = collectConsoleErrors(page);
});
test.afterEach(async () => {
  expectNoConsoleErrors(consoleErrors);
});

/**
 * 2026-12-26 12:00 local is inside season index 12 (12 % 4 === 0), whose
 * rotating goal set includes "Claim daily goals".
 */
const GOAL_NOW = new Date(2026, 11, 26, 12, 0, 0).getTime();
const GOAL_SEASON_INDEX = 12;

async function expectNoMetaFallbacks(page: import('@playwright/test').Page): Promise<void> {
  expect(await bodyTextHas(page, 'Season data unavailable')).toBe(false);
  expect(await bodyTextHas(page, 'Ranking data unavailable')).toBe(false);
}

// --- Story ----------------------------------------------------------------------

test('Story: hub NEW badge, locked chapters show hints, reading clears NEW and persists', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await gotoSeeded(page, seedMetaSave(FAKE_NOW), { clockTime: FAKE_NOW });

  await page.getByRole('tab', { name: /More/ }).click();
  await expect(page.getByRole('heading', { name: 'More', exact: true })).toBeVisible();
  await expect(page.getByTestId('story-new-badge')).toBeVisible();

  await page.getByRole('button', { name: 'Story', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Story', exact: true })).toBeVisible();

  // Only the first chapter is unlocked; every other chapter is a locked group.
  await expect(page.getByRole('button', { name: 'Empty Pocket', exact: true })).toBeVisible();
  for (const locked of ['First Stall', 'First Hire', 'Moving Day', 'First Branch', 'Skyline']) {
    await expect(page.getByRole('button', { name: locked, exact: true })).toHaveCount(0);
    await expect(page.getByRole('group', { name: `${locked} (locked)` })).toBeVisible();
  }
  await expect(page.getByText('Unlock your first crew member.')).toBeVisible();
  await expect(page.getByTestId('story-new-badge-empty_pocket')).toBeVisible();

  await page.getByRole('button', { name: 'Empty Pocket', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Empty Pocket', exact: true })).toBeVisible();
  await expect(page.getByText('You have a few coins, one stall')).toBeVisible();
  await expect(page.locator('canvas[aria-label="Empty Pocket chapter card"]')).toBeVisible();

  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Story', exact: true })).toBeVisible();
  await expect(page.getByTestId('story-new-badge-empty_pocket')).toHaveCount(0);
  await expect(page.getByTestId('story-card-empty_pocket')).toContainText('Read');

  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'More', exact: true })).toBeVisible();
  await expect(page.getByTestId('story-new-badge')).toHaveCount(0);

  await page.clock.runFor(2_500);
  await waitForSaved(page, (save) => save.story.readIds.includes('empty_pocket'));

  await page.reload();
  await page.getByRole('tab', { name: /More/ }).click();
  await expect(page.getByTestId('story-new-badge')).toHaveCount(0);
  await page.getByRole('button', { name: 'Story', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Story', exact: true })).toBeVisible();
  await expect(page.getByTestId('story-new-badge-empty_pocket')).toHaveCount(0);
  await expect(page.getByTestId('story-card-empty_pocket')).toContainText('Read');
});

// --- Seasons --------------------------------------------------------------------

test('Seasons: claims a goal and the first reward tier, then persists across reload', async ({
  page,
}) => {
  test.setTimeout(120_000);
  expect(seasonIndexAt(GOAL_NOW)).toBe(GOAL_SEASON_INDEX);
  const save = seedMetaSave(GOAL_NOW, {
    season: {
      seasonIndex: GOAL_SEASON_INDEX,
      points: 25,
      counters: { dailyGoals: 5 },
    },
  });
  await gotoSeeded(page, save, { clockTime: GOAL_NOW });

  await openMoreCard(page, 'Seasons');
  const heading = `Season ${String(GOAL_SEASON_INDEX + 1)}`;
  await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
  await expect(page.getByText(/Season ends in /)).toBeVisible();
  await expectNoMetaFallbacks(page);
  expect(await hudRp(page)).toBe(0);

  await page.getByRole('button', { name: 'Claim goal: Claim daily goals' }).click();
  await expect(
    page.getByText('Season goal claimed: +10 Preview RP, +25 season points'),
  ).toBeVisible();
  await expect.poll(async () => hudRp(page)).toBe(10);
  await expect(page.getByText('50', { exact: true })).toBeVisible();
  const goalButton = page.getByRole('button', { name: 'Claim goal: Claim daily goals' });
  await expect(goalButton).toBeDisabled();
  await expect(goalButton).toHaveText('Claimed');

  await page.getByRole('button', { name: 'Claim season reward: 20 points' }).click();
  await expect(page.getByText('Season reward claimed: +5 Preview RP')).toBeVisible();
  await expect.poll(async () => hudRp(page)).toBe(15);
  await expect(page.locator('canvas[data-sprite="chest_open"]')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Claim season reward: 20 points' })).toBeDisabled();

  await page.clock.runFor(2_500);
  const saved = await waitForSaved(page, (save) => save.season.points === 50);
  expect(saved.season.claimedGoalIds).toEqual(['daily_goals']);
  expect(saved.season.claimedTierIds).toEqual(['tier_20']);
  expect(rpSum(saved)).toBe(15);

  await page.reload();
  await openMoreCard(page, 'Seasons');
  await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
  await expect(page.getByText('50', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Claim goal: Claim daily goals' })).toHaveText(
    'Claimed',
  );
  await expect(page.locator('canvas[data-sprite="chest_open"]')).toHaveCount(1);
  expect(await hudRp(page)).toBe(15);
  await expectNoMetaFallbacks(page);
});

test('Seasons: an expired season rolls over once, pays the rank reward and lists history', async ({
  page,
}) => {
  test.setTimeout(150_000);
  const i = seasonIndexAt(FAKE_NOW);
  const save = seedMetaSave(FAKE_NOW, {
    season: { seasonIndex: i - 1, points: 100_000 },
  });
  await gotoSeeded(page, save, { clockTime: FAKE_NOW });

  const rolloverToast = `Season ${String(i)} ended — rank #1: +100 Preview RP`;
  await expect(page.getByText(rolloverToast)).toBeVisible();

  await page.clock.runFor(2_500);
  const saved = await waitForSaved(page, (state) => state.season.seasonIndex === i);
  expect(saved.season.history).toHaveLength(1);
  expect(saved.season.history[0]).toMatchObject({
    seasonIndex: i - 1,
    points: 100_000,
    rank: 1,
    rewardRp: 100,
  });
  const rewardEntries = (saved.rp.entries as Array<{ amount: number; source: string }>).filter(
    (entry) => entry.source === `Season ${String(i)} rank #1`,
  );
  expect(rewardEntries).toHaveLength(1);
  expect(rewardEntries[0]?.amount).toBe(100);
  expect(rpSum(saved)).toBe(100);

  await openMoreCard(page, 'Seasons');
  await expect(
    page.getByRole('heading', { name: `Season ${String(i + 1)}`, exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole('listitem')
      .filter({ hasText: `Season ${String(i)} — 100,000 pts — rank #1 — +100 Preview RP` }),
  ).toHaveCount(1);
  await expectNoMetaFallbacks(page);

  await page.reload();
  expect(await hudRp(page)).toBe(100);
  await expect(page.getByText(/ended — rank #1/)).toHaveCount(0);
  const after = await readSave(page);
  expect(after?.season.history).toHaveLength(1);
  expect(after?.season.seasonIndex).toBe(i);
});

// --- Rankings -------------------------------------------------------------------

test('Rankings: a dominant player tops both boards with podium sprites and You rows', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const i = seasonIndexAt(FAKE_NOW);
  const save = seedMetaSave(FAKE_NOW, {
    season: { seasonIndex: i, points: 100_000 },
    sprint: { bestScore: 50_000 },
  });
  await gotoSeeded(page, save, { clockTime: FAKE_NOW });

  await openMoreCard(page, 'Rankings');
  await expect(page.getByRole('heading', { name: 'Rankings', exact: true })).toBeVisible();
  await expectNoMetaFallbacks(page);

  for (const title of ['This Season', 'Sprint Best']) {
    const section = page.getByRole('region', { name: title, exact: true });
    await expect(section.getByText('Your rank: #1')).toBeVisible();

    const standings = section.getByRole('list', { name: `${title} standings` });
    const firstRow = standings.getByRole('listitem').first();
    await expect(firstRow).toHaveAttribute('data-testid', 'rank-row-player');
    await expect(firstRow).toHaveAttribute('aria-current', 'true');
    await expect(firstRow).toContainText('You');

    const podium = section.getByRole('group', { name: `${title} top three` });
    await expect(podium.locator('canvas[data-sprite="podium"]')).toHaveCount(1);
    await expect(podium.locator('canvas[data-sprite="rank_1"]').first()).toBeVisible();
    await expect(podium.locator('canvas[data-sprite="trophy"]')).toHaveCount(1);
  }
});

// --- Taps behind More sub-screens ------------------------------------------------

test('Tapping an uncovered backdrop point on a More sub-screen still earns coins', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await gotoSeeded(page, seedMetaSave(FAKE_NOW), { clockTime: FAKE_NOW });
  await openMoreCard(page, 'Story');
  await expect(page.getByRole('heading', { name: 'Story', exact: true })).toBeVisible();

  const before = await hudCoins(page);
  const point = await findBackdropPoint(page);
  await page.mouse.click(point.x, point.y);
  await expect.poll(async () => hudCoins(page)).toBe(before + 1);
});

// --- Meta screenshots -------------------------------------------------------------

const SHOT_VIEWPORTS = [
  { width: 390, height: 844, suffix: '390x844' },
  { width: 1280, height: 800, suffix: '1280x800' },
] as const;

test('Meta screenshots: Story list and chapter, Seasons and Rankings at both sizes', async ({
  page,
}) => {
  test.setTimeout(240_000);
  // Real clock here: a paused fake clock freezes requestAnimationFrame, which
  // is what paints the animated city backdrop behind these screens.
  const save = seedMetaSave(Date.now(), {
    season: { points: 75, counters: { dailyGoals: 3 } },
    sprint: { bestScore: 3200 },
  });
  await gotoSeeded(page, save);
  mkdirSync('tests/screenshots', { recursive: true });

  for (const viewport of SHOT_VIEWPORTS) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.evaluate(
      ([key, value]) => {
        window.localStorage.setItem(key, value);
      },
      [SAVE_KEY, JSON.stringify(save)],
    );
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Upgrades', exact: true })).toBeVisible();
    await expect
      .poll(
        async () =>
          page.evaluate(
            () =>
              document.querySelector<HTMLCanvasElement>('[data-testid="stage-container"]')
                ?.width ?? 0,
          ),
        { timeout: 20_000 },
      )
      .toBeGreaterThan(0);
    await page.waitForTimeout(700);

    await openMoreCard(page, 'Story');
    await page.waitForTimeout(300);
    await page.screenshot({
      path: `tests/screenshots/meta-story-list-${viewport.suffix}.png`,
      animations: 'disabled',
    });

    await page.getByRole('button', { name: 'Empty Pocket', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Empty Pocket', exact: true })).toBeVisible();
    await page.waitForTimeout(300);
    await page.screenshot({
      path: `tests/screenshots/meta-story-chapter-${viewport.suffix}.png`,
      animations: 'disabled',
    });

    await openMoreCard(page, 'Seasons');
    await page.waitForTimeout(300);
    await page.screenshot({
      path: `tests/screenshots/meta-seasons-${viewport.suffix}.png`,
      animations: 'disabled',
    });

    await openMoreCard(page, 'Rankings');
    await page.waitForTimeout(300);
    await page.screenshot({
      path: `tests/screenshots/meta-rankings-${viewport.suffix}.png`,
      animations: 'disabled',
    });
  }
});

// --- Legacy save migration -------------------------------------------------------

test('Legacy save without story/season migrates additively: no banner, all data kept', async ({
  page,
}) => {
  test.setTimeout(150_000);
  const i = seasonIndexAt(FAKE_NOW);
  const legacy = makeE2eSave(FAKE_NOW, {
    onboarding: { completed: true, tipsSeen: [] },
    settings: { sfx: false, music: true, reduceMotion: false },
    economy: {
      coins: 4321,
      levels: [3, 1, 0, 0, 0, 0],
      relocationCount: 1,
      counters: { taps: 12 },
    },
    rp: {
      nextEntryId: 2,
      entries: [{ id: 1, at: FAKE_NOW, type: 'engagement', amount: 7, source: 'test:seed' }],
    },
    daily: { counters: { taps: 12 } },
    staff: { unlockedIds: ['cashier'], claimedSetIds: [] },
    sprint: { stage: 1, wins: 1, roundsPlayed: 3, bestScore: 777, winningDays: [] },
  });
  delete legacy.story;
  delete legacy.season;

  await installClock(page, FAKE_NOW);
  await seedRaw(page, SAVE_KEY, JSON.stringify(legacy));
  await page.goto('/');

  // Additive migration: repaired but no storage banner and no fresh onboarding.
  await expect(page.getByRole('heading', { name: /Amberfield/ })).toBeVisible();
  await expect(page.locator('.storage-banner')).toHaveCount(0);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await hudCoins(page)).toBe(4321);
  expect(await hudRp(page)).toBe(7);
  await expect(
    page.locator('[role="article"][aria-label="Fruit Cart"]').getByText('Lv 3', { exact: true }),
  ).toBeVisible();

  await page.getByRole('tab', { name: /Crew/ }).click();
  await expect(page.locator('[role="article"][aria-label="Cashier"]')).toBeVisible();

  await openMoreCard(page, 'Settings');
  await expect(page.getByRole('switch', { name: 'Sound effects' })).toHaveAttribute(
    'aria-checked',
    'false',
  );
  await expect(page.getByRole('switch', { name: 'Music' })).toHaveAttribute('aria-checked', 'true');

  await openMoreCard(page, 'Story');
  await expect(page.getByRole('button', { name: 'First Hire', exact: true })).toBeVisible();
  await expect(page.getByTestId('story-new-badge-empty_pocket')).toBeVisible();

  await openMoreCard(page, 'Seasons');
  await expect(
    page.getByRole('heading', { name: `Season ${String(i + 1)}`, exact: true }),
  ).toBeVisible();
  await expect(page.getByText('No finished seasons yet.')).toBeVisible();
  await expect(page.getByText('0', { exact: true }).first()).toBeVisible();
  await expectNoMetaFallbacks(page);

  // The next persisted save contains both new slices and keeps every legacy field.
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  const persisted = await waitForSaved(page, (save) => Array.isArray(save.story?.readIds));
  expect(persisted.season.seasonIndex).toBe(i);
  expect(persisted.season.points).toBe(0);
  expect(persisted.economy.coins).toBe(4321);
  expect(persisted.economy.levels).toEqual([3, 1, 0, 0, 0, 0]);
  expect(persisted.economy.relocationCount).toBe(1);
  expect(persisted.staff.unlockedIds).toEqual(expect.arrayContaining(['cashier']));
  expect(persisted.sprint.bestScore).toBe(777);
  expect(persisted.settings).toEqual({ sfx: false, music: true, reduceMotion: false });
  expect(persisted.daily.counters.taps).toBe(12);
  expect(rpSum(persisted)).toBe(7);
  await waitForDom(page, async (text) => bodyTextHas(page, text), `Season ${String(i + 1)}`);
});
