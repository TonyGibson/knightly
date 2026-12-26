import { chromium, expect } from '@playwright/test';
const b = await chromium.launch();
try {
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  const errors = [];
  p.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e);
  });
  p.on('console', (e) => {
    if (e.type() === 'error') console.log(e.text().slice(0, 300));
  });
  p.setDefaultTimeout(4500);
  const btn = (name) => p.getByRole('button', { name, exact: true });
  const click = async (name) => btn(name).first().click();
  const ready = async () => p.locator('.square:enabled').first().waitFor();
  const sq = (s) => p.locator('button.square[aria-label^="' + s + '"]');
  const move = async (a, b) => {
    await ready();
    await sq(a).click();
    await sq(b).click();
  };
  const coach = p.locator('.coach');
  const print = async () => console.log(await coach.innerText());
  await p.addInitScript(() => {
    if (!localStorage.getItem('knightly-settings'))
      localStorage.setItem('knightly-settings', JSON.stringify({ reflection: false }));
  });
  await p.goto(process.env.TEST_URL || 'http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Trainer', exact: true }).click();
  await click('Show move');
  await expect(p.locator('.overlay path')).toHaveCount(1);
  await move('c8', 'f5');
  await ready();
  await print();
  await expect(coach).toContainText('Bf5');
  await click('Toggle attacks');
  await click('Previous move');
  await click('Latest position');
  await move('c6', 'c5');
  await ready();
  await print();
  await expect(coach).toContainText(/Try again/);
  await click('Explore');
  await ready();
  await print();
  await expect(coach).toContainText('Best ');
  await move('c6', 'c5');
  await ready();
  await print();
  await click('Return');
  await expect(sq('c6')).toHaveAttribute('aria-label', 'c6 black pawn');
  await click('Play');
  await click('Play from this position');
  await move('e7', 'e6');
  await ready();
  await print();
  await expect(coach).toContainText(/move|Inaccuracy|Mistake|Blunder/);
  await click('Take back');
  await ready();
  await move('e7', 'e6');
  await ready();
  await click('Progress');
  await p.locator('.game').filter({ hasText: 'In progress' }).first().click();
  await ready();
  await print();
  await click('Openings');
  await p.getByRole('searchbox').fill('Caro-Kann Exchange');
  await p
    .locator('.library-screen article')
    .first()
    .getByRole('button', { name: 'Learn', exact: true })
    .click();
  await ready();
  await print();
  await move('c7', 'c6');
  await move('d7', 'd5');
  await ready();
  await print();
  await expect(coach).toContainText('Recapture');
  await move('c6', 'd5');
  await ready();
  await click('Drill');
  await ready();
  await print();
  await click('Openings');
  await p.getByRole('searchbox').fill('London System');
  await p
    .locator('.library-screen article')
    .first()
    .getByRole('button', { name: 'Drill', exact: true })
    .click();
  await ready();
  await print();
  await click('Play');
  await p.getByRole('dialog').getByRole('button', { name: 'White', exact: true }).click();
  await click('Free game from move one');
  await move('e2', 'e4');
  await ready();
  await print();
  await click('Explore');
  await ready();
  await click('First position');
  await ready();
  await move('d2', 'd4');
  await ready();
  await print();
  await click('Return');
  await expect(sq('e4')).toHaveAttribute('aria-label', 'e4 white pawn');
  await p.reload({ waitUntil: 'networkidle' });
  await click('Progress');
  await expect(p.locator('.game').filter({ hasText: 'In progress' }).first()).toBeVisible();
  await expect(errors).toEqual([]);
  console.log('PASS');
} finally {
  await b.close();
}
