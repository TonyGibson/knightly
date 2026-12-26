import { chromium, expect } from '@playwright/test';
const browser = await chromium.launch();
const url = process.env.TEST_URL || 'http://127.0.0.1:5173/';
try {
  const p = await browser.newPage({ viewport: { width: 1357, height: 730 } });
  const errors = [];
  p.on('pageerror', (err) => {
    errors.push(err.message);
    console.error(err.message);
  });
  p.setDefaultTimeout(4500);
  const button = (name) => p.getByRole('button', { name, exact: true }).first();
  const sq = (s) => p.locator('button.square[data-square="' + s + '"]');
  const go = async (name) => button(name).click();
  const tip = p.getByRole('tooltip');
  const shot = async (name) => p.screenshot({ path: '/tmp/knux' + name + '.png', fullPage: true });
  await p.goto(url, { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Trainer', exact: true }).click();
  await shot('initial');
  await button('Restart').hover();
  await expect(tip).toContainText('Restart this line');
  await shot('tip');
  await p.keyboard.press('Escape');
  await expect(tip).toHaveCount(0);
  await sq('d4').click();
  await expect(p.locator('.selection')).toContainText('black piece');
  await sq('c8').focus();
  await p.keyboard.press('Enter');
  await expect(p.locator('.selection')).toContainText('legal moves');
  for (let i = 0; i < 3; i++) {
    await p.keyboard.press('ArrowUp');
    await p.keyboard.press('ArrowLeft');
  }
  await expect(sq('f5')).toBeFocused();
  await p.keyboard.press('Enter');
  await expect(sq('g8')).toBeEnabled();
  await go('Previous move');
  await p.mouse.move(5, 5);
  await expect(p.locator('.coach')).toContainText('Reviewing');
  await expect(p.locator('[data-ply="6"]')).toHaveAttribute('aria-current', 'step');
  await shot('past');
  await expect(sq('g8')).toBeDisabled();
  await go('Explore here');
  await expect(sq('g1')).toBeEnabled();
  await go('Return');
  await go('Back to latest');
  await expect(sq('g8')).toBeEnabled();
  await p.keyboard.press('Home');
  await expect(p.locator('.coach')).toContainText('Starting position');
  await p.keyboard.press('End');
  await expect(sq('g8')).toBeEnabled();
  await p.keyboard.press('h');
  await expect(p.locator('.coach h3')).toContainText('Hint');
  await p.keyboard.press('Escape');
  await p.keyboard.press('?');
  await expect(p.locator('dialog')).toBeVisible();
  await p.keyboard.press('Escape');
  await expect(p.locator('dialog')).toBeHidden();
  await p.keyboard.press('Tab');
  await button('Previous move').focus();
  await expect(tip).toContainText('Previous move');
  await p.keyboard.press('Escape');
  await expect(tip).toHaveCount(0);
  for (const [width, height] of [
    [1440, 900],
    [1280, 720],
    [1024, 768],
    [961, 690],
    [768, 1024],
    [390, 844],
    [320, 680]
  ]) {
    await p.setViewportSize({ width, height });
    const sizes = await p.evaluate(() =>
      Object.fromEntries(
        ['header', 'main', '.playfield', '.trainer', '.board', '.history', '.coach'].map((s) => {
          const el = document.querySelector(s);
          const r = el.getBoundingClientRect();
          return [s, [r.x, r.right, r.width, r.height, r.bottom, el.scrollHeight].map(Math.round)];
        })
      )
    );
    console.log(width, JSON.stringify(sizes));
    if (width === 390 || width === 1440 || width === 320) await shot(width);
    expect(sizes.header[0]).toBe(sizes.main[0]);
    expect(sizes.header[1]).toBe(sizes.main[1]);
    if (width <= 960) {
      expect(sizes['.playfield'][1]).toBeCloseTo(sizes.main[1] - 1, 0);
      expect((await p.locator('.hero').boundingBox()).y).toBeLessThan(
        sizes['.board'][4] - sizes['.board'][3]
      );
    } else expect(sizes.header[1]).toBe(sizes['.trainer'][1]);
    if (width > 960) {
      expect(sizes['.playfield'][4]).toBe(sizes['.trainer'][4]);
      expect(sizes['.trainer'][4]).toBeLessThanOrEqual(height);
    }
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await p.setViewportSize({ width: 1357, height: 730 });
  await go('Previous move');
  await go('Previous move');
  await go('Retry from here');
  await expect(sq('c8')).toBeEnabled();
  await expect(p.locator('.history .current')).toContainText('e5');
  await go('Play');
  await go('Play from this position');
  await go('Resign');
  await go('Keep playing');
  await expect(sq('c8')).toBeEnabled();
  const mobile = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 }
  });
  await mobile.goto(url, { waitUntil: 'networkidle' });
  await mobile.getByRole('button', { name: 'Trainer', exact: true }).click();
  const flip = mobile.getByRole('button', { name: 'Flip board' });
  const { x, y } = await flip.boundingBox();
  const session = await mobile.context().newCDPSession(mobile);
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: x + 12, y: y + 12 }]
  });
  await expect(mobile.getByRole('tooltip')).toContainText('Flip board');
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(mobile.locator('.square').first()).toHaveAttribute('data-square', 'h1');
  await flip.tap();
  await expect(mobile.locator('.square').first()).toHaveAttribute('data-square', 'a8');
  expect(errors).toEqual([]);
  console.log('PASS · review navigation, shortcuts, responsive layout, tooltips and touch');
} finally {
  await browser.close();
}
