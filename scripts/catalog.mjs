import { chromium, expect } from '@playwright/test';
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 1360, height: 780 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.setDefaultTimeout(5000);
  const button = (name) => p.getByRole('button', { name, exact: true });
  const shot = (name) => p.screenshot({ path: '/tmp/kn-screen-' + name + '.png' });
  const side = p.getByLabel('Recommended side');
  const first = p.getByLabel('White’s first move', { exact: true });
  const search = p.getByRole('searchbox');
  const cards = p.locator('.library-screen article');
  await p.goto(process.env.TEST_URL || 'http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await button('Openings').click();
  await expect(cards).toHaveCount(151);
  await side.selectOption('b');
  await first.selectOption('e4');
  await expect(cards.first()).toContainText('Caro-Kann');
  await expect(cards.filter({ hasNotText: 'Black · Against 1.e4' })).toHaveCount(0);
  await search.fill('Sicilian');
  await shot('catalog-search');
  await button('Browse Sicilian Defense').click();
  await expect(p.locator('.groups')).toBeVisible();
  await shot('catalog-group');
  const najdorf = p
    .locator('.groups button[aria-expanded]')
    .filter({ hasText: 'Najdorf Variation' })
    .first();
  await najdorf.click();
  await expect(najdorf).toHaveAttribute('aria-expanded', 'true');
  await expect(cards.first().getByRole('img')).toBeVisible();
  await expect(cards.first()).toContainText('Najdorf');
  await cards.first().getByRole('button', { name: 'Drill', exact: true }).click();
  await expect(p.locator('.player').last()).toContainText('Black');
  await button('Openings').click();
  await button('All openings').click();
  await expect(search).toHaveValue('Sicilian');
  await expect(first).toHaveValue('e4');
  await expect(side).toHaveValue('b');
  await button('Clear filters').click();
  await expect(cards).toHaveCount(151);
  await button('Dark mode').click();
  await p.setViewportSize({ width: 320, height: 740 });
  await side.selectOption('w');
  await first.selectOption('c4');
  await expect(cards.first()).toContainText('English Opening');
  await shot('catalog-filtered');
  await button('Essentials').click();
  await expect(cards).toHaveCount(1);
  await button('Mates & traps').click();
  await expect(p.getByText('No matching lines.', { exact: false })).toBeVisible();
  await button('Clear filters').click();
  await expect(cards).toHaveCount(6);
  expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
  console.log('PASS · filters, grouped search, variation drill, state restoration and mobile');
} finally {
  await browser.close();
}
