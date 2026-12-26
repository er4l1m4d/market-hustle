/**
 * Backdrop pixel proof: captures the full-viewport city backdrop canvas (in
 * reduced-motion so the frame is deterministic) for two cities and two
 * viewports, writes each PNG to tests/screenshots/ and checks the canvas is
 * painted from the city atlas rather than the old paper background.
 * `npm run verify:backdrop` then re-derives the atlas pixels independently.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import {
  FAKE_NOW,
  collectConsoleErrors,
  expectNoConsoleErrors,
  gotoSeeded,
  makeE2eSave,
} from './helpers';

let consoleErrors: string[] = [];
test.beforeEach(async ({ page }) => {
  consoleErrors = collectConsoleErrors(page);
});
test.afterEach(async () => {
  expectNoConsoleErrors(consoleErrors);
});

const OLD_PAPER = [255, 246, 230] as const;

const PAIRS = [
  { city: 'brightport', width: 390, height: 844, overrides: {} },
  { city: 'brightport', width: 1280, height: 800, overrides: {} },
  {
    city: 'amberfield',
    width: 390,
    height: 844,
    overrides: { economy: { relocationCount: 1 } },
  },
] as const;

for (const pair of PAIRS) {
  test(`backdrop ${pair.city} ${pair.width}x${pair.height} is painted from the city atlas`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: pair.width, height: pair.height });
    await gotoSeeded(
      page,
      makeE2eSave(FAKE_NOW, {
        settings: { sfx: true, music: true, reduceMotion: true },
        ...pair.overrides,
      }),
      { clockTime: FAKE_NOW },
    );

    await expect
      .poll(
        async () =>
          page.evaluate(() => {
            const canvas = document.querySelector<HTMLCanvasElement>(
              '[data-testid="stage-container"]',
            );
            return canvas !== null && canvas.width > 0;
          }),
        { timeout: 20_000 },
      )
      .toBe(true);
    await page.waitForTimeout(150);

    const dataUrl = await page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>('[data-testid="stage-container"]');
      return canvas === null ? '' : canvas.toDataURL('image/png');
    });
    const prefix = 'data:image/png;base64,';
    expect(dataUrl.startsWith(prefix)).toBe(true);
    mkdirSync('tests/screenshots', { recursive: true });
    const file = `tests/screenshots/backdrop-${pair.city}-${String(pair.width)}x${String(pair.height)}.png`;
    writeFileSync(file, Buffer.from(dataUrl.slice(prefix.length), 'base64'));

    const probe = await page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>('[data-testid="stage-container"]');
      const context = canvas?.getContext('2d') ?? null;
      if (!canvas || !context) return null;
      const at = (x: number, y: number): number[] =>
        Array.from(context.getImageData(x, y, 1, 1).data);
      const distinct = new Set<string>();
      let opaque = 0;
      for (let y = 4; y < canvas.height; y += 24) {
        for (let x = 4; x < canvas.width; x += 24) {
          const [r, g, b, a] = at(x, y);
          if (a > 0) opaque += 1;
          distinct.add(`${String(r)},${String(g)},${String(b)},${String(a)}`);
        }
      }
      return { topLeft: at(0, 0), opaque, distinct: distinct.size };
    });
    expect(probe).not.toBeNull();
    const topLeft = probe?.topLeft ?? [0, 0, 0, 0];
    expect(topLeft.slice(0, 3)).not.toEqual([...OLD_PAPER]);
    expect(probe?.opaque ?? 0).toBeGreaterThan(0);
    expect(probe?.distinct ?? 0).toBeGreaterThan(4);
  });
}
