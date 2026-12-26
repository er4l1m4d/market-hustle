/**
 * E2E resilience scenarios (Task 20 brief scenarios 8–10): Telegram cosmetic
 * shell smoke, static art/audio assets + settings persistence, and
 * responsive layout with screenshots for manual/agent visual review.
 */
import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import {
  FAKE_NOW,
  collectConsoleErrors,
  expectNoConsoleErrors,
  gotoSeeded,
  hudCoins,
  makeE2eSave,
  openMoreCard,
  readSave,
  waitForSaved,
} from './helpers';

let consoleErrors: string[] = [];
test.beforeEach(async ({ page }) => {
  consoleErrors = collectConsoleErrors(page);
});
test.afterEach(async () => {
  expectNoConsoleErrors(consoleErrors);
});

// --- Scenario 8: Telegram shell ------------------------------------------------

async function installTelegramStub(page: import('@playwright/test').Page): Promise<void> {
  await page.addInitScript(() => {
    const calls = [];
    let backHandler = null;
    const webApp = {
      __calls: calls,
      ready() {
        calls.push('ready');
      },
      expand() {
        calls.push('expand');
      },
      setHeaderColor(c) {
        calls.push(`header:${c}`);
      },
      setBackgroundColor(c) {
        calls.push(`bg:${c}`);
      },
      BackButton: {
        show() {
          calls.push('back:show');
        },
        hide() {
          calls.push('back:hide');
        },
        onClick(cb) {
          backHandler = cb;
          calls.push('back:onClick');
        },
        offClick(cb) {
          if (backHandler === cb) backHandler = null;
          calls.push('back:offClick');
        },
      },
      __invokeBack() {
        if (backHandler) backHandler();
      },
    };
    window.Telegram = { WebApp: webApp };
    window.__tg = webApp;
  });
}

async function tgCalls(page: import('@playwright/test').Page): Promise<string[]> {
  return page.evaluate(() => window.__tg.__calls as string[]);
}

test('S8 Telegram init calls ready/expand/colors, BackButton shows off Upgrades and returns via handler', async ({
  page,
}) => {
  await installTelegramStub(page);
  await gotoSeeded(page, makeE2eSave(Date.now(), { economy: { coins: 100 } }));

  await expect.poll(async () => tgCalls(page)).toEqual(
    expect.arrayContaining(['ready', 'expand', 'header:#F4B740', 'bg:#FFF6E6']),
  );
  // On Upgrades the BackButton starts hidden.
  expect(await tgCalls(page)).toContain('back:hide');
  expect(await tgCalls(page)).not.toContain('back:show');

  await page.getByRole('tab', { name: /Daily/ }).click();
  await expect.poll(async () => (await tgCalls(page)).includes('back:show')).toBe(true);

  await page.evaluate(() => window.__tg.__invokeBack());
  await expect(page.getByRole('tab', { name: /Upgrades/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
});

test('S8 Telegram BackButton dismisses the relocation modal', async ({ page }) => {
  await installTelegramStub(page);
  await gotoSeeded(
    page,
    makeE2eSave(Date.now(), {
      economy: { cityLifetimeCoins: 40_000_000_000, relocationCount: 0 },
    }),
  );
  await page.getByRole('button', { name: 'Relocate to Amberfield' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();

  await page.evaluate(() => window.__tg.__invokeBack());
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('S8 Telegram BackButton pauses a playing Sprint round', async ({ page }) => {
  await installTelegramStub(page);
  await gotoSeeded(page, makeE2eSave(Date.now()));
  await page.getByRole('tab', { name: /Sprint/ }).click();
  await page.getByRole('button', { name: 'Start Sprint' }).click();
  await page.getByRole('button', { name: 'Start Round 1' }).click();
  await expect.poll(async () => (await tgCalls(page)).includes('back:show')).toBe(true);

  await page.evaluate(() => window.__tg.__invokeBack());
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Paused' })).toBeVisible();
});

test('S8 app loads and plays normally without any Telegram global', async ({ page }) => {
  await gotoSeeded(page, makeE2eSave(Date.now(), { economy: { coins: 0 } }));
  await page.getByRole('button', { name: /^Tap to earn / }).click();
  await expect.poll(async () => hudCoins(page)).toBe(1);
});

// --- Scenario 9: assets, audio, settings ----------------------------------------

test('S9 art and music assets return 200 non-empty and every Ogg decodes in-browser', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await gotoSeeded(page, makeE2eSave(Date.now()));

  const files = [
    'art/common.json',
    'art/common.png',
    'art/staff.json',
    'art/customers.json',
    'art/brightport.json',
    'art/brightport.png',
    'art/amberfield.json',
    'art/amberfield.png',
    'art/neon_heights.json',
    'art/neon_heights.png',
    'art/pinevale.json',
    'art/pinevale.png',
    'art/duskhaven.json',
    'art/duskhaven.png',
    'art/frostmere.json',
    'art/frostmere.png',
    'audio/music/base.ogg',
    'audio/music/groove.ogg',
    'audio/music/lift.ogg',
    'audio/music/sprint.ogg',
  ];
  for (const file of files) {
    const response = await page.request.get(`/${file}`);
    expect(response.status(), `${file} status`).toBe(200);
    const body = await response.body();
    expect(body.length, `${file} non-empty`).toBeGreaterThan(0);
  }

  // Browser-side decode check (not a listening audition): every track must
  // decode to a positive duration.
  const durations = await page.evaluate(async () => {
    const tracks = ['base', 'groove', 'lift', 'sprint'];
    const ctx = new AudioContext();
    const out: Record<string, number> = {};
    for (const track of tracks) {
      const res = await fetch(`/audio/music/${track}.ogg`);
      const buffer = await res.arrayBuffer();
      const audio = await ctx.decodeAudioData(buffer);
      out[track] = audio.duration;
    }
    await ctx.close();
    return out;
  });
  for (const track of ['base', 'groove', 'lift', 'sprint']) {
    expect(durations[track], `${track}.ogg duration`).toBeGreaterThan(0);
  }
});

test('S9 HUD and More sound/music toggles flip aria state and persist across reload; boost chip shows', async ({
  page,
}) => {
  await gotoSeeded(
    page,
    makeE2eSave(Date.now(), {
      settings: { sfx: true, music: true, reduceMotion: false },
      boost: { remainingMs: 3_600_000, cooldownMs: 0 },
      economy: { levels: [4, 0, 0, 0, 0, 0] },
    }),
  );

  await expect(page.getByTestId('boost-indicator')).toContainText('×2 Boost');
  const musicButton = page.getByRole('button', { name: 'Music' });
  const sfxButton = page.getByRole('button', { name: 'Sound effects' });
  await expect(musicButton).toHaveAttribute('aria-pressed', 'true');
  await musicButton.click();
  await expect(musicButton).toHaveAttribute('aria-pressed', 'false');
  await expect(sfxButton).toHaveAttribute('aria-pressed', 'true');

  await openMoreCard(page, 'Settings');
  await expect(page.getByRole('switch', { name: 'Music' })).toHaveAttribute('aria-checked', 'false');
  await page.getByRole('switch', { name: 'Sound effects' }).click();
  await expect(page.getByRole('switch', { name: 'Sound effects' })).toHaveAttribute(
    'aria-checked',
    'false',
  );

  const saved = await waitForSaved(
    page,
    (save) => save.settings.sfx === false && save.settings.music === false,
  );
  expect(saved.settings).toMatchObject({ sfx: false, music: false });

  await page.reload();
  await expect(page.getByRole('button', { name: 'Music' })).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('button', { name: 'Sound effects' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await openMoreCard(page, 'Settings');
  await expect(page.getByRole('switch', { name: 'Music' })).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByRole('switch', { name: 'Sound effects' })).toHaveAttribute(
    'aria-checked',
    'false',
  );
});

// --- Scenario 10: responsive layout + screenshots --------------------------------

const VIEWPORTS = [
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
] as const;

async function waitForStageReady(page: import('@playwright/test').Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const canvas = document.querySelector<HTMLCanvasElement>('canvas.pixelated');
          return canvas !== null && canvas.width > 0;
        }),
      { timeout: 10_000 },
    )
    .toBe(true);
  expect(await page.locator('body').innerText()).not.toContain('Stage preview unavailable');
  // Let load-time staff-unlock toasts (3.5s TTL) expire so screenshots are
  // not taken underneath transient overlays.
  await expect
    .poll(
      async () =>
        page.evaluate(() => document.body?.innerText.includes('joined your crew') ?? false),
      { timeout: 8_000 },
    )
    .toBe(false);
  await page.waitForTimeout(350); // let a real animation frame draw
}

for (const viewport of VIEWPORTS) {
  test(`S10 viewport ${viewport.width}x${viewport.height}: no h-overflow, full-viewport backdrop canvas, tab bar, screenshot`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await gotoSeeded(
      page,
      makeE2eSave(Date.now(), {
        economy: { coins: 123_456, levels: [12, 3, 0, 0, 0, 0], counters: { taps: 40 } },
      }),
    );
    await waitForStageReady(page);

    const metrics = await page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>('[data-testid="stage-container"]');
      const rect = canvas?.getBoundingClientRect();
      const tabbar = document.querySelector('[role="tablist"][aria-label="Game sections"]');
      const tabbarBox = tabbar?.getBoundingClientRect();
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        dpr: window.devicePixelRatio,
        rect: rect
          ? {
              left: rect.left,
              top: rect.top,
              right: rect.right,
              bottom: rect.bottom,
              width: rect.width,
              height: rect.height,
            }
          : null,
        backingWidth: canvas?.width ?? 0,
        backingHeight: canvas?.height ?? 0,
        tabbarBottom: tabbarBox ? tabbarBox.bottom : null,
      };
    });
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth + 1);
    if (metrics.rect === null) throw new Error('Backdrop canvas missing');
    const rect = metrics.rect;
    expect(rect.left).toBeLessThanOrEqual(0);
    expect(rect.top).toBeLessThanOrEqual(0);
    expect(rect.right).toBeGreaterThanOrEqual(metrics.innerWidth - 1);
    expect(rect.bottom).toBeGreaterThanOrEqual(metrics.innerHeight - 1);
    expect(metrics.backingWidth).toBe(Math.round(rect.width * metrics.dpr));
    expect(metrics.backingHeight).toBe(Math.round(rect.height * metrics.dpr));
    if (viewport.width < 1024) {
      // Fixed bottom tab bar pinned to the viewport bottom.
      expect(metrics.tabbarBottom).not.toBeNull();
      expect(Math.abs((metrics.tabbarBottom as number) - metrics.innerHeight)).toBeLessThanOrEqual(2);
    }

    await expect(page.getByRole('heading', { name: /Brightport/ })).toBeVisible();
    await expect(page.getByRole('tab', { name: /Upgrades/ })).toBeVisible();

    mkdirSync('tests/screenshots', { recursive: true });
    await page.screenshot({
      path: `tests/screenshots/viewport-${viewport.width}x${viewport.height}.png`,
      animations: 'disabled',
    });
  });
}

test('S10 desktop Upgrades and Sprint intro screenshots', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoSeeded(
    page,
    makeE2eSave(Date.now(), {
      economy: { coins: 52_000, levels: [25, 12, 2, 0, 0, 0], counters: { taps: 80 } },
      sprint: { stage: 2, wins: 1, roundsPlayed: 6, bestScore: 12_345, winningDays: [] },
    }),
  );
  await waitForStageReady(page);
  mkdirSync('tests/screenshots', { recursive: true });
  await page.screenshot({
    path: 'tests/screenshots/desktop-upgrades.png',
    animations: 'disabled',
  });

  await page.getByRole('tab', { name: /Sprint/ }).click();
  await expect(page.getByRole('heading', { name: 'Hustle Sprint' })).toBeVisible();
  await page.getByRole('region', { name: 'Hustle Sprint intro' }).scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  await page.screenshot({
    path: 'tests/screenshots/desktop-sprint-intro.png',
    animations: 'disabled',
  });
});

test('S10 reduced-motion emulation plus setting toggle drives the reduce-motion class', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoSeeded(
    page,
    makeE2eSave(FAKE_NOW, { settings: { sfx: true, music: true, reduceMotion: false } }),
    { clockTime: FAKE_NOW },
  );
  expect(
    await page.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches),
  ).toBe(true);
  const shell = page.getByTestId('app-shell');
  await expect(shell).not.toHaveClass(/reduce-motion/);
  const btnTransitionSeconds = (): Promise<number> =>
    page.evaluate(() => {
      const el = document.querySelector('.sprite-button');
      return el ? Number.parseFloat(getComputedStyle(el).transitionDuration) : -1;
    });
  // Persisted "Reduce motion = Off" must win over the OS preference.
  expect(await btnTransitionSeconds()).toBeGreaterThan(0.05);

  await openMoreCard(page, 'Settings');
  const reduceSwitch = page.getByRole('switch', { name: 'Reduce motion' });
  await reduceSwitch.click();
  await expect(reduceSwitch).toHaveAttribute('aria-checked', 'true');
  await expect(shell).toHaveClass(/reduce-motion/);
  expect(await btnTransitionSeconds()).toBeLessThan(0.01);

  await reduceSwitch.click();
  await expect(shell).not.toHaveClass(/reduce-motion/);
  expect(await btnTransitionSeconds()).toBeGreaterThan(0.05);
});

test('S10 persisted reduce-motion skips levelup flash and relocation wipe and still paints the backdrop', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoSeeded(
    page,
    makeE2eSave(Date.now(), {
      settings: { sfx: true, music: true, reduceMotion: true },
      economy: {
        coins: 5_000,
        levels: [0, 0, 0, 0, 0, 0],
        cityLifetimeCoins: 40_000_000_000,
      },
    }),
  );
  await waitForStageReady(page);
  mkdirSync('tests/screenshots', { recursive: true });
  await page.screenshot({
    path: 'tests/screenshots/reduced-motion.png',
    animations: 'disabled',
  });

  await page.getByRole('button', { name: /^Buy Street Stand ×1 for / }).click();
  await waitForSaved(page, (save) => save.economy.levels[0] === 1);
  expect(await page.locator('[data-sprite="levelup"]').count()).toBe(0);

  await page.getByRole('button', { name: 'Relocate to Amberfield' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Relocate to Amberfield?' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Relocate' }).click();
  await expect(page.getByRole('heading', { name: /Amberfield/ })).toBeVisible();
  expect(await page.locator('[data-testid="stage-wipe"]').count()).toBe(0);
  expect(
    await page.evaluate(
      () => document.querySelector<HTMLCanvasElement>('[data-testid="stage-container"]')?.width ?? 0,
    ),
  ).toBeGreaterThan(0);
});
