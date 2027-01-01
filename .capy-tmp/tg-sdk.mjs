import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto('http://127.0.0.1:4173/?tgWebAppVersion=7.10&tgWebAppPlatform=web&tgWebAppData=query_id%3Dabc', { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
console.log(await page.evaluate(() => ({
  hasTelegram: typeof window.Telegram,
  hasWebApp: typeof window.Telegram?.WebApp,
  version: window.Telegram?.WebApp?.version,
  heightVar: document.documentElement.style.getPropertyValue('--tg-viewport-stable-height'),
})));
console.log('errors', JSON.stringify(errors.slice(0, 5)));
await browser.close();
