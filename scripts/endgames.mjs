import { chromium, expect } from '@playwright/test';
import { endings } from '../src/lib/endgames.ts';
const b = await chromium.launch();
try {
  const page = await b.newPage({ viewport: { width: 1370, height: 800 } });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', (error) => {
    errors.push(error.message);
    console.log(error.message);
  });
  await page.goto(process.env.TEST_URL || 'http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  const practice = page.locator('.practice-view');
  const go = (name) =>
    page
      .getByRole('button', { name, exact: typeof name === 'string' })
      .filter({ visible: true })
      .first()
      .click();
  const square = (s) => practice.locator('[data-square="' + s + '"]');
  const move = async (a, b) => {
    await square(a).click();
    await square(b).click();
  };
  const shot = async (name) => page.screenshot({ path: '/tmp/endings-' + name + '.png' });
  await shot('landing');
  await go(/^Endgames/);
  await expect(practice.locator('.sets article')).toHaveCount(6);
  await expect(practice.locator('.extra')).toContainText('453 positions');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await shot('menu');
  await go(/King & pawn/);
  await go('Hide coaching');
  await expect(practice.locator('.explanation')).not.toContainText('guards e8');
  await go('Show coaching');
  await go('Hint');
  await expect(square('d6')).toHaveClass(/hint-piece/);
  await go('Show move');
  await expect(square('d7')).toHaveClass(/hint-target/);
  await move('e7', 'e8');
  await go('Promote to queen');
  await expect(practice.locator('.explanation')).toContainText('capture your queen');
  await go(/Play out e8/);
  await expect(practice.locator('.prompt')).toHaveText('Draw', { timeout: 15000 });
  await go('Undo move');
  await expect(square('e7')).toHaveAttribute('aria-label', /white pawn/);
  await go('Back to lesson');
  await move('d6', 'd7');
  await expect(practice.locator('.set-content')).toContainText('Step 2');
  await shot('step');
  await move('e7', 'e8');
  await go('Promote to rook');
  await expect(practice.locator('.prompt')).toContainText('Solved');
  await go('Hide tips');
  await expect(practice.locator('.explanation')).toHaveCount(0);
  await go('Next position');
  await expect(practice.locator('.explanation')).toBeVisible();
  await go('‹ Endgames');
  await go(/Avoid stalemate/);
  await move('b1', 'g6');
  await expect(practice.locator('.explanation')).toContainText('Stalemate');
  await go('‹ Endgames');
  await go(/King & pawn/);
  await expect(practice.locator('.prompt')).toContainText('Make the king give way');
  await go('‹ Endgames');
  await go(/Endgame puzzles/);
  await expect(practice.locator('.board-bottom')).toContainText('Difficulty');
  await practice.locator('.skills button').filter({ hasText: 'Endgames' }).click();
  await page.setViewportSize({ width: 375, height: 780 });
  await shot('small');
  await go(/Close the last exit/);
  await expect(practice.locator('.prompt')).toContainText('Close the last exit');
  await shot('phone');
  await go('‹ Endgames');
  await page.setViewportSize({ width: 1370, height: 800 });
  for (const set of endings) {
    for (const p of set.positions) {
      await practice.locator('.scenarios button').filter({ hasText: p.lesson.title }).click();
      for (let i = 0; i < p.moves.length; i += 2) {
        let m = p.moves[i];
        await expect(practice.locator('.set-content')).toContainText('Step ' + (i / 2 + 1) + ' of');
        await move(m.slice(0, 2), m.slice(2, 4));
        if (m[4]) await go('Promote to queen');
      }
      await expect(practice.locator('.prompt')).toContainText(
        p.lesson.goal === 'mate' ? 'Checkmate' : 'Solved'
      );
      await go('‹ Endgames');
    }
  }
  await go('Knightly home');
  await expect(page.locator('.paths')).toContainText('15 of 15 without hints');
  await page.reload({ waitUntil: 'networkidle' });
  await go('Settings');
  await expect(page.getByLabel('Tips between games')).not.toBeChecked();
  await expect(page.getByLabel('Ask me about inaccurate moves')).toBeChecked();
  await page.getByLabel('Tips between games').check();
  await go('Close');
  await page
    .locator('.welcome img')
    .evaluateAll((images) => Promise.all(images.map((img) => img.decode())));
  await shot('home');
  expect(errors).toEqual([]);
  console.log(
    'PASS · 15 endgame scenarios, assisted play, Stockfish reply, undo, resuming, mobile, puzzles and promotion'
  );
} finally {
  await b.close();
}
