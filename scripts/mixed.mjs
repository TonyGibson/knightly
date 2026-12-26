import { chromium, expect } from '@playwright/test';
import { Chess } from 'chess.js';
import { lessons, caro } from '../src/lib/book.ts';
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1327, height: 752 } });
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.setDefaultTimeout(6000);
  const click = (name) => page.getByRole('button', { name, exact: true }).first().click();
  const sq = (s) => page.locator('button.square[aria-label^="' + s + '"]');
  const ready = async () => page.locator('.square:enabled').first().waitFor();
  const move = async (from, to) => {
    await ready();
    await sq(from).click();
    await sq(to).click();
  };
  const grade = page.locator('.grade');
  const score = page.locator('.score');
  const hero = page.locator('.hero');
  const pool = lessons.filter((l) => l.family === caro);
  await page.addInitScript(() =>
    localStorage.setItem(
      'knightly-settings',
      JSON.stringify({ palette: 0, sound: false, reflection: false })
    )
  );
  await page.goto(process.env.TEST_URL || 'http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Trainer', exact: true }).click();
  await expect(sq('g1')).toHaveCSS('background-color', 'rgb(129, 166, 124)');
  await expect(score).toContainText(/ahead|Even/);
  const ev = await score.innerText();
  await click('Flip board');
  await expect(page.locator('.meter')).toHaveClass(/inverted/);
  expect(await score.innerText()).toEqual(ev);
  await click('Drill');
  const seen = new Set();
  for (let i = 0; i < pool.length; i++) {
    if (i) await click('Next line');
    await ready();
    await expect(hero).toContainText('Mixed variations');
    if (!i) {
      await move('f7', 'f5');
      await ready();
      await expect(grade).toContainText('→');
      await expect(sq('f7')).toHaveAttribute('aria-label', 'f7 black pawn');
      await page.screenshot({ path: '/tmp/knwrong.png' });
    }
    const game = new Chess();
    for (let j = 0; j < 16; j += 2) {
      await ready();
      const notation = await page.locator('[data-ply="' + (j + 1) + '"]').innerText();
      game.move(notation.trim().split(/\s/)[0]);
      const candidates = pool.filter((l) => game.history().every((m, i) => m === l.moves[i]));
      expect(candidates.length).toBeGreaterThan(0);
      const target = candidates[0].moves[j + 1];
      const m = game.move(target);
      const prefix = game.history().slice(0, -1);
      if (j < 4) await expect(hero).toContainText('Mixed variations');
      else if (prefix[4] === 'exd5' && j === 4) await expect(hero).toContainText('Exchange Variation');
      else if (prefix[4] !== 'Nc3' || j >= 8) await expect(hero).toContainText(candidates[0].title);
      if (j === 4 && prefix[4] === 'e5') await page.screenshot({ path: '/tmp/knadvance.png' });
      await move(m.from, m.to);
      await expect(grade).toContainText('→');
      if (candidates[0].moves.length === j + 2) {
        await expect(hero).toContainText(candidates[0].title);
        console.log(candidates[0].title, await grade.innerText());
        seen.add(candidates[0].title);
        break;
      }
      await ready();
      await expect(page.locator('.coach')).toContainText('Book move');
      await expect(score).toContainText(/ahead|Even/);
      const retained = (await sq(m.to).getAttribute('aria-label')).includes('black');
      await expect(page.locator('.move-mark')).toHaveCount(retained ? 1 : 0);
      if (i === 0 && j === 2) {
        await page.screenshot({ path: '/tmp/kndrill.png' });
        await grade.click();
        await expect(page.getByRole('dialog')).toContainText('Stockfish');
        await click('Close');
        await click('Previous move');
        await expect(score).toContainText(/ahead|Even/);
        const change = await grade.locator('span').textContent();
        expect(await score.locator('strong').innerText()).toBe(change.split(' → ')[1]);
        await click('Latest position');
      }
    }
  }
  expect(seen.size).toBe(6);
  await click('Next line');
  await click('Restart');
  await expect(hero).toContainText('Mixed variations');
  await page.locator('button.variation').click();
  await page.locator('.library-screen article .secondary').first().click();
  await expect(hero).toContainText('Advance Variation');
  await click('Restart');
  await expect(hero).toContainText('Advance Variation');
  expect(errors).toEqual([]);
  console.log('PASS · shuffled cycle, fixed line, migration, feedback and position scores');
} finally {
  await browser.close();
}
