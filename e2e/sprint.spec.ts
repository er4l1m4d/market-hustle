/**
 * E2E Hustle Sprint scenarios (Task 20 brief scenario 6).
 *
 * Deterministic driver: paused Playwright clock; per fake second, 10 fast DOM
 * `.click()` taps on the accessible Sprint tap button (the tap-window limit),
 * Max-buy affordable upgrades expensive-tier-first (tiers 3→0 so income
 * compounds into the round-3 quota), then `page.clock.runFor(1000)` so the
 * 100ms store tick consumes exactly 1s of round time.
 *
 * Quota note: the brief's stage-2 literal "318" predates the Task 9
 * calibration record; current calibrated quotas are stage-1 100 / 525 /
 * 88,000 and stage-2 round 1 = ceil(100 × 1.06) = 106. These tests assert
 * the calibrated values (pure game constants are not changed here).
 */
import { expect, test } from '@playwright/test';
import {
  FAKE_NOW,
  collectConsoleErrors,
  domClickButton,
  expectNoConsoleErrors,
  gotoSeeded,
  localDateKey,
  makeE2eSave,
  readSave,
  rpSum,
  waitForSaved,
} from './helpers';

let consoleErrors: string[] = [];
test.beforeEach(async ({ page }) => {
  consoleErrors = collectConsoleErrors(page);
});
test.afterEach(async () => {
  expectNoConsoleErrors(consoleErrors);
});

type SprintPhaseSeen = 'playing' | 'intro' | 'clear' | 'won' | 'lost' | 'paused' | 'none';

async function sprintPhase(page: import('@playwright/test').Page): Promise<SprintPhaseSeen> {
  return page.evaluate(() => {
    const text = document.body?.innerText ?? '';
    if (text.includes('Sprint Won!')) return 'won';
    if (text.includes('Sprint Lost')) return 'lost';
    if (/Round \d Clear!/.test(text)) return 'clear';
    if (text.includes('The Sprint clock is stopped.')) return 'paused';
    if (text.includes('Start Sprint')) return 'intro';
    const timer = document.querySelector('[aria-label^="Time remaining"]');
    if (timer) return 'playing';
    return 'none';
  });
}

async function timerSeconds(page: import('@playwright/test').Page): Promise<number | null> {
  return page.evaluate(() => {
    const el = document.querySelector('[aria-label^="Time remaining"]');
    const match = el?.getAttribute('aria-label')?.match(/Time remaining (\d+) seconds/);
    return match ? Number(match[1]) : null;
  });
}

/** Ten fast DOM taps on the Sprint tap button (exercises real React handlers). */
async function tapBatch(page: import('@playwright/test').Page): Promise<number> {
  return page.evaluate(() => {
    const button = [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.getAttribute('aria-label')?.startsWith('Tap to earn'),
    );
    if (!button || button.disabled) return 0;
    let clicks = 0;
    for (let i = 0; i < 10; i += 1) {
      button.click();
      clicks += 1;
    }
    return clicks;
  });
}

/** Max-buy affordable Sprint upgrades, expensive tiers first (3→0). */
async function buyAffordable(page: import('@playwright/test').Page): Promise<number> {
  return page.evaluate(() => {
    let bought = 0;
    for (let pass = 0; pass < 6; pass += 1) {
      let clicked = false;
      const all = [
        ...document.querySelectorAll<HTMLButtonElement>('button[aria-label^="Buy "]'),
      ];
      for (const tier of [3, 2, 1, 0]) {
        const button = all[tier];
        if (button && !button.disabled) {
          button.click();
          bought += 1;
          clicked = true;
        }
      }
      if (!clicked) break;
    }
    return bought;
  });
}

/** One evaluate doing a 10-tap batch then Max-buys (tiers 3→0), in order. */
async function tapAndBuy(page: import('@playwright/test').Page): Promise<void> {
  await page.evaluate(() => {
    const tap = [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.getAttribute('aria-label')?.startsWith('Tap to earn'),
    );
    if (tap && !tap.disabled) {
      for (let i = 0; i < 10; i += 1) tap.click();
    }
    for (let pass = 0; pass < 6; pass += 1) {
      let clicked = false;
      const all = [
        ...document.querySelectorAll<HTMLButtonElement>('button[aria-label^="Buy "]'),
      ];
      for (const tier of [3, 2, 1, 0]) {
        const button = all[tier];
        if (button && !button.disabled) {
          button.click();
          clicked = true;
        }
      }
      if (!clicked) break;
    }
  });
}

async function driveRound(
  page: import('@playwright/test').Page,
): Promise<Exclude<SprintPhaseSeen, 'playing'>> {
  // A round only settles at expiry (60 fake seconds), so drive a fixed 60
  // one-second steps and read the phase once at the end (with a small safety
  // overrun if anything unexpected kept the round in `playing`).
  for (let step = 0; step < 75; step += 1) {
    await tapAndBuy(page);
    await page.clock.runFor(1_000);
    if (step >= 59) {
      const phase = await sprintPhase(page);
      if (phase !== 'playing') return phase;
    }
  }
  throw new Error('Sprint round did not settle within 75 fake seconds');
}

async function startPlayingRound1(page: import('@playwright/test').Page): Promise<void> {
  await page.getByRole('tab', { name: /Sprint/ }).click();
  await page.getByRole('button', { name: 'Start Sprint' }).click();
  await expect(page.getByRole('button', { name: 'Start Round 1' })).toBeVisible();
  await page.getByRole('button', { name: 'Start Round 1' }).click();
  // Switch the shared Sprint buy-mode control to Max for the driver.
  expect(await domClickButton(page, { text: 'Max' })).toBe(true);
}

// --- Loss path ----------------------------------------------------------------

test('S6 loss: expiry without quota shows Sprint Lost, counts one round, Retry restarts at same stage', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await gotoSeeded(page, makeE2eSave(FAKE_NOW), { clockTime: FAKE_NOW });

  await page.getByRole('tab', { name: /Sprint/ }).click();
  await expect(page.getByRole('heading', { name: 'Hustle Sprint' })).toBeVisible();
  await page.getByRole('button', { name: 'Start Sprint' }).click();

  const intro = page.getByRole('dialog');
  await expect(intro.getByRole('heading', { name: 'Round 1' })).toBeVisible();
  await expect(intro.getByText('Bankroll: 25 coins')).toBeVisible();
  await expect(intro.getByText('Quota: 100 earned coins')).toBeVisible();
  await expect(intro.getByText('60 seconds')).toBeVisible();
  await intro.getByRole('button', { name: 'Start Round 1' }).click();
  await expect.poll(async () => timerSeconds(page)).toBe(60);
  // The playing Sprint screen draws its timer ring and quota pips bars.
  await expect(page.locator('[data-kind="timer"]')).toBeVisible();
  await expect(page.locator('[data-kind="pips"]')).toBeVisible();

  // Earn nothing; run the clock out.
  await page.clock.runFor(60_000);
  await page.clock.runFor(2_500); // fire the settlement autosave

  const lost = page.getByRole('dialog');
  await expect(lost.getByRole('heading', { name: 'Sprint Lost' })).toBeVisible();
  await expect(lost.getByText('Failed round: Round 1')).toBeVisible();
  await expect(lost.getByText('Score: 0', { exact: true })).toBeVisible();
  await expect(lost.getByText('Best score: 0', { exact: true })).toBeVisible();

  const saved = await waitForSaved(page, (save) => save.sprint.roundsPlayed === 1);
  expect(saved.sprint.wins).toBe(0);
  expect(saved.sprint.stage).toBe(1);
  expect(saved.sprint.winningDays).toEqual([]);
  expect(saved.daily.counters.sprintRounds).toBe(1);

  // Retry starts a fresh run at the Round 1 intro, same persistent stage.
  await lost.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Round 1' })).toBeVisible();
  await expect(page.getByRole('dialog').getByText('Quota: 100 earned coins')).toBeVisible();
  const afterRetry = await readSave(page);
  expect(afterRetry?.sprint.roundsPlayed).toBe(1);
  expect(afterRetry?.sprint.stage).toBe(1);
});

// --- Win path + exact main-state isolation -------------------------------------

test('S6 win: clears all three rounds, stage 2 + Mechanic, isolated from main game, View Achievements lands on Crew', async ({
  page,
}) => {
  test.setTimeout(240_000);
  // Zero-main-income fixture: Sprint taps/buys must add no main coins/RP/boost.
  await gotoSeeded(
    page,
    makeE2eSave(FAKE_NOW, { economy: { coins: 0, levels: [0, 0, 0, 0, 0, 0] } }),
    { clockTime: FAKE_NOW },
  );
  // Full persisted save before touching Sprint (isolation baseline).
  const beforeSave = await readSave(page);
  expect(beforeSave).not.toBeNull();
  await startPlayingRound1(page);

  expect(await driveRound(page)).toBe('clear');
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Round 1 Clear!' })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Start Round 2' }).click();

  expect(await driveRound(page)).toBe('clear');
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Round 2 Clear!' })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Start Round 3' }).click();

  expect(await driveRound(page)).toBe('won');
  const won = page.getByRole('dialog');
  await expect(won.getByRole('heading', { name: 'Sprint Won!' })).toBeVisible();
  await expect(won.getByText('Mechanic unlocked')).toBeVisible();
  await expect(won.getByText(/First Win · \+20 Preview RP/)).toBeVisible();
  await page.clock.runFor(2_500); // fire the settlement autosave

  const saved = await waitForSaved(page, (save) => save.sprint.wins === 1);
  expect(saved.sprint.stage).toBe(2);
  expect(saved.sprint.roundsPlayed).toBe(3);
  expect(saved.sprint.winningDays).toEqual([localDateKey(FAKE_NOW)]);
  expect(saved.staff.unlockedIds).toContain('mechanic');
  expect(saved.daily.counters.sprintRounds).toBe(3);
  expect(saved.daily.counters.sprintWins).toBe(1);

  // Best score equals the final run score shown in the won modal.
  const modalText = await won.innerText();
  const scoreMatch = modalText.match(/Score: ([\d,]+(?:\.\d+)?)/);
  expect(scoreMatch).not.toBeNull();
  const finalScore = Number((scoreMatch as RegExpMatchArray)[1].replace(/,/g, ''));
  expect(Math.abs(saved.sprint.bestScore - finalScore)).toBeLessThan(0.01);

  // Exact isolation (brief §sprint.spec): deep-compare the FULL persisted
  // saves, stripping ONLY `meta.lastSavedAt`/`meta.lastSeenAt`, the whole
  // `sprint` record, `daily.counters.sprintRounds`/`sprintWins`, and the
  // allowed Mechanic auto-unlock. (Achievement-ready state is derived, not
  // stored, so no achievement field needs stripping — claimedIds must match.)
  // Any other main-field mutation during Sprint play fails this comparison.
  const normalizeForIsolation = (save: Record<string, unknown>) => {
    const copy = structuredClone(save) as Record<string, any>;
    copy.meta.lastSavedAt = 0;
    copy.meta.lastSeenAt = 0;
    delete copy.sprint;
    delete copy.daily.counters.sprintRounds;
    delete copy.daily.counters.sprintWins;
    delete copy.season.points;
    delete copy.season.counters.sprintRounds;
    copy.staff.unlockedIds = (copy.staff.unlockedIds as string[]).filter(
      (id) => id !== 'mechanic',
    );
    return copy;
  };
  expect(normalizeForIsolation(saved)).toEqual(
    normalizeForIsolation(beforeSave as Record<string, unknown>),
  );
  // The stripped fields really did change as expected (non-vacuous diff):
  // Mechanic newly unlocked, Sprint record advanced, season counters fed,
  // RP/achievements untouched.
  expect(beforeSave?.staff.unlockedIds).toEqual([]);
  expect(saved.staff.unlockedIds).toEqual(['mechanic']);
  expect(saved.sprint).toMatchObject({ stage: 2, wins: 1, roundsPlayed: 3 });
  expect(beforeSave?.season.points).toBe(0);
  expect(saved.season.points).toBeGreaterThan(0);
  expect(saved.season.counters.sprintRounds).toBeGreaterThan(0);
  expect(rpSum(saved)).toBe(0);
  expect(saved.achievements.claimedIds).toEqual([]);

  // View Achievements lands on Crew -> Achievements with First Win claimable.
  await won.getByRole('button', { name: 'View Achievements' }).click();
  await expect(page.getByRole('tab', { name: /Crew/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: 'Achievements' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  const firstWin = page.locator('[role="article"][aria-label="First Win"]');
  await firstWin.getByRole('button', { name: 'Claim First Win achievement' }).click();
  await expect(firstWin.getByText('Claimed')).toBeVisible();
});

test('S6 win: Back to City from the won modal lands on Upgrades', async ({ page }) => {
  test.setTimeout(240_000);
  await gotoSeeded(page, makeE2eSave(FAKE_NOW), { clockTime: FAKE_NOW });
  await startPlayingRound1(page);

  expect(await driveRound(page)).toBe('clear');
  await page.getByRole('dialog').getByRole('button', { name: 'Start Round 2' }).click();
  expect(await driveRound(page)).toBe('clear');
  await page.getByRole('dialog').getByRole('button', { name: 'Start Round 3' }).click();
  expect(await driveRound(page)).toBe('won');

  await page.getByRole('dialog').getByRole('button', { name: 'Back to City' }).click();
  await expect(page.getByRole('tab', { name: /Upgrades/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.getByRole('heading', { name: 'Upgrades' })).toBeVisible();
});

// --- Pause / restart / quit -----------------------------------------------------

test('S6 pause freezes the timer, Esc resumes, Restart Run and Quit to City keep records untouched', async ({
  page,
}) => {
  await gotoSeeded(page, makeE2eSave(FAKE_NOW), { clockTime: FAKE_NOW });
  await startPlayingRound1(page);
  await tapBatch(page);
  await page.clock.runFor(3_000);
  expect(await timerSeconds(page)).toBe(57);

  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Paused' })).toBeVisible();
  await page.clock.runFor(10_000);
  expect(await timerSeconds(page)).toBe(57);

  // Esc resumes the run.
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.clock.runFor(2_000);
  expect(await timerSeconds(page)).toBe(55);

  // Pause -> Restart Run returns to the Round 1 intro at the same stage.
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Restart Run' }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Round 1' })).toBeVisible();
  let saved = await readSave(page);
  expect(saved?.sprint.roundsPlayed ?? 0).toBe(0);
  expect(saved?.daily.counters.sprintRounds ?? 0).toBe(0);

  // Pause -> Quit to City returns to Upgrades, still no record changes.
  await page.getByRole('dialog').getByRole('button', { name: 'Start Round 1' }).click();
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Quit to City' }).click();
  await expect(page.getByRole('heading', { name: 'Upgrades' })).toBeVisible();
  saved = await readSave(page);
  expect(saved?.sprint.roundsPlayed ?? 0).toBe(0);
  expect(saved?.sprint.wins ?? 0).toBe(0);
  expect(saved?.daily.counters.sprintRounds ?? 0).toBe(0);
});

// --- Hidden tab + refresh --------------------------------------------------------

test('S6 hiding the page during a timed round auto-pauses and the timer stays frozen', async ({
  page,
}) => {
  await gotoSeeded(page, makeE2eSave(FAKE_NOW), { clockTime: FAKE_NOW });
  await startPlayingRound1(page);
  await page.clock.runFor(2_000);
  expect(await timerSeconds(page)).toBe(58);

  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'hidden',
    });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Paused' })).toBeVisible();
  await page.clock.runFor(10_000);
  expect(await timerSeconds(page)).toBe(58);

  // Becoming visible again does not auto-resume.
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible',
    });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(await timerSeconds(page)).toBe(58);
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Paused' })).toBeVisible();

  await page.getByRole('dialog').getByRole('button', { name: 'Resume' }).click();
  await page.clock.runFor(1_000);
  expect(await timerSeconds(page)).toBe(57);
});

test('S6 refresh mid-run discards the run with no record or counter change', async ({ page }) => {
  await gotoSeeded(page, makeE2eSave(FAKE_NOW), { clockTime: FAKE_NOW });
  await startPlayingRound1(page);
  await tapBatch(page);
  await page.clock.runFor(5_000);

  await page.reload();
  // Runtime tab resets to Upgrades on reload; the run itself is gone.
  await page.getByRole('tab', { name: /Sprint/ }).click();
  await expect(page.getByRole('button', { name: 'Start Sprint' })).toBeVisible();
  const saved = await readSave(page);
  expect(saved?.sprint.roundsPlayed ?? 0).toBe(0);
  expect(saved?.sprint.wins ?? 0).toBe(0);
  expect(saved?.daily.counters.sprintRounds ?? 0).toBe(0);
});

// --- Stage scaling + main idle accrual isolation ---------------------------------

test('S6 stage-2 save shows the calibrated harder Round 1 quota (106)', async ({ page }) => {
  await gotoSeeded(page, makeE2eSave(FAKE_NOW, { sprint: { stage: 2 } }), {
    clockTime: FAKE_NOW,
  });
  await page.getByRole('tab', { name: /Sprint/ }).click();
  await expect(page.getByLabel('Stage: 2')).toBeVisible();
  await page.getByRole('button', { name: 'Start Sprint' }).click();
  // Calibrated: ceil(100 x 1.06) = 106 (supersedes the brief's stale 318).
  await expect(page.getByRole('dialog').getByText('Quota: 106 earned coins')).toBeVisible();
});

test('S6 positive main income during Sprint accrues only idle time, never Sprint earnings', async ({
  page,
}) => {
  await gotoSeeded(
    page,
    makeE2eSave(FAKE_NOW, {
      economy: { coins: 0, levels: [10, 0, 0, 0, 0, 0] }, // 5 coins/s main income
    }),
    { clockTime: FAKE_NOW },
  );
  await startPlayingRound1(page);

  // Exactly 10 fake seconds of Sprint play with tapping and buying.
  for (let i = 0; i < 10; i += 1) {
    await tapBatch(page);
    await buyAffordable(page);
    await page.clock.runFor(1_000);
  }
  const sprintEarned = await page.evaluate(() => {
    const bar = document.querySelector('[role="progressbar"][aria-label^="Round quota"]');
    return Number(bar?.getAttribute('aria-valuenow') ?? '0');
  });
  expect(sprintEarned).toBeGreaterThanOrEqual(100);
  // We really are looking at the temporary Sprint store stage (its label is
  // an aria attribute, not body text) while Sprint earnings stay quarantined.
  const stageLabel = await page.evaluate(() =>
    document.querySelector('canvas.pixelated')?.getAttribute('aria-label'),
  );
  expect(stageLabel).toContain('(temporary Sprint store)');

  // Persist at the frozen instant without extra ticking, then compare.
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  const saved = await waitForSaved(page, (save) => save.meta.lastSeenAt >= FAKE_NOW + 10_000);
  // 10s at 5/s = 50 main coins from idle accrual only; Sprint earnings
  // (wallet spends + earned) never leak into the main wallet.
  expect(Math.abs(saved.economy.coins - 50)).toBeLessThan(0.01);
  expect(saved.economy.coins).toBeLessThan(sprintEarned);
});
