/**
 * E2E gameplay scenarios 1–5 and 7 (Task 20 brief):
 * onboarding/taps/buy modes, Preview Tools, simulated ads, daily/streak/crew
 * claims, relocation, and persistence/recovery.
 */
import { expect, test } from '@playwright/test';
import {
  CORRUPT_BACKUP_KEY,
  FAKE_NOW,
  SAVE_KEY,
  bodyTextHas,
  collectConsoleErrors,
  dateKeyOffset,
  domButtonState,
  domClickButton,
  expectNoConsoleErrors,
  findBackdropPoint,
  gotoFresh,
  gotoSeeded,
  hudCoins,
  hudRp,
  installClock,
  makeE2eSave,
  openMoreCard,
  readRaw,
  readSave,
  rpSum,
  seedRaw,
  seedSave,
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

// --- Scenario 1: onboarding, taps, buy modes --------------------------------

test('S1 onboarding: three steps with Back/Next, Skip marks completed, tap hint dismisses', async ({
  page,
}) => {
  await gotoFresh(page);

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'How to Play' })).toBeVisible();
  await expect(dialog.getByText('Tap the market to earn coins.')).toBeVisible();
  await expect(dialog.getByText('Step 1 of 3')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Back' })).toBeDisabled();

  await dialog.getByRole('button', { name: 'Next' }).click();
  await expect(dialog.getByText('Buy upgrades and reach Lv 25 to unlock the next business.')).toBeVisible();
  await expect(dialog.getByText('Step 2 of 3')).toBeVisible();

  await dialog.getByRole('button', { name: 'Back' }).click();
  await expect(dialog.getByText('Tap the market to earn coins.')).toBeVisible();

  await dialog.getByRole('button', { name: 'Next' }).click();
  await dialog.getByRole('button', { name: 'Next' }).click();
  await expect(dialog.getByText('Relocate for permanent bonuses and try Hustle Sprint.')).toBeVisible();
  await expect(dialog.getByText('Step 3 of 3')).toBeVisible();

  await dialog.getByRole('button', { name: 'Skip' }).click();
  await expect(dialog).toBeHidden();

  // Tap hint is visible after onboarding and dismisses (persisted tip).
  await expect(page.getByText('Tap the market to earn coins', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Dismiss tap hint' }).click();
  await expect(page.getByRole('button', { name: 'Dismiss tap hint' })).toBeHidden();
  await waitForSaved(page, (save) => save.onboarding.tipsSeen.includes('tap-hint'));

  // Completed + hint persist across reload; no onboarding on reload.
  await waitForSaved(page, (save) => save.onboarding.completed === true);
  await page.reload();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('S1 tap button, stage canvas, and Space/Enter keyboard taps earn without doubling', async ({
  page,
}) => {
  await gotoFresh(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();

  const tapButton = page.getByRole('button', { name: /^Tap to earn / });
  await expect(tapButton).toBeVisible();
  expect(await hudCoins(page)).toBe(0);

  await tapButton.click();
  await expect.poll(async () => hudCoins(page)).toBe(1);

  // Direct stage-canvas pointer tap on an uncovered part of the backdrop.
  const canvas = page.locator('canvas.pixelated');
  await expect(canvas).toBeVisible();
  const point = await findBackdropPoint(page);
  await page.mouse.click(point.x, point.y);
  await expect.poll(async () => hudCoins(page)).toBe(2);

  // Space with body focus routes to the global tap handler.
  await page.locator('h1').click();
  await page.keyboard.press(' ');
  await expect.poll(async () => hudCoins(page)).toBe(3);

  // Space on the focused tap button fires the native click exactly once.
  await tapButton.focus();
  await page.keyboard.press(' ');
  await expect.poll(async () => hudCoins(page)).toBe(4);
  await page.waitForTimeout(350);
  expect(await hudCoins(page)).toBe(4);

  // Enter on the focused tap button likewise earns exactly one tap.
  await page.keyboard.press('Enter');
  await expect.poll(async () => hudCoins(page)).toBe(5);
});

test('S1 buy Street Stand x1 after earning enough coins', async ({ page }) => {
  test.setTimeout(120_000);
  await gotoFresh(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();

  const tapButton = page.getByRole('button', { name: /^Tap to earn / });
  const buyButton = page.getByRole('button', { name: /^Buy Street Stand ×1 for / });
  await expect(buyButton).toBeDisabled();

  // Earn 10 coins with real taps (spaced to respect the 10/s tap window).
  for (let attempts = 0; attempts < 30; attempts += 1) {
    if ((await hudCoins(page)) >= 10) break;
    await tapButton.click();
    await page.waitForTimeout(120);
  }
  await expect.poll(async () => hudCoins(page)).toBeGreaterThanOrEqual(10);
  await expect(buyButton).toBeEnabled();
  await buyButton.click();

  const card = page.locator('[role="article"][aria-label="Street Stand"]');
  await expect(card.getByText('Lv 1', { exact: true })).toBeVisible();
  const saved = await waitForSaved(page, (save) => save.economy.levels[0] === 1);
  expect(saved.economy.counters.levelsBought).toBe(1);
});

test('S1 buy-mode gating: x10/x100 unaffordable stay disabled, Max buys affordable levels, locked tier text', async ({
  page,
}) => {
  const now = Date.now();
  await gotoSeeded(page, makeE2eSave(now, { economy: { coins: 50 } }));

  // Locked tier condition text on Corner Shop (needs Street Stand Lv 25).
  const corner = page.locator('[role="article"][aria-label="Corner Shop"]');
  await expect(corner.getByText('Locked')).toBeVisible();
  await expect(corner.getByText('Street Stand Lv 0/25')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Buy Corner Shop/ })).toBeDisabled();

  // x10 (202.7 coins) and x100 exceed the 50-coin wallet: buys stay disabled.
  await page.getByRole('group', { name: 'Buy amount' }).getByRole('button', { name: '×10', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Buy Street Stand ×10 for / })).toBeDisabled();
  await page.getByRole('group', { name: 'Buy amount' }).getByRole('button', { name: '×100', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Buy Street Stand ×100 for / })).toBeDisabled();

  // Max buys every affordable level (4 levels cost ~49.9 coins).
  await page.getByRole('group', { name: 'Buy amount' }).getByRole('button', { name: 'Max' }).click();
  const maxBuy = page.getByRole('button', { name: /^Buy Street Stand Max/ });
  await expect(maxBuy).toBeEnabled();
  await maxBuy.click();

  const stand = page.locator('[role="article"][aria-label="Street Stand"]');
  await expect(stand.getByText('Lv 4', { exact: true })).toBeVisible();
  await expect(corner.getByText('Street Stand Lv 4/25')).toBeVisible();
  await waitForSaved(page, (save) => save.economy.levels[0] === 4);
});

test('S1 buy modes x10 and Max purchase with a rich save', async ({ page }) => {
  const now = Date.now();
  await gotoSeeded(page, makeE2eSave(now, { economy: { coins: 100_000 } }));

  await page.getByRole('group', { name: 'Buy amount' }).getByRole('button', { name: '×10', exact: true }).click();
  await page.getByRole('button', { name: /^Buy Street Stand ×10 for / }).click();
  await expect(page.locator('[role="article"][aria-label="Street Stand"]').getByText('Lv 10', { exact: true })).toBeVisible();

  await page.getByRole('group', { name: 'Buy amount' }).getByRole('button', { name: 'Max' }).click();
  await page.getByRole('button', { name: /^Buy Street Stand Max/ }).click();
  const saved = await waitForSaved(page, (save) => save.economy.levels[0] >= 40);
  expect(saved.economy.counters.levelsBought).toBe(saved.economy.levels[0]);
});

test('S1 replay onboarding from More closes with Close and keeps completion', async ({ page }) => {
  const now = Date.now();
  await gotoSeeded(page, makeE2eSave(now, { economy: { coins: 100 } }));

  await page.getByRole('tab', { name: /More/ }).click();
  const howToPlay = page.getByRole('region', { name: 'How to Play' });
  await howToPlay.getByRole('button', { name: 'How to Play' }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'How to Play' })).toBeVisible();
  await expect(dialog.getByText('Tap the market to earn coins.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(dialog).toBeHidden();

  const saved = await readSave(page);
  expect(saved?.onboarding.completed).toBe(true);
  await page.reload();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

// --- Scenario 2: Preview Tools ----------------------------------------------

test('S2 sim speed x100 grows income far faster than x1', async ({ page }) => {
  const now = Date.now();
  await gotoSeeded(
    page,
    makeE2eSave(now, {
      economy: { coins: 0, levels: [10, 0, 0, 0, 0, 0] },
    }),
  );
  // Seeded Lv10 Street Stand = 5 coins/s before any ticking matters.
  await expect(page.getByLabel('5 coins per second')).toBeVisible();

  // Baseline at x1 for ~1.1s: about 5 coins (5/s), far below 20.
  const beforeSlow = await hudCoins(page);
  await page.waitForTimeout(1100);
  const slowGain = (await hudCoins(page)) - beforeSlow;
  expect(slowGain).toBeLessThan(20);
  expect(slowGain).toBeGreaterThanOrEqual(0);

  await openMoreCard(page, 'Preview Tools');
  await page.getByRole('group', { name: 'Sim speed' }).getByRole('button', { name: '×100', exact: true }).click();
  const beforeFast = await hudCoins(page);
  // 100 coins at x1 would take ~20s; at x100 it lands in well under 3s.
  await expect
    .poll(async () => (await hudCoins(page)) - beforeFast, { timeout: 3_000 })
    .toBeGreaterThanOrEqual(100);
});

test('S2 Simulate 8h away opens the Preview simulation modal paused; Collect credits the haul', async ({
  page,
}) => {
  // Paused fake clock at the seed instant: no tick can fire unless time is
  // explicitly advanced, so the paused-world check below is exact — a single
  // unpaused tick while the modal is open would move the balance and fail.
  await gotoSeeded(
    page,
    makeE2eSave(FAKE_NOW, {
      economy: { coins: 1_000, levels: [10, 0, 0, 0, 0, 0] },
    }),
    { clockTime: FAKE_NOW },
  );
  await openMoreCard(page, 'Preview Tools');
  const coinsBefore = await hudCoins(page);
  expect(coinsBefore).toBe(1_000);
  await page.getByRole('button', { name: 'Simulate 8h away' }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Offline Earnings' })).toBeVisible();
  await expect(dialog.getByText('Preview simulation')).toBeVisible();
  // 8h at 5/s with no boost = 144,000 coins.
  await expect(dialog.getByText('144,000')).toBeVisible();

  // World is paused behind the modal: advancing fake time 5s (which would
  // credit ~25 coins at 5/s if the world were not frozen) changes nothing.
  const coinsAtOpen = await hudCoins(page);
  expect(coinsAtOpen).toBe(coinsBefore);
  await page.clock.runFor(5_000);
  const coinsDuring = await hudCoins(page);
  expect(coinsDuring).toBe(coinsAtOpen);

  await page.clock.runFor(2_500);
  expect(await hudCoins(page)).toBe(coinsAtOpen);

  await dialog.getByRole('button', { name: 'Collect' }).click();
  await expect(dialog).toBeHidden();
  // Frozen clock: collect credits exactly the 144,000 haul on top of 1,000.
  expect(await hudCoins(page)).toBe(145_000);
  const saved = await waitForSaved(page, (save) => save.economy.counters.offlineHauls === 1);
  expect(Math.abs(saved.economy.coins - 145_000)).toBeLessThan(0.01);
});

test('S2 seeded active boost shows x2 in HUD and burns down', async ({ page }) => {
  const now = Date.now();
  await gotoSeeded(
    page,
    makeE2eSave(now, {
      economy: { coins: 0, levels: [10, 0, 0, 0, 0, 0] },
      boost: { remainingMs: 120_000, cooldownMs: 0 },
    }),
  );

  await expect(page.getByTestId('boost-indicator')).toContainText('×2 Boost');
  await expect(page.getByLabel('10 coins per second')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Tap and boost' })).toContainText('×2 active:');
  await waitForSaved(page, (save) => save.boost.remainingMs < 119_000, 8_000);
});

// --- Scenario 3: simulated ads ----------------------------------------------

test('S3 ad cancel grants nothing; completion grants RP, 60min boost, and cooldown', async ({
  page,
}) => {
  const now = FAKE_NOW;
  await gotoSeeded(
    page,
    makeE2eSave(now, { economy: { coins: 0, levels: [0, 0, 0, 0, 0, 0] } }),
    { clockTime: FAKE_NOW },
  );

  const watchState = () => domButtonState(page, 'Watch Ad');
  await expect.poll(async () => (await watchState()).exists).toBe(true);

  // First attempt: cancel before the 5s countdown finishes.
  expect(await domClickButton(page, { label: 'Watch Ad' })).toBe(true);
  await waitForDom(page, async (text) => bodyTextHas(page, text), 'Simulated preview ad');
  expect(await domClickButton(page, { label: 'Cancel simulated ad' })).toBe(true);
  await expect
    .poll(async () => bodyTextHas(page, 'Simulated preview ad'), { timeout: 5_000 })
    .toBe(false);

  let saved = await readSave(page);
  expect(rpSum(saved as never)).toBe(0);
  expect(saved?.boost.remainingMs).toBe(0);
  expect(saved?.boost.cooldownMs).toBe(0);
  expect(saved?.ads.watchedToday).toBe(0);
  expect(saved?.economy.counters.adsWatched).toBe(0);

  // Second attempt: let the countdown complete via the fake clock, then run
  // past the 2s autosave debounce so the reward is persisted.
  expect(await domClickButton(page, { label: 'Watch Ad' })).toBe(true);
  await waitForDom(page, async (text) => bodyTextHas(page, text), 'Simulated preview ad');
  await page.clock.runFor(5_000);
  await expect
    .poll(async () => bodyTextHas(page, 'Simulated preview ad'), { timeout: 5_000 })
    .toBe(false);
  await page.clock.runFor(2_500);

  saved = await waitForSaved(
    page,
    (save) => rpSum(save) === 10 && save.ads.watchedToday === 1,
  );
  // 60 minutes minus a few seconds of post-grant ticking during runFor.
  expect(saved.boost.remainingMs).toBeGreaterThan(3_500_000);
  expect(saved.boost.remainingMs).toBeLessThanOrEqual(3_600_000);
  expect(saved.boost.cooldownMs).toBeGreaterThanOrEqual(16_000);
  expect(saved.boost.cooldownMs).toBeLessThanOrEqual(20_000);
  expect(saved.economy.counters.adsWatched).toBe(1);

  // Watch Ad is disabled with the cooldown reason counting down.
  const readCooldownSecs = async (): Promise<number | null> =>
    page.evaluate(() => {
      const match = document.body?.innerText.match(/Cooldown: (\d+)s/);
      return match ? Number(match[1]) : null;
    });
  const cooldownBefore = await readCooldownSecs();
  expect(cooldownBefore).not.toBeNull();
  expect(cooldownBefore as number).toBeGreaterThanOrEqual(16);
  expect(cooldownBefore as number).toBeLessThanOrEqual(20);
  await page.clock.runFor(3_000);
  await expect
    .poll(async () => readCooldownSecs(), { timeout: 5_000 })
    .toBeLessThanOrEqual((cooldownBefore as number) - 2);

  // Reload persists RP / boost / ledger / counters.
  await page.reload();
  expect(await hudRp(page)).toBe(10);
  saved = await readSave(page);
  expect(saved?.ads.watchedToday).toBe(1);
  expect(saved?.boost.remainingMs).toBeGreaterThan(3_500_000);
  expect(await bodyTextHas(page, 'Cooldown:')).toBe(true);
});

test('S3 ad disabled reason: daily cap reached', async ({ page }) => {
  const now = FAKE_NOW;
  await gotoSeeded(page, makeE2eSave(now, { ads: { watchedToday: 8 } }), {
    clockTime: FAKE_NOW,
  });
  await expect(page.getByRole('button', { name: 'Watch Ad' })).toBeDisabled();
  await expect(page.getByText('Daily ad limit reached')).toBeVisible();
});

test('S3 ad disabled reason: boost storage full wins over cooldown', async ({ page }) => {
  const now = FAKE_NOW;
  await gotoSeeded(
    page,
    makeE2eSave(now, {
      boost: { remainingMs: 3 * 60 * 60 * 1000, cooldownMs: 20_000 },
    }),
    { clockTime: FAKE_NOW },
  );
  await expect(page.getByRole('button', { name: 'Watch Ad' })).toBeDisabled();
  await expect(page.getByText('Boost storage full')).toBeVisible();
});

test('S3 ad disabled reason: cooldown shows remaining seconds and counts down', async ({
  page,
}) => {
  const now = FAKE_NOW;
  await gotoSeeded(page, makeE2eSave(now, { boost: { remainingMs: 0, cooldownMs: 15_000 } }), {
    clockTime: FAKE_NOW,
  });
  await expect(page.getByRole('button', { name: 'Watch Ad' })).toBeDisabled();
  // Paused clock: exactly the seeded 15s shows until time is advanced.
  await expect(page.getByText('Cooldown: 15s')).toBeVisible();
  await page.clock.runFor(5_000);
  await expect
    .poll(async () => bodyTextHas(page, 'Cooldown: 10s'), { timeout: 5_000 })
    .toBe(true);
});

// --- Scenario 4: daily / streak / crew claims --------------------------------

test('S4 daily goal + streak + Crew set bonus and achievement claims credit RP and clear badges', async ({
  page,
}) => {
  const now = Date.now();
  await gotoSeeded(
    page,
    makeE2eSave(now, {
      economy: {
        coins: 1_000,
        // Zero live levels (no ticking income) so earn_coins cannot become
        // claimable mid-test; bestLevelByTier still satisfies Baker/Lv25-free
        // staff conditions.
        levels: [0, 0, 0, 0, 0, 0],
        counters: { taps: 30 },
        bestLevelByTier: [10, 10, 0, 0, 0, 0],
      },
      staff: { unlockedIds: ['cashier', 'baker', 'packer'], claimedSetIds: [] },
      sprint: { stage: 1, wins: 1, roundsPlayed: 3, bestScore: 500, winningDays: [] },
      daily: { counters: { taps: 10 }, claimedTemplateIds: [] },
      streak: { lastClaimDate: dateKeyOffset(now, -1), cycleDay: 1 },
    }),
  );

  // Badges before claiming: Daily 1 (tap goal; streak is not badged), Crew 2.
  await expect(page.getByRole('tab', { name: /Daily 1 claimable/ })).toBeVisible();
  await expect(page.getByRole('tab', { name: /Crew 2 claimable/ })).toBeVisible();

  await page.getByRole('tab', { name: /Daily/ }).click();
  const tapGoal = page.locator('[role="article"][aria-label="Tap the market"]');
  await tapGoal.getByRole('button', { name: 'Claim Tap the market goal' }).click();
  await expect(tapGoal.getByText('Claimed')).toBeVisible();

  // Streak: yesterday claimed at cycleDay 1 -> today claims day 2 (+10 RP).
  await page.getByRole('button', { name: 'Claim streak reward 10 Preview RP' }).click();
  await expect(page.getByText('Claimed today')).toBeVisible();

  await page.getByRole('tab', { name: /Crew/ }).click();
  await page.getByRole('button', { name: 'Claim Street Crew set bonus' }).click();
  await expect(page.getByText('Set bonus claimed')).toBeVisible();

  await page.getByRole('tab', { name: 'Achievements' }).click();
  await page.getByRole('button', { name: 'Claim First Win achievement' }).click();
  await expect(
    page.locator('[role="article"][aria-label="First Win"]').getByText('Claimed'),
  ).toBeVisible();

  // RP: goal 5 + streak 10 + set bonus 25 + achievement 20 = 60.
  await expect.poll(async () => hudRp(page)).toBe(60);
  const saved = await waitForSaved(page, (save) => rpSum(save) === 60);
  expect(rpSum(saved)).toBe(60);
  expect(await hudRp(page)).toBe(rpSum(saved));
  const amounts = (saved.rp.entries as Array<{ amount: number }>).map((e) => e.amount);
  expect(amounts).toEqual(expect.arrayContaining([5, 10, 25, 20]));

  // Badges cleared on both tabs.
  await expect(page.getByRole('tab', { name: /claimable/ })).toHaveCount(0);
});

// --- Scenario 5: relocation ---------------------------------------------------

test('S5 relocation to Amberfield at +55% resets city progress but keeps RP, staff, daily', async ({
  page,
}) => {
  const now = Date.now();
  await gotoSeeded(
    page,
    makeE2eSave(now, {
      economy: {
        coins: 5_000,
        levels: [25, 10, 0, 0, 0, 0],
        cityLifetimeCoins: 40_000_000_000, // exactly 2x the 20B target
        permanentBonusPct: 0,
        counters: { taps: 30 },
        bestLevelByTier: [25, 10, 0, 0, 0, 0],
      },
      staff: { unlockedIds: ['cashier'], claimedSetIds: [] },
      rp: {
        nextEntryId: 2,
        entries: [{ id: 1, at: now, type: 'engagement', amount: 7, source: 'test:seed' }],
      },
      daily: { counters: { taps: 12 } },
    }),
  );

  await page.getByRole('button', { name: 'Relocate to Amberfield' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Relocate to Amberfield?' })).toBeVisible();
  await expect(dialog.getByText('+25%')).toBeVisible();
  await expect(dialog.getByText('+30%')).toBeVisible();
  await expect(dialog.getByText('+55%')).toBeVisible();

  await dialog.getByRole('button', { name: 'Relocate' }).click();

  await expect(page.getByRole('heading', { name: /Amberfield/ })).toBeVisible();
  const canvasLabel = await page
    .locator('canvas.pixelated')
    .first()
    .getAttribute('aria-label');
  expect(canvasLabel).toContain('Fruit Cart');

  const saved = await waitForSaved(page, (save) => save.economy.relocationCount === 1);
  expect(saved.economy.coins).toBe(0);
  expect(saved.economy.levels).toEqual([0, 0, 0, 0, 0, 0]);
  expect(saved.economy.cityLifetimeCoins).toBe(0);
  expect(saved.economy.permanentBonusPct).toBe(55);
  expect(saved.staff.unlockedIds).toContain('cashier');
  expect(rpSum(saved)).toBe(7);
  expect(saved.daily.counters.taps).toBe(12);

  // New city business names render on Upgrades.
  await expect(page.locator('[role="article"][aria-label="Fruit Cart"]')).toBeVisible();
  await expect(page.locator('[role="article"][aria-label="Grain Depot"]')).toBeVisible();
});

test('S5 Frostmere II naming after relocation 6 with Frostmere tier names', async ({ page }) => {
  const now = Date.now();
  await gotoSeeded(
    page,
    makeE2eSave(now, {
      economy: { relocationCount: 6, cityLifetimeCoins: 0 },
    }),
  );
  await expect(page.getByRole('heading', { name: /Frostmere II/ })).toBeVisible();
  await expect(page.locator('[role="article"][aria-label="Cocoa Kiosk"]')).toBeVisible();
  await expect(page.locator('[role="article"][aria-label="Sled Freight"]')).toBeVisible();
  const canvasLabel = await page.locator('canvas.pixelated').first().getAttribute('aria-label');
  expect(canvasLabel).toContain('Frostmere II market: Cocoa Kiosk level 0');
});

// --- Scenario 7: persistence / recovery ---------------------------------------

test('S7 purchase and setting persist across reload with no onboarding', async ({ page }) => {
  const now = Date.now();
  await gotoSeeded(
    page,
    makeE2eSave(now, { economy: { coins: 100, levels: [1, 0, 0, 0, 0, 0] } }),
  );

  await page.getByRole('button', { name: /^Buy Street Stand ×1 for / }).click();
  await expect(page.locator('[role="article"][aria-label="Street Stand"]').getByText('Lv 2', { exact: true })).toBeVisible();

  await openMoreCard(page, 'Settings');
  const sfxSwitch = page.getByRole('switch', { name: 'Sound effects' });
  await expect(sfxSwitch).toHaveAttribute('aria-checked', 'true');
  await sfxSwitch.click();
  await expect(sfxSwitch).toHaveAttribute('aria-checked', 'false');

  await waitForSaved(
    page,
    (save) => save.economy.levels[0] === 2 && save.settings.sfx === false,
  );
  await page.reload();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('[role="article"][aria-label="Street Stand"]').getByText('Lv 2', { exact: true })).toBeVisible();
  await openMoreCard(page, 'Settings');
  await expect(page.getByRole('switch', { name: 'Sound effects' })).toHaveAttribute(
    'aria-checked',
    'false',
  );
});

test('S7 corrupt save resets fresh, shows damaged banner, and preserves the corrupt backup', async ({
  page,
}) => {
  await seedRaw(page, SAVE_KEY, '{not json!!');
  await page.goto('/');

  await expect(page.locator('.storage-banner')).toContainText('Save was damaged — started fresh');
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'How to Play' })).toBeVisible();
  expect(await readRaw(page, CORRUPT_BACKUP_KEY)).toBe('{not json!!');
});

test('S7 storage unavailable (get+set throw) shows the alert banner immediately and plays in memory', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => {
      throw new DOMException('denied', 'SecurityError');
    };
    Storage.prototype.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
  });
  await page.goto('/');

  const banner = page.getByRole('alert');
  await expect(banner).toContainText('Storage unavailable');

  // Fresh in-memory game: skip onboarding, tap still updates the HUD.
  await page.getByRole('dialog').getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.getByRole('button', { name: /^Tap to earn / }).click();
  await expect.poll(async () => hudCoins(page)).toBe(1);

  // Nothing was saved: reloading under the same override starts fresh again.
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('Storage unavailable');
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Skip' })).toBeVisible();
  expect(await hudCoins(page)).toBe(0);
});

test('S7 write-only storage failure shows the banner after a settings change and keeps playing', async ({
  page,
}) => {
  // Paused clock + zero-income seed at exactly FAKE_NOW: load-time settlement
  // is a no-op (elapsed 0, nothing to reconcile), so no persist is attempted
  // and no banner appears until the first real write.
  const raw = JSON.stringify(
    makeE2eSave(FAKE_NOW, { economy: { coins: 1_000, levels: [0, 0, 0, 0, 0, 0] } }),
  );
  await installClock(page, FAKE_NOW);
  await page.addInitScript((seedRawText) => {
    try {
      if (window.localStorage.getItem('market-hustle:save:v1') === null) {
        window.localStorage.setItem('market-hustle:save:v1', seedRawText);
      }
    } catch {
      // Seeding itself must not throw.
    }
    Storage.prototype.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
  }, raw);
  await page.goto('/');

  // Loads seeded progress normally with no banner yet.
  await expect
    .poll(async () =>
      page.evaluate(() => document.querySelector('.storage-banner') !== null),
    )
    .toBe(false);
  await expect(page.locator('[role="article"][aria-label="Street Stand"]')).toContainText('Lv 0');

  // Toggling a setting (More -> Settings) attempts the first persist, which fails -> banner.
  await openMoreCard(page, 'Settings');
  const sfxSwitch = page.getByRole('switch', { name: 'Sound effects' });
  await sfxSwitch.click();
  await expect
    .poll(async () => bodyTextHas(page, 'Storage unavailable'), { timeout: 5_000 })
    .toBe(true);
  await expect(sfxSwitch).toHaveAttribute('aria-checked', 'false');

  // Gameplay continues in memory despite the failed write.
  await page.getByRole('tab', { name: /Upgrades/ }).click();
  const stand = page.getByRole('article', { name: 'Street Stand' });
  await expect(stand).toContainText('Lv 0');
  await page.getByRole('button', { name: /^Buy Street Stand ×1 for / }).click();
  await expect(stand).toContainText('Lv 1');
});

test('S7 silent sub-60s load credit happens once and never double-credits', async ({ page }) => {
  const seed = makeE2eSave(FAKE_NOW - 30_000, {
    economy: { coins: 1_000, levels: [10, 0, 0, 0, 0, 0] },
    boost: { remainingMs: 120_000, cooldownMs: 20_000 },
  });
  // Anchor timestamps to the installed fake clock instant.
  seed.meta.lastSeenAt = FAKE_NOW - 30_000;
  seed.meta.lastSavedAt = FAKE_NOW - 30_000;
  seed.meta.createdAt = FAKE_NOW - 30_000;
  await installClock(page, FAKE_NOW);
  await seedSave(page, seed);
  await page.goto('/');

  // No offline modal for a sub-60s absence; 30s boosted at 5/s x2 credits 300.
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const afterFirst = await waitForSaved(
    page,
    (save) =>
      save.meta.lastSeenAt === FAKE_NOW &&
      Math.abs(save.economy.coins - 1_300) < 0.01 &&
      save.boost.remainingMs === 90_000 &&
      save.boost.cooldownMs === 0,
  );
  expect(Math.abs(afterFirst.economy.coins - 1_300)).toBeLessThan(0.01);

  // Immediate reload at the same fake time credits and burns nothing further.
  const storedBeforeReload = await readSave(page);
  await page.reload();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const afterReload = await readSave(page);
  expect(Math.abs((afterReload?.economy.coins ?? 0) - 1_300)).toBeLessThan(0.01);
  expect(afterReload?.economy.coins).toBe(storedBeforeReload?.economy.coins);
  expect(afterReload?.boost.remainingMs).toBe(90_000);
  expect(afterReload?.meta.lastSeenAt).toBe(FAKE_NOW);

  // Hide the page (ticks stop), advance 30s of fake time, then return: only
  // the new 30s is credited (30s boosted at 5/s x2 = +300, boost 90s -> 60s).
  // A reload at this point cannot be used: the old page's pagehide flush
  // would re-persist at the advanced fake time and erase the absence, so the
  // return-from-hidden settlement (the same settleOfflineOnLoad path) runs
  // instead, followed by a reload that must change nothing.
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'hidden',
    });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.fastForward(30_000);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible',
    });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // Flush synchronously at the frozen instant (the app's pagehide handler
  // persists immediately) so no extra online ticking can leak into the
  // numbers; the settle already credited exactly the new 30s in memory.
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  const afterAdvance = await waitForSaved(
    page,
    (save) =>
      Math.abs(save.economy.coins - 1_600) < 0.01 &&
      Math.abs(save.boost.remainingMs - 60_000) < 1 &&
      save.meta.lastSeenAt === FAKE_NOW + 30_000,
  );
  expect(afterAdvance.meta.lastSeenAt).toBe(FAKE_NOW + 30_000);

  // Reloading right after credits nothing further.
  await page.reload();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const afterFinalReload = await readSave(page);
  expect(afterFinalReload?.economy.coins).toBe(afterAdvance.economy.coins);
  expect(afterFinalReload?.boost.remainingMs).toBe(afterAdvance.boost.remainingMs);
});

test('S7 New Game cancel keeps progress; confirm resets progress but keeps settings, next ledger id is 1', async ({
  page,
}) => {
  const now = Date.now();
  await gotoSeeded(
    page,
    makeE2eSave(now, {
      meta: { seed: 4242 },
      settings: { sfx: true, music: false, reduceMotion: true },
      economy: { coins: 1_234, levels: [5, 0, 0, 0, 0, 0] },
      rp: {
        nextEntryId: 6,
        entries: [{ id: 5, at: now, type: 'engagement', amount: 9, source: 'test:seed' }],
      },
      sprint: { stage: 3, wins: 2, roundsPlayed: 9, bestScore: 100, winningDays: [] },
      staff: { unlockedIds: ['cashier'], claimedSetIds: [] },
      achievements: { claimedIds: ['mg-first-lv25'] },
      daily: { counters: { taps: 9 } },
    }),
  );

  await openMoreCard(page, 'Settings');
  await page.getByRole('switch', { name: 'Sound effects' }).click();
  await expect(page.getByRole('switch', { name: 'Sound effects' })).toHaveAttribute(
    'aria-checked',
    'false',
  );
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'More', exact: true })).toBeVisible();

  // Cancel path: nothing changes (hub New Game card opens the confirm dialog).
  await page.getByRole('button', { name: 'New Game', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Start a new game?' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  let saved = await readSave(page);
  expect(saved?.meta.seed).toBe(4242);
  expect(saved?.rp.entries).toHaveLength(1);
  expect(saved?.economy.levels[0]).toBe(5);

  // Confirm path: full reset, settings preserved.
  await page.getByRole('button', { name: 'New Game', exact: true }).click();
  await dialog.getByRole('button', { name: 'New Game', exact: true }).click();

  await expect(page.getByRole('dialog').getByRole('button', { name: 'Skip' })).toBeVisible();
  saved = await waitForSaved(
    page,
    (save) =>
      Array.isArray(save.rp.entries) &&
      save.rp.entries.length === 0 &&
      save.settings.sfx === false,
  );
  expect(saved.settings).toEqual({ sfx: false, music: false, reduceMotion: true });
  expect(saved.economy.coins).toBe(0);
  expect(saved.economy.levels).toEqual([0, 0, 0, 0, 0, 0]);
  expect(saved.rp.nextEntryId).toBe(1);
  expect(saved.sprint).toMatchObject({ stage: 1, wins: 0, roundsPlayed: 0 });
  expect(saved.staff.unlockedIds).toEqual([]);
  expect(saved.achievements.claimedIds).toEqual([]);
  expect(saved.daily.counters.taps).toBe(0);
  expect(saved.onboarding.completed).toBe(false);
  expect(saved.meta.seed).not.toBe(4242);

  // The next ledger entry after a reset uses id 1 (streak claim +5).
  await page.getByRole('dialog').getByRole('button', { name: 'Skip' }).click();
  await page.getByRole('tab', { name: /Daily/ }).click();
  await page.getByRole('button', { name: /Claim streak reward/ }).click();
  saved = await waitForSaved(page, (save) => save.rp.entries.length === 1);
  expect(saved.rp.entries[0].id).toBe(1);
  expect(saved.rp.entries[0].amount).toBe(5);
});
