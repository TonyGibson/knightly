import { chromium, expect } from '@playwright/test';
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(5500);
  const errors = [];
  page.on('pageerror', (err) => {
    errors.push(err.message);
    console.error(err);
  });
  const click = (name) => page.getByRole('button', { name, exact: true }).first().click();
  const sq = (s) => page.locator('button.square[aria-label^="' + s + '"]');
  const ready = async () => page.locator('.square:enabled').first().waitFor();
  const coach = page.locator('.coach');
  const move = async (from, to) => {
    await ready();
    await sq(from).click();
    await sq(to).click();
  };
  await page.addInitScript(() => {
    if (!localStorage.getItem('knightly-settings'))
      localStorage.setItem('knightly-settings', JSON.stringify({ reflection: false }));
  });
  await page.goto(process.env.TEST_URL || 'http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Trainer', exact: true }).click();
  await click('What if White plays exd5?');
  await expect(coach).toContainText('Recapture');
  await click('Toggle attacks');
  await expect(page.locator('.coverage b').first()).toBeVisible();
  await expect(page.locator('.overlay path').first()).toBeVisible();
  await sq('c6').dragTo(sq('d5'));
  await ready();
  await expect(coach).toContainText('cxd5');
  await click('Toggle attacks');
  for (const [a, b] of [
    ['b8', 'c6'],
    ['g8', 'f6'],
    ['c8', 'g4'],
    ['d8', 'd7']
  ])
    await move(a, b);
  await move('c6', 'a5');
  await ready();
  await expect(coach).toContainText('This line uses e6');
  await expect(coach).toContainText('Na5');
  await page.screenshot({ path: '/tmp/kncaption.png' });
  await page.locator('.grade').click();
  await expect(page.locator('dialog')).toContainText('After Na5, White could');
  await page.screenshot({ path: '/tmp/kncaptioninfo.png' });
  await click('Close');
  await move('e7', 'e6');
  await expect(coach).toContainText('Line complete');
  await click('Hide tips');
  await expect(coach.locator('p')).toHaveCount(0);
  await expect(coach).toContainText('Line complete');
  await click('Play on');
  await ready();
  await click('Progress');
  await expect(page.locator('.stats')).toContainText('100%');
  await click('Resume');
  await ready();
  await click('Openings');
  await page.getByRole('searchbox').fill('Accelerated Dragon');
  await page
    .locator('.library-screen article')
    .first()
    .getByRole('button', { name: 'Learn', exact: true })
    .click();
  await click('Restart');
  await expect(coach).toContainText('Attack d4');
  await click('Flip board');
  await expect(page.locator('.square').first()).toHaveAttribute('aria-label', 'a8 black rook');
  await click('Settings');
  await expect(page.getByLabel('Tips between games')).not.toBeChecked();
  await click('Sage');
  await click('Close');
  await click('Explore');
  await ready();
  await click('Start fresh');
  await ready();
  for (const [a, b] of [
    ['f2', 'f3'],
    ['e7', 'e5'],
    ['g2', 'g4'],
    ['d8', 'h4']
  ])
    await move(a, b);
  await expect(coach).toContainText('Black wins by checkmate');
  await expect(coach.locator('p')).toHaveCount(0);
  await click('Show tips');
  await expect(coach.locator('p')).toBeVisible();
  await click('Return');
  await expect(coach).toContainText('Attack d4');
  await page.setViewportSize({ width: 390, height: 844 });
  await move('c7', 'c5');
  await ready();
  await expect(coach).toContainText('c5');
  await expect(errors).toEqual([]);
  console.log('PASS · branches, attacks, drag, line completion, play on, resume, checkmate, mobile');
} finally {
  await browser.close();
}
