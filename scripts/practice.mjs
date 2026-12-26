import { chromium, expect } from '@playwright/test';
const b = await chromium.launch();
try {
  const page = await b.newPage({ viewport: { width: 1320, height: 760 } });
  const errors = [];
  page.on('pageerror', (err) => {
    errors.push(err.message);
    console.log(err.message);
  });
  page.setDefaultTimeout(5000);
  const btn = (name) => page.getByRole('button', { name, exact: true }).first();
  const go = (name) => btn(name).click();
  const sq = (s, pr = false) =>
    page.locator((pr ? 'main.practice-view ' : 'main ') + '[data-square="' + s + '"]');
  async function move(a, c, pr = false) {
    await expect(sq(a, pr)).toBeEnabled();
    await sq(a, pr).click();
    await sq(c, pr).click();
  }
  const picture = (name) => page.screenshot({ path: '/tmp/kn' + name + '.png' });
  await page.addInitScript(() => {
    if (!localStorage.getItem('knightly-settings'))
      localStorage.setItem('knightly-settings', JSON.stringify({ reflection: false }));
  });
  await page.goto(process.env.TEST_URL || 'http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await go('Practice');
  const practice = page.locator('main.practice-view');
  const dialog = page.locator('dialog[open]');
  await expect(practice.locator('.puzzle-board')).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await picture('puzzle');
  const solve = async () => {
    for (let i = 0; i < 6; i++) {
      await practice.locator('button').filter({ hasText: 'Show move' }).click();
      const detail = await practice.locator('.explanation').innerText();
      const [, san, from, to] = detail.match(/Play (\S+) from (\w\d) to (\w\d)/);
      await move(from, to, true);
      if (san.includes('=')) await practice.locator('button[aria-label="Promote to queen"]').click();
      await expect(practice.locator('.instructions .prompt')).not.toContainText('Thinking…');
      if (await practice.locator('.instructions .primary.w-full').count()) return;
      await expect(practice.locator('.instructions')).not.toContainText('Try again');
    }
    throw Error('no solution');
  };
  for (let j = 0; j < 5; j++) {
    await solve();
    await go(j === 4 ? 'See results' : 'Next position');
  }
  await expect(practice).toContainText('0 of 5 without help');
  await go('Retry 5 positions');
  await go('Trainer');
  await page.reload({ waitUntil: 'networkidle' });
  await go('Progress');
  await expect(page.locator('.progress-screen')).toContainText('5 solved today');
  await go('Openings');
  await go('Mates & traps');
  await picture('traps');
  await page
    .locator('.library-screen article')
    .filter({ hasText: 'Four-move checkmate' })
    .locator('.primary')
    .click();
  for (const [a, c] of [
    ['e2', 'e4'],
    ['d1', 'h5'],
    ['f1', 'c4'],
    ['h5', 'f7']
  ])
    await move(a, c);
  await expect(page.locator('.coach')).toContainText('White wins by checkmate');
  await expect(btn('More openings')).toBeVisible();
  await go('Openings');
  await go('Mates & traps');
  await page
    .locator('.library-screen article')
    .filter({ hasText: 'Defend against Qh5' })
    .locator('.primary')
    .click();
  for (const [a, c] of [
    ['e7', 'e5'],
    ['b8', 'c6'],
    ['g7', 'g6'],
    ['g8', 'f6']
  ])
    await move(a, c);
  await expect(page.locator('.coach')).toContainText('Line complete');
  await go('Play');
  await dialog.getByRole('button', { name: 'White', exact: true }).click();
  await go('Free game from move one');
  await move('f2', 'f3');
  await expect(sq('e1')).toBeEnabled();
  await go('Practice');
  const mine = practice.locator('button').filter({ hasText: 'Your mistakes' });
  await expect(mine).toBeEnabled();
  await mine.click();
  await solve();
  await expect(practice).toContainText('In the game you played f3');
  await go('Trainer');
  await page.setViewportSize({ width: 375, height: 740 });
  await go('Practice');
  await go('Switch skill');
  await practice.locator('.skills button').first().click();
  await picture('puzzlemobile');
  await solve();
  await go('Trainer');
  expect(errors).toEqual([]);
  console.log('PASS · puzzles, assisted solves, review, traps, game mistakes and mobile');
} finally {
  await b.close();
}
