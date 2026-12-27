import { chromium, expect } from '@playwright/test';
import { lessons } from '../src/lib/book.ts';
import { drillId } from '../src/lib/drills.ts';
import { Chess } from 'chess.js';

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 768 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(6500);
  const errors = [];
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  const click = (name, scope = page) => scope.getByRole('button', { name, exact: true }).first().click();
  const shot = (name) => page.screenshot({ path: '/tmp/revisit-' + name + '.png' });
  const stats = () => page.evaluate(() => JSON.parse(localStorage.getItem('knightly-stats')));
  const ready = () => page.locator('main.lesson .square:enabled').first().waitFor();
  const play = async (a, b, final = false) => {
    await ready();
    for (const s of [a, b]) await page.locator('main.lesson [data-square=' + s + ']').click();
    if (!final) await ready();
  };
  const drills = {
    [drillId(lessons[0], 'w')]: { priority: 2, misses: 4, lastMissPly: 0 },
    [drillId(lessons[1], 'b')]: { priority: 1, misses: 3 }
  };
  await page.addInitScript((drills) => {
    localStorage.setItem('knightly-settings', JSON.stringify({ reflection: false }));
    if (!localStorage.getItem('knightly-stats'))
      localStorage.setItem('knightly-stats', JSON.stringify({ drills }));
  }, drills);
  await page.goto(process.env.TEST_URL || 'http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await click('Progress');
  const cards = page.locator('.progress-screen article');
  await expect(cards.first().getByRole('img')).toHaveAttribute('aria-label', 'Starting position');
  await expect(cards.last()).not.toContainText('Last miss');
  await shot('progress');
  await click('Drill', cards.first());
  const prior = await stats();
  await play('d2', 'd4');
  await expect(page.locator('.coach.alternate')).toContainText('Different');
  await expect(page.locator('.coach')).not.toContainText(/\be4\b/);
  expect(await stats()).toEqual(prior);
  await click('Play it out');
  await ready();
  await expect(page.locator('[data-ply="1"]')).toContainText('d4');
  await click('Back to drill');
  await expect(page.locator('.coach.alternate')).toContainText('Different');
  await expect(page.locator('[data-square=d2]')).toHaveAttribute('aria-label', /white pawn/);
  await click('Openings');
  const bar = page.locator('.collections');
  const search = bar.getByRole('searchbox');
  for (const width of [1360, 390]) {
    await page.setViewportSize({ width, height: 768 });
    await page.evaluate(() => window.scrollTo(0, 1800));
    await expect.poll(async () => (await bar.boundingBox()).y).toBeCloseTo(0, 0);
    await shot('sticky-' + width);
    await click('Essentials', bar);
    await expect(page.locator('.collection-heading').first()).toBeInViewport();
    await click('All openings', bar);
    await page.evaluate(() => window.scrollTo(0, 1800));
    await search.fill('e4');
    await expect(page.locator('.collection-heading').first()).toBeInViewport();
    await search.fill('');
  }
  await page.setViewportSize({ width: 1360, height: 768 });
  await click('Mates & traps', bar);
  await click('Drill', page.getByRole('article', { name: 'Defend against Qf3' }));
  await play('e7', 'e5');
  await play('b8', 'c6');
  await play('f7', 'f6');
  const coach = page.locator('.coach');
  await expect(coach).toContainText('Try again');
  const original = await stats();
  const reply = (await coach.locator('.watch').innerText()).replace('Watch ', '').trim();
  await shot('wrong');
  await click('Play it out');
  await ready();
  await expect(page.locator('[data-ply="6"]')).toContainText('f6');
  await expect(page.locator('[data-ply="7"]')).toHaveText(reply);
  await expect(page.locator('.hero')).toContainText('Scholar’s Mate');
  await expect(page.locator('.board .overlay path').first()).toBeVisible();
  await shot('playing');
  const game = new Chess();
  for (const san of ['e4', 'e5', 'Bc4', 'Nc6', 'Qf3', 'f6', reply]) game.move(san);
  const next = game.moves({ verbose: true })[0];
  await play(next.from, next.to);
  await expect(page.locator('[data-ply="9"]')).toBeVisible();
  await click('Take back');
  await expect(page.getByRole('button', { name: 'Take back' })).toBeDisabled();
  await click('Back to drill');
  await expect(coach).toContainText('Try again · f6');
  await expect(page.locator('[data-square=f7]')).toHaveAttribute('aria-label', /black pawn/);
  expect(await stats()).toEqual(original);
  await page.setViewportSize({ width: 375, height: 760 });
  await coach.locator('.watch').click();
  await click('Play it out', page.locator('dialog[open]'));
  await click('Back to drill');
  await page.waitForTimeout(550);
  await expect(page.locator('[data-ply="7"]')).toHaveCount(0);
  await play('g8', 'f6', true);
  await expect(coach).toContainText('Line complete');
  expect(errors).toEqual([]);
  console.log(
    'PASS · sticky filters, old and new progress, temporary Stockfish games, undo, return and retry'
  );
} finally {
  await browser.close();
}
