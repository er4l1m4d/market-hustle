/**
 * Final visual-integrity smoke checks for the six city scenes and reduced motion.
 *
 * These tests do not compare screenshots to brittle pixel baselines. They verify
 * that each city paints real atlas colour data at a mobile viewport and that
 * the browser's reduced-motion preference suppresses decorative UI animation.
 */
import { expect, test } from '@playwright/test';
import { gotoSeeded, makeE2eSave } from './helpers';

const NOW = new Date(2026, 11, 30, 12, 0, 0).getTime();
const CITIES = [
  'Brightport',
  'Amberfield',
  'Neon Heights',
  'Pinevale',
  'Duskhaven',
  'Frostmere',
] as const;

for (const [cityIndex, cityName] of CITIES.entries()) {
  test(`visual integrity: ${cityName} paints its city scene at mobile size`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoSeeded(page, makeE2eSave(NOW, { economy: { relocationCount: cityIndex } }));
    await expect(page.getByText(/TAP TO SELL/)).toBeVisible();

    await expect.poll(async () => page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>('canvas');
      const context = canvas?.getContext('2d');
      if (!canvas || !context || canvas.width < 1 || canvas.height < 1) return 0;

      const colours = new Set<string>();
      for (let row = 0; row < 8; row += 1) {
        for (let column = 0; column < 8; column += 1) {
          const x = Math.min(canvas.width - 1, Math.floor(((column + 0.5) / 8) * canvas.width));
          const y = Math.min(canvas.height - 1, Math.floor(((row + 0.5) / 8) * canvas.height));
          const pixel = context.getImageData(x, y, 1, 1).data;
          if (pixel[3] > 0) colours.add(`${pixel[0]},${pixel[1]},${pixel[2]}`);
        }
      }
      return colours.size;
    })).toBeGreaterThan(3);
  });
}

test('system reduced-motion preference suppresses tap and business sprite loops', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoSeeded(page, makeE2eSave(NOW, { economy: { coins: 500 } }));

  const businessBuy = page.getByRole('button', { name: /^Buy Street Stand for/ });
  const businessSprite = businessBuy.locator('.atlas-brightport');
  await expect(businessSprite).toBeVisible();
  await expect(businessSprite).not.toHaveAttribute('style', /animation:/);

  await page.getByRole('button', { name: /Tap to earn/ }).click();
  await expect(page.locator('.float-up')).toHaveCount(0);
});
