import { chromium, expect } from '@playwright/test';
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 1330, height: 750 }, reducedMotion: 'reduce' });
  p.setDefaultTimeout(6500);
  const errors = [];
  p.on('pageerror', (e) => {
    console.log(e);
    errors.push(e.message);
  });
  const go = (name, scope = p) => scope.getByRole('button', { name, exact: true }).first().click();
  const square = (s) => p.locator('main [data-square="' + s + '"]');
  const move = async (a, b) => {
    await square(a).click();
    await square(b).click();
  };
  const quiz = p.locator('dialog.reflection');
  const shot = (name) => p.screenshot({ path: '/tmp/reflect-' + name + '.png' });
  await p.goto(process.env.TEST_URL || 'http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Trainer', exact: true }).click();
  await go('What if White plays exd5?');
  await move('d8', 'd5');
  await expect(quiz).toBeVisible();
  await expect(quiz).toContainText('Why was Qxd5 inaccurate?');
  await expect(quiz.locator('.options button')).toHaveCount(3);
  await shot('question');
  // Stockfish can prefer developing Nf3 to immediately chasing the queen.
  const replyFact = (await quiz.locator('.explain > p').innerText()).includes('can play Nf3')
    ? 'The knight guards the pawn on d4.'
    : 'It attacks my queen on d5.';
  await quiz.locator('.options button').filter({ hasText: replyFact }).click();
  await expect(quiz).toContainText('You spotted it!');
  await expect(quiz.locator('.reason')).toBeVisible();
  await shot('answered');
  await go('Your move Qxd5', quiz);
  await expect(quiz.locator('[data-square=d5]')).toHaveAttribute('aria-label', /black queen/);
  await go('Try again', quiz);
  await expect(square('d8')).toHaveAttribute('aria-label', 'd8 black queen');
  await expect(p.locator('.history')).not.toContainText('Qxd5');
  await go('Play');
  await go('White', p.locator('dialog[open]'));
  await go('Free game from move one');
  await p.setViewportSize({ width: 375, height: 740 });
  await move('f2', 'f3');
  await expect(quiz).toBeVisible();
  await shot('mobile');
  await expect(p.locator('[data-ply="2"]')).toBeDisabled();
  await go('Show explanation', quiz);
  await shot('mobile-answer');
  await go('Take back', quiz);
  await expect(square('f2')).toHaveAttribute('aria-label', 'f2 white pawn');
  await move('f2', 'f3');
  await go('Show explanation', quiz);
  await go('Continue', quiz);
  await expect(p.locator('[data-ply="2"]')).toBeEnabled();
  await go('Progress');
  await p.locator('.game').filter({ hasText: 'In progress' }).first().click();
  await go('Retry this move');
  await expect(p.locator('.board-bottom')).toContainText('From your game');
  const practice = p.locator('main.practice-view .workspace');
  await practice.locator('[data-square=f2]').click();
  await practice.locator('[data-square=f3]').click();
  await expect(quiz).toBeVisible();
  await quiz.locator('.options button').filter({ hasNotText: 'diagonal' }).first().click();
  await expect(quiz).toContainText('Look at');
  await go('Turn off move questions', quiz);
  await expect(practice.locator('[data-square=f2]')).toHaveAttribute('aria-label', /white pawn/);
  await go('Trainer');
  await go('Settings');
  await expect(p.getByLabel('Ask me about inaccurate moves')).not.toBeChecked();
  await expect(p.getByLabel('Tips between games')).toBeChecked();
  await p.getByLabel('Ask me about inaccurate moves').check();
  await p.getByLabel('Ask me about inaccurate moves').uncheck();
  await go('Close');
  await p.reload({ waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Trainer', exact: true }).click();
  await go('What if White plays exd5?');
  await move('d8', 'd5');
  await expect(p.locator('.coach')).toContainText('This line uses cxd5');
  await expect(quiz).toHaveCount(0);
  expect(errors).toEqual([]);
  console.log('PASS · feedback question, comparison, retry, takeback, bot pause, archive and opt-out');
} finally {
  await browser.close();
}
