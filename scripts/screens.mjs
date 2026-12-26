import { chromium, expect } from '@playwright/test';
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 800 } });
  page.setDefaultTimeout(4500);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const go = (name) => page.getByRole('button', { name, exact: true }).first().click();
  const shot = (name) =>
    page.screenshot({ path: '/tmp/kn-screen-' + name + '.png', animations: 'disabled' });
  const screen = async (name) => {
    await go(name);
    await expect(page.locator('nav [aria-current=page]')).toHaveText(name);
    await expect(page.getByRole('main')).toHaveCount(1);
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    await expect(page.locator('main:visible')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  };
  await page.goto(process.env.TEST_URL || 'http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Trainer', exact: true }).click();
  const board = page.locator('[data-square=e5]');
  const theme = page.getByRole('button', { name: 'Dark mode', exact: true });
  await go('Hint');
  await theme.click();
  await expect(theme).toHaveAttribute('aria-pressed', 'true');
  await expect(board).toHaveAttribute('aria-label', /white pawn/);
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark');
  await shot('trainer');
  await screen('Openings');
  const caro = page.locator('.library-screen article').first();
  await expect(caro.getByRole('img')).toHaveAttribute('aria-label', /3. e5/);
  await shot('openings');
  await caro.getByRole('button', { name: 'c6', exact: true }).click();
  await expect(caro.getByRole('img')).toHaveAttribute('aria-label', /1…c6/);
  await expect(page.locator('.library-screen h1')).toHaveText('Openings');
  await page.locator('.library-screen .row').filter({ hasText: 'French Defense' }).first().click();
  const input = page.getByRole('searchbox');
  await input.fill('Exchange');
  await screen('Progress');
  await shot('progress');
  await screen('Practice');
  await expect(page.locator('.puzzle-board')).toBeVisible();
  await shot('practice');
  await screen('Openings');
  await expect(input).toHaveValue('Exchange');
  await expect(page.locator('.library-screen h1')).toHaveText('French Defense');
  await shot('family');
  await screen('Trainer');
  await expect(page.locator('.coach')).toContainText('Hint');
  await page.reload({ waitUntil: 'networkidle' });
  await expect(theme).toHaveAttribute('aria-pressed', 'true');
  for (const width of [1024, 625, 540, 390, 320]) {
    await page.setViewportSize({ width, height: width === 625 ? 867 : 800 });
    for (const name of ['Trainer', 'Openings', 'Progress', 'Practice']) {
      await screen(name);
      if (width === 390 || name === 'Trainer') await shot(name + width);
    }
  }
  await go('Settings');
  await page.getByRole('checkbox', { name: 'Dark mode' }).uncheck();
  await go('Close');
  await expect(theme).toHaveAttribute('aria-pressed', 'false');
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light');
  await page.setViewportSize({ width: 1440, height: 760 });
  await screen('Openings');
  await expect(page.locator('.library-screen .mini').first()).toBeVisible();
  await shot('catalog');
  const search = page.getByRole('searchbox');
  const tabs = page.getByRole('group', { name: 'Browse openings' });
  const rect = async (locator) => await locator.boundingBox();
  const geometry = async () => {
    const card = page.locator('.library-screen article').first();
    const board = await rect(card.getByRole('img'));
    const strip = await rect(card.getByRole('group', { name: 'Preview a move' }));
    const learn = await rect(card.getByRole('button', { name: 'Learn', exact: true }));
    const drill = await rect(card.getByRole('button', { name: 'Drill', exact: true }));
    expect(strip.y).toBeGreaterThan(board.y + board.height);
    expect(learn.y).toBeGreaterThan(strip.y + strip.height);
    expect(drill.y).toBe(learn.y);
    return [board.width, strip.width, learn.width, drill.height];
  };
  expect((await rect(page.locator('.collections .search'))).y).toBeCloseTo((await rect(tabs)).y, 0);
  const sizes = await geometry();
  await go('Essentials');
  await shot('essentials');
  expect(await geometry()).toEqual(sizes);
  await search.fill('Caro-Kann');
  await expect(page.getByRole('article')).toHaveCount(3);
  await go('Mates & traps');
  await expect(search).toHaveValue('Caro-Kann');
  await expect(page.getByText(/No matching lines/)).toBeVisible();
  await search.fill('');
  await shot('traps');
  expect(await geometry()).toEqual(sizes);
  await go('All openings');
  await caro.getByRole('button', { name: 'Drill', exact: true }).click();
  await expect(page.locator('.hero')).toContainText('Advance Variation');
  await screen('Openings');
  await page.locator('.library-screen .row').filter({ hasText: 'Scholar’s Mate' }).first().click();
  await expect(page.locator('.library-screen article')).toHaveCount(3);
  await shot('scholar');
  const line = page.locator('.library-screen article').first();
  await line.getByRole('button', { name: 'Qh5', exact: true }).click();
  await expect(line.getByRole('img')).toHaveAttribute('aria-label', /2. Qh5/);
  await line.getByRole('button', { name: 'Learn', exact: true }).click();
  await expect(page.locator('.player').last()).toContainText('White');
  await screen('Openings');
  await theme.click();
  await page.setViewportSize({ width: 390, height: 840 });
  await shot('scholar-small');
  await page
    .locator('.library-screen article')
    .nth(1)
    .getByRole('button', { name: 'Drill', exact: true })
    .click();
  await expect(page.locator('.player').last()).toContainText('Black');
  await screen('Openings');
  await go('Mix 2 defenses');
  await expect(page.locator('.player').last()).toContainText('Black');
  await expect(page.locator('.coach')).toContainText('2 lines');
  expect(errors).toEqual([]);
  console.log('PASS · theme persistence, screen navigation, search and mobile layouts');
} finally {
  await browser.close();
}
