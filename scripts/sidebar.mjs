import { chromium, expect } from '@playwright/test';
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 1350, height: 775 } });
  p.setDefaultTimeout(6500);
  const errors = [];
  p.on('pageerror', (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  await p.addInitScript(() =>
    localStorage.setItem('knightly-settings', JSON.stringify({ reflection: false }))
  );
  await p.goto(process.env.TEST_URL || 'http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Trainer', exact: true }).click();
  const go = (name, scope = p) => scope.getByRole('button', { name, exact: true }).first().click();
  const practice = p.locator('main.practice-view');
  const rail = p.locator('.rail'),
    dialog = p.locator('dialog[open]').first(),
    main = p.locator('main');
  const sq = (s, scope = main) => scope.locator('[data-square="' + s + '"]');
  const move = async (a, b) => {
    await sq(a).click();
    await sq(b).click();
  };
  const shot = (s) => p.screenshot({ path: '/tmp/sidebar-' + s + '.png' });
  await expect(rail).toBeVisible();
  await go('Restart');
  await move('d7', 'd5');
  await expect(p.locator('.coach')).toContainText('Scandinavian Defense');
  await expect(p.locator('.coach')).toContainText('Caro-Kann');
  await shot('departure');
  await p.locator('.grade').click();
  await expect(dialog).toContainText('1. e4 d5');
  await go('Close');
  await p.reload({ waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Trainer', exact: true }).click();
  await go('Explore');
  const option = rail.locator('.branch').filter({ hasText: 'Bf5' }).first();
  await option.hover();
  await expect(main.locator('[data-from=c8][data-to=f5]')).toHaveCount(1);
  await shot('explore');
  await option.click();
  await expect(sq('f5')).toHaveAttribute('aria-label', /bishop/);
  await go('Return');
  await expect(sq('c8')).toHaveAttribute('aria-label', /bishop/);
  await go('Skills', rail);
  await go('Checkmates', rail);
  await expect(practice.locator('.puzzle-board')).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await go('Hint', practice);
  const hinted = await practice.locator('.hint-piece').getAttribute('data-square');
  await shot('puzzle');
  await practice.locator('.skills button').first().click();
  await expect(practice.locator('.set-name')).toContainText('Loose pieces');
  await practice.locator('.skills button').nth(1).click();
  await expect(practice.locator('.hint-piece')).toHaveAttribute('data-square', hinted);
  await go('Trainer');
  await go('Practice');
  await expect(practice.locator('.hint-piece')).toHaveAttribute('data-square', hinted);
  await go('Trainer');
  await go('Lines', rail);
  await rail.locator('.trigger').click();
  const picker = rail.getByRole('combobox');
  await picker.fill('not-a-real-opening');
  await expect(rail).toContainText('No matching opening');
  await picker.fill('kings indian');
  await shot('picker');
  await picker.press('Enter');
  await expect(rail.locator('.trigger')).toHaveText('King’s Indian Defense');
  await rail.locator('.item').filter({ hasText: 'Four Pawns Attack' }).click();
  for (const [a, b] of [
    ['g8', 'f6'],
    ['g7', 'g6'],
    ['f8', 'g7'],
    ['d7', 'd6'],
    ['e8', 'g8'],
    ['c7', 'c6']
  ])
    await move(a, b);
  await expect(p.locator('.watch')).toBeVisible();
  await expect(main.locator('.overlay path')).toHaveCount(1);
  await shot('coach');
  const history = await p.locator('.history').innerText();
  await p.locator('.watch').click();
  await expect(sq('c6', dialog)).toHaveAttribute('aria-label', /black pawn/);
  await expect(dialog.locator('.sequence button').nth(1)).toHaveAttribute('aria-pressed', 'true');
  await shot('reply');
  await dialog.getByRole('button', { name: /Compare lesson move/ }).click();
  await expect(dialog.locator('[data-from=c5][data-to=d4]')).toHaveCount(1);
  await shot('compare');
  await go('Back to board', dialog);
  expect(await p.locator('.history').innerText()).toBe(history);
  await expect(sq('c7')).toHaveAttribute('aria-label', /black pawn/);
  await go('Hide practice list');
  await expect(rail).toHaveCount(0);
  await go('Show practice list');
  await expect(rail).toBeVisible();
  await p.setViewportSize({ width: 375, height: 740 });
  await go('Show practice list');
  await shot('mobile');
  await rail.locator('.trigger').click();
  await picker.fill('french');
  await picker.press('Escape');
  await expect(rail).toBeVisible();
  await go('Skills', rail);
  await go('Defense', rail);
  await expect(practice.locator('.puzzle-board')).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await go('Switch skill', practice);
  await practice.locator('.skills button').last().click();
  await expect(practice.locator('.set-name')).toContainText('Calculation');
  await go('Trainer');
  await p.locator('.watch').click();
  await expect(dialog.locator('.sequence button').nth(1)).toHaveAttribute('aria-pressed', 'true');
  await shot('mobile-reply');
  await go('Back to board', dialog);
  expect(errors).toEqual([]);
  console.log('PASS · explore previews, practice switching, replay, comparison, mobile and history');
} finally {
  await browser.close();
}
