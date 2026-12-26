import { chromium, expect } from '@playwright/test';

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 800 } });
  page.setDefaultTimeout(7500);
  const errors = [],
    engines = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    if (request.url().includes('/engine/')) engines.push(request.url());
  });
  const click = (name) => page.getByRole('button', { name, exact: typeof name === 'string' }).click();
  const home = () => click('Knightly home');
  await page.goto(process.env.TEST_URL || 'http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await expect(page.locator('main.welcome h1')).toContainText('Learn chess');
  await expect(page.locator('.lesson')).toHaveCount(0);
  for (const width of [1440, 1280, 1200, 1100, 950, 740, 691, 412, 390, 360, 320]) {
    await page.setViewportSize({ width, height: 844 });
    const cards = page.locator('.paths button');
    await expect(cards).toHaveCount(5);
    const start = page.getByRole('button', { name: 'Start lessons', exact: true });
    expect(
      await start.evaluate((button) => {
        const range = document.createRange();
        range.selectNodeContents(button.firstChild);
        return range.getClientRects().length;
      })
    ).toBe(1);
    expect(
      await cards.locator('strong').evaluateAll((titles) => titles.every((t) => t.offsetHeight < 30))
    ).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  expect(engines).toEqual([]);
  await page.setViewportSize({ width: 390, height: 844 });
  await click('Start lessons');
  await expect(page.locator('.opening')).toContainText('Italian Game');
  const square = (s) => page.locator('main.lesson [data-square="' + s + '"]');
  await square('e2').click();
  await square('e4').click();
  await expect(square('e5')).toHaveAttribute('aria-label', /black pawn/);
  await expect(page.locator('.coach')).toContainText('Book move');
  await home();
  await click('Back to trainer');
  await expect(square('e5')).toHaveAttribute('aria-label', /black pawn/);
  await home();
  await click(/^Openings /);
  await expect(page.locator('.library-screen')).toBeVisible();
  await home();
  await click('Browse openings');
  await expect(page.locator('.library-screen')).toBeVisible();
  await home();
  await click(/^Daily puzzles/);
  await expect(page.locator('.practice-view .puzzle-board')).toBeVisible();
  await home();
  await click(/^Review moves/);
  await expect(page.locator('.progress-screen')).toBeVisible();
  await home();
  await click(/^Play a bot/);
  await click('Start game');
  await expect(square('e2')).toHaveAttribute('aria-label', /white pawn/);
  await expect(page.locator('.modes .chosen')).toHaveText('Play');
  expect(errors).toEqual([]);
  console.log(
    'PASS · welcome, first lesson, return to board, library, daily puzzles, progress and bot game'
  );
} finally {
  await browser.close();
}
