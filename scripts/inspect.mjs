import { chromium } from '@playwright/test';
const browser = await chromium.launch();
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('Error:', e.message));
page.on('console', (e) => {
  if (e.type() === 'error') console.log(e.text().slice(0, 250));
});
await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: 'Trainer', exact: true }).click();
for (const [width, height] of [
  [1440, 900],
  [1280, 720],
  [390, 844]
]) {
  await page.setViewportSize({ width, height });
  await page.screenshot({ path: '/tmp/kn' + width + '.png', fullPage: true });
}
await browser.close();
