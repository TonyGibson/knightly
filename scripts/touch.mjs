import { chromium, expect } from '@playwright/test';

const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 }
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.setDefaultTimeout(7500);
  await page.addInitScript(() => {
    window.pulses = [];
    navigator.vibrate = (pattern) => !!window.pulses.push(pattern);
  });
  const button = (name) => page.getByRole('button', { name, exact: true });
  const tap = (name) => button(name).tap();
  const square = (name) => page.locator('main:visible [data-square="' + name + '"]');
  async function move(from, to) {
    await square(from).tap();
    await square(to).tap();
    await expect(button(/^Show (move|best)$/)).toBeEnabled({ timeout: 15000 });
  }
  async function checkControls() {
    for (const [width, height] of [
      [320, 568],
      [360, 640],
      [390, 844],
      [600, 800],
      [568, 320],
      [667, 375],
      [844, 390],
      [768, 1024],
      [1024, 768]
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => window.scrollTo(0, 0));
      for (const name of ['Undo move', 'Hint', 'Show move']) {
        const action = button(name);
        await expect(action).toBeInViewport({ ratio: 1 });
        expect((await action.boundingBox()).height).toBeGreaterThanOrEqual(44);
      }
      await expect(page.locator('main:visible .board').first()).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
    await page.setViewportSize({ width: 390, height: 844 });
  }

  await page.goto(process.env.TEST_URL || 'http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await tap('Start lessons');
  await checkControls();
  await expect(button('Undo move')).toBeDisabled();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(button('Show move')).toBeInViewport({ ratio: 1 });
  await tap('Show move');
  await expect(page.locator('main:visible .board').first()).toBeInViewport({ ratio: 1 });
  await expect(square('e4')).toHaveClass(/hint-target/);
  await move('e2', 'e4');
  await expect(square('e5')).toHaveAttribute('aria-label', /black pawn/);
  expect(await page.evaluate(() => window.pulses)).toEqual([]);
  await tap('Undo move');
  await expect(square('e2')).toHaveAttribute('aria-label', /white pawn/);
  await expect(square('e7')).toHaveAttribute('aria-label', /black pawn/);
  await tap('Settings');
  await page.getByRole('checkbox', { name: 'Vibrate on moves' }).check();
  await page.getByRole('checkbox', { name: 'Move sounds' }).uncheck();
  await tap('Close');
  await move('e2', 'e4');
  expect(await page.evaluate(() => window.pulses)).toEqual([12, 12]);
  await move('b1', 'c3');
  expect(await page.evaluate(() => window.pulses.at(-1))).toEqual([18, 45, 18]);
  await tap('Retry this position');
  await expect(square('e5')).toHaveAttribute('aria-label', /black pawn/);
  await tap('Explore');
  await move('g1', 'f3');
  await tap('Undo move');
  await expect(square('g1')).toHaveAttribute('aria-label', /white knight/);
  await expect(square('e5')).toHaveAttribute('aria-label', /black pawn/);

  await tap('Knightly home');
  await page.locator('.paths button').filter({ hasText: 'Endgames' }).tap();
  await page.locator('.sets .start').first().tap();
  await checkControls();
  await tap('Show move');
  await expect(square('d7')).toHaveClass(/hint-target/);
  await move('d6', 'd7');
  await tap('Undo move');
  await expect(square('d6')).toHaveAttribute('aria-label', /white king/);
  await expect(square('f7')).toHaveAttribute('aria-label', /black king/);
  await expect(button('Undo move')).toBeDisabled();
  await tap('Show move');
  await expect(square('d7')).toHaveClass(/hint-target/);
  expect(errors).toEqual([]);
  console.log('PASS · touch controls, move hints, vibration preferences and undo');
} finally {
  await browser.close();
}
