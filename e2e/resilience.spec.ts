/**
 * Resilience: Telegram cosmetic shell, static audio assets, responsive layout
 * with no horizontal overflow, and the reduce-motion class.
 */
import { expect, test, type Page } from '@playwright/test';
import {
  collectConsoleErrors,
  expectNoConsoleErrors,
  gotoSeeded,
  makeE2eSave,
  openTab,
} from './helpers';

const NOW = Date.now();

let consoleErrors: string[] = [];
test.beforeEach(async ({ page }) => {
  consoleErrors = collectConsoleErrors(page);
});
test.afterEach(async () => {
  expectNoConsoleErrors(consoleErrors);
});

async function installTelegramStub(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const calls: string[] = [];
    let backHandler: (() => void) | null = null;
    const webApp = {
      __calls: calls,
      isVersionAtLeast: () => true,
      ready() {
        calls.push('ready');
      },
      expand() {
        calls.push('expand');
      },
      setHeaderColor(c: string) {
        calls.push(`header:${c}`);
      },
      setBackgroundColor(c: string) {
        calls.push(`bg:${c}`);
      },
      BackButton: {
        show() {
          calls.push('back:show');
        },
        hide() {
          calls.push('back:hide');
        },
        onClick(cb: () => void) {
          backHandler = cb;
          calls.push('back:onClick');
        },
        offClick(cb: () => void) {
          if (backHandler === cb) backHandler = null;
          calls.push('back:offClick');
        },
      },
      __invokeBack() {
        if (backHandler) backHandler();
      },
    };
    (window as unknown as { Telegram: unknown; __tg: unknown }).Telegram = { WebApp: webApp };
    (window as unknown as { __tg: unknown }).__tg = webApp;
  });
}

async function tgCalls(page: Page): Promise<string[]> {
  return page.evaluate(
    () => (window as unknown as { __tg: { __calls: string[] } }).__tg.__calls,
  );
}

test('Telegram shell: init calls ready/expand/theme colours and the BackButton returns to the City', async ({
  page,
}) => {
  await installTelegramStub(page);
  await gotoSeeded(page, makeE2eSave(NOW));
  await expect
    .poll(async () => tgCalls(page))
    .toEqual(expect.arrayContaining(['ready', 'expand', 'header:#1a1533', 'bg:#1a1533']));
  expect(await tgCalls(page)).not.toContain('back:show');

  await openTab(page, 'Shop');
  await expect.poll(async () => (await tgCalls(page)).includes('back:show')).toBe(true);

  await page.evaluate(() => (window as unknown as { __tg: { __invokeBack(): void } }).__tg.__invokeBack());
  await expect(page.getByRole('img', { name: 'Brightport' })).toBeVisible();
});

test('the app loads and plays with no Telegram global at all', async ({ page }) => {
  await gotoSeeded(page, makeE2eSave(NOW));
  await expect(page.getByText(/TAP TO SELL/)).toBeVisible();
  await page.getByRole('button', { name: /Tap to earn/ }).click();
});

test('music assets are served and non-empty', async ({ page }) => {
  await page.goto('/');
  for (const track of ['base', 'groove', 'lift', 'sprint']) {
    const response = await page.request.get(`/audio/music/${track}.ogg`);
    expect(response.status(), track).toBe(200);
    expect((await response.body()).byteLength, track).toBeGreaterThan(1024);
  }
});

for (const viewport of [
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test(`layout ${viewport.width}x${viewport.height}: no horizontal overflow, nav visible, stage painted`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await gotoSeeded(page, makeE2eSave(NOW));
    await expect(page.getByText(/TAP TO SELL/)).toBeVisible();
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const canvas = document.querySelector<HTMLCanvasElement>('canvas');
          return canvas !== null && canvas.width > 0 && canvas.height > 0;
        }),
      )
      .toBe(true);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    await expect(page.getByRole('navigation', { name: 'Game sections' })).toBeVisible();
  });
}

test('reduce motion adds the reduce-motion class to the app frame', async ({ page }) => {
  await gotoSeeded(page, makeE2eSave(NOW, { settings: { sfx: true, music: true, reduceMotion: true } }));
  const hasClass = await page.evaluate(() => document.querySelector('.app-frame')?.className.includes('reduce-motion') ?? false);
  expect(hasClass).toBe(true);
});
