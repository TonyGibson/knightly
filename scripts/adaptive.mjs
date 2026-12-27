import { chromium, expect } from '@playwright/test';
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1330, height: 750 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const click = (name) => page.getByRole('button', { name, exact: true }).first().click();
  const square = (s) => page.locator('[data-square="' + s + '"]');
  const ready = () => page.locator('.square:enabled').first().waitFor();
  const move = async (from, to) => {
    await ready();
    await square(from).click();
    await square(to).click();
  };
  const openFamily = async (name) => {
    await click('Openings');
    const back = page.locator('.library-screen .back');
    if (await back.count()) await back.click();
    await page.locator('.library-screen .row').filter({ hasText: name }).first().click();
  };
  const mix = page.locator('.mix button');
  const side = page.getByLabel('Drill side');
  const source = page.getByLabel('Variation set');
  const coach = page.locator('.coach');
  const due = page
    .locator('.progress-screen .needs-practice article')
    .filter({ hasText: 'French Defense' });
  const adaptive = page.getByLabel('Prioritize missed variations');
  await page.addInitScript(() => {
    if (!localStorage.getItem('knightly-settings'))
      localStorage.setItem('knightly-settings', JSON.stringify({ reflection: false }));
  });
  await page.goto(process.env.TEST_URL || 'http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await openFamily('French Defense');
  await expect(side).toHaveValue('b');
  await expect(mix).toHaveText('Mix 3 lines');
  await source.selectOption('library');
  await expect(mix).not.toHaveText('Mix 3 lines');
  await source.selectOption('guided');
  await page.screenshot({ path: '/tmp/knpool.png' });
  await mix.click();
  await move('e7', 'e6');
  await move('d7', 'd5');
  await ready();
  const response = await page.locator('[data-ply="5"]').innerText();
  for (let n = 0; n < 2; n++) {
    // The bishop on c1 can take the queen on g5 in all three variations.
    await move('d8', 'g5');
    await expect(square('g5').locator('.retry-square')).toBeVisible();
    await expect(page.locator('.try-again')).toHaveText('Try again');
    await expect(coach).toContainText('Try again');
    await expect(coach.locator('.grade')).toContainText('→');
    await expect(square('d8')).toHaveAttribute('aria-label', 'd8 black queen');
  }
  await expect(page.locator('.history .current')).toHaveCSS('box-shadow', 'none');
  await click('Progress');
  await expect(due).toContainText('Black');
  await expect(due).toContainText('1 miss');
  await expect(due).toContainText('Last miss on move 3');
  await expect(due.getByRole('img')).toHaveAttribute(
    'aria-label',
    'Position after 3. ' + response.trim()
  );
  await expect(adaptive).toBeChecked();
  await adaptive.uncheck();
  await page.reload({ waitUntil: 'networkidle' });
  await click('Progress');
  await expect(adaptive).not.toBeChecked();
  await expect(due).toContainText('Black');
  await expect(due).toContainText('1 miss');
  await expect(due).toContainText('Last miss on move 3');
  await expect(due.getByRole('img')).toHaveAttribute(
    'aria-label',
    'Position after 3. ' + response.trim()
  );
  await adaptive.check();
  await page.screenshot({ path: '/tmp/kndue.png' });
  await due.getByRole('button', { name: 'e4', exact: true }).click();
  await expect(due.getByRole('img')).toHaveAttribute('aria-label', 'Position after 1. e4');
  const title = await due.locator('h3').innerText();
  await due.getByRole('button', { name: 'Drill', exact: true }).click();
  await expect(page.locator('.variation strong')).toHaveText(title);
  await expect(page.locator('.player').last()).toContainText('Black');
  await expect(page.locator('[data-ply="1"]')).toHaveText('e4');
  await openFamily('French Defense');
  await mix.click();
  await move('e7', 'e6');
  await move('d7', 'd5');
  await ready();
  await expect(page.locator('[data-ply="5"]')).toHaveText(response.trim());
  await click('New line');
  await move('e7', 'e6');
  await move('d7', 'd5');
  await ready();
  await expect(page.locator('[data-ply="5"]')).not.toHaveText(response.trim());
  await page.locator('button.variation').click();
  await side.selectOption('w');
  await mix.click();
  const variation = page.locator('.variation strong');
  await expect(variation).toHaveText(/^(Advance|Exchange|Winawer) Variation$/);
  await expect(page.locator('.variation span')).toHaveText(/^C\d{2}$/);
  await expect(coach).toContainText(await variation.innerText());
  await page.screenshot({ path: '/tmp/knwhite.png' });
  if ((await variation.innerText()) === 'Exchange Variation') await click('New line');
  await expect(variation).not.toHaveText('Exchange Variation');
  await move('e2', 'e4');
  await move('d2', 'd4');
  await move('e4', 'd5');
  await ready();
  await expect(coach).toContainText('Book move');
  await expect(page.locator('[data-ply="6"]')).toContainText('exd5');
  await expect(variation).toHaveText('Exchange Variation');
  await click('Restart');
  await expect(variation).toHaveText('Exchange Variation');
  await openFamily('English Opening');
  await expect(side).toHaveValue('w');
  await mix.click();
  const replies = new Set();
  const titles = new Set();
  for (let n = 0; n < 3; n++) {
    if (n) await click('New line');
    titles.add(await variation.innerText());
    await move('c2', 'c4');
    await ready();
    replies.add((await page.locator('[data-ply="2"]').innerText()).trim());
  }
  expect(replies.size).toEqual(3);
  expect(titles.size).toEqual(3);
  await openFamily('Scotch Game');
  await expect(source).toHaveCount(0);
  await mix.click();
  await expect(variation).not.toHaveText('Mixed variations');
  await expect(page.locator('.variation span')).toHaveText(/^C\d{2}$/);
  await move('e2', 'e4');
  await ready();
  await expect(coach).toContainText('Book move');
  await page.setViewportSize({ width: 375, height: 710 });
  await openFamily('King’s Indian Defense');
  await expect(mix).toBeVisible();
  await page.screenshot({ path: '/tmp/knpoolmobile.png' });
  await mix.click();
  await expect(page.locator('.hero')).toContainText('Mixed variations');
  await move('d7', 'd5');
  await ready();
  await expect(coach).toHaveClass(/alternate/);
  await expect(square('d5').locator('.retry-square')).toHaveCount(0);
  await page.screenshot({ path: '/tmp/knwrongmobile.png', fullPage: true });
  await move('g8', 'f6');
  await ready();
  await expect(page.locator('.retry-square')).toHaveCount(0);
  await expect(coach).toContainText('Book move');
  expect(errors).toEqual([]);
  console.log('PASS · mixed library, retries, progress, both colors and mobile');
} finally {
  await browser.close();
}
