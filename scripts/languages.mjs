import { readFileSync } from 'node:fs';
import { chromium, expect } from '@playwright/test';
import { languages, translations } from '../src/lib/language.ts';
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    locale: 'es-MX',
    viewport: { width: 375, height: 790 },
    reducedMotion: 'reduce'
  });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  const go = (name) => page.getByRole('button', { name, exact: true }).first().click();
  const html = page.locator('html');
  function loadPack(code) {
    return code === 'en'
      ? {}
      : JSON.parse(
          readFileSync(new URL('../src/lib/locales/' + code + '.json', import.meta.url), 'utf8')
        );
  }
  const lang = (code) => expect(html).toHaveAttribute('lang', code);
  const picker = page.locator('.language-button');
  const open = () => picker.click();
  const choice = (code) => page.locator('.languages .choice [lang="' + code + '"]').click();
  const close = () => page.locator('dialog[open] .icon').first().click();
  const shot = (name) => page.screenshot({ path: '/tmp/kn-mobile/lang-' + name + '.png' });
  const fits = async (label) =>
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      label
    ).toBeLessThanOrEqual(1);
  await page.addInitScript(() => {
    Object.defineProperty(window, 'Translator', { configurable: true, value: undefined });
  });
  await page.goto(process.env.TEST_URL || 'http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await lang('es');
  await expect(page.locator('h1')).toContainText('Aprende ajedrez');
  await expect(page.locator('.paths')).toContainText('28 líneas guiadas');
  await shot('es');
  await open();
  await expect(page.locator('.options .choice')).toHaveCount(languages.length);
  await shot('picker');
  await page.getByRole('searchbox').fill('italian');
  await page.getByRole('searchbox').press('Enter');
  await lang('it');
  await close();
  await page.reload({ waitUntil: 'networkidle' });
  await lang('it');
  await go('Inizia lezioni');
  await go('Aiuto');
  const mark = page.locator('.hint-piece');
  await expect(mark).toHaveCount(1);
  const square = await mark.getAttribute('data-square');
  await open();
  await choice('ar');
  await close();
  await lang('ar');
  await expect(html).toHaveAttribute('dir', 'rtl');
  await expect(mark).toHaveAttribute('data-square', square);
  await expect(page.locator('.board')).toHaveCSS('direction', 'ltr');
  await shot('ar');
  await fits('ar');
  await open();
  await page.locator('.automatic').click();
  await close();
  await lang('es');
  await expect(html).toHaveAttribute('dir', 'ltr');
  await page.locator('.brand-home').click();
  await page.setViewportSize({ width: 320, height: 700 });
  for (const code of languages) {
    await open();
    await choice(code);
    await close();
    await lang(code);
    await expect(page.locator('nav button').first()).toHaveText(translations[code]?.Trainer || 'Trainer');
    await fits(code);
  }
  await open();
  await choice('fr');
  await close();
  await page.setViewportSize({ width: 1280, height: 820 });
  await shot('fr');
  await go('Ouvertures');
  await expect(page.locator('h1')).toHaveText('Ouvertures');
  await fits('fr openings');
  await page.reload({ waitUntil: 'networkidle' });
  await go('Commencer');
  await expect(page.locator('.coach')).toContainText('Ouvrez le centre');
  await open();
  await choice('en');
  await close();
  await expect(page.locator('.coach')).toContainText('Open the center');
  await page.setViewportSize({ width: 1580, height: 890 });
  await open();
  await choice('nl');
  await close();
  const rail = page.locator('.practice-rail');
  await rail.locator('.trigger').click();
  const search = rail.getByRole('combobox');
  await search.fill('verdediging');
  await rail.getByRole('option', { name: 'Caro-Kann-verdediging' }).click();
  await rail.locator('.item').filter({ hasText: 'Ruilvariant' }).click();
  await expect(rail).toContainText('6 varianten');
  await expect(rail).toContainText('8 zetten');
  await expect(page.locator('.line-progress')).toContainText('Zet 1 van 8');
  await expect(page.locator('.coach')).toContainText('Bereid …d5 voor met je c-pion.');
  await shot('nl');
  const note =
    'Support a future …d5 with your c-pawn. That way, if White takes on d5 you can recapture with a pawn.';
  for (const code of languages) {
    await open();
    await choice(code);
    await close();
    await lang(code);
    const pack = loadPack(code);
    await expect(page.locator('.coach'), code).toContainText(pack[note] ?? note);
    await expect(rail.locator('.trigger'), code).toContainText(
      pack['Caro-Kann Defense'] ?? 'Caro-Kann Defense'
    );
    await expect(rail, code).toContainText(pack['Mixed drill'] ?? 'Mixed drill');
    await expect(page.locator('.variation'), code).toContainText(
      pack['Exchange Variation'] ?? 'Exchange Variation'
    );
    await expect(page.locator('.line-progress'), code).toContainText(
      (pack.Move ?? 'Move') + ' 1 ' + (pack.of ?? 'of') + ' 8'
    );
    await expect(rail, code).toContainText(pack['Learn one line'] ?? 'Learn one line');
    await fits(code + ' trainer');
  }
  await open();
  await choice('nl');
  await close();
  await go('Hint');
  await expect(page.locator('.hint-piece')).toHaveAttribute('data-square', 'c7');
  await expect(page.locator('.coach')).toContainText('pion op c7');
  await go('Toon zet');
  await expect(page.locator('.coach')).toContainText('pion van c7 naar c6');
  await go('Openingen');
  await page.getByRole('searchbox').fill('Ruilvariant');
  await expect(page.locator('article').first()).toContainText('Ruilvariant');
  await go('Voortgang');
  await expect(page.locator('.stats')).toContainText('Dagen op rij');
  await page.locator('.brand-home').click();
  await page.locator('.paths button').filter({ hasText: 'Eindspelen' }).click();
  await expect(page.locator('.practice-main')).toContainText('Koning en pion');
  await expect(page.locator('.practice-main')).toContainText('Loper en paard');
  const plan = 'Lead with your king and escort the pawn to promotion.';
  for (const code of languages) {
    await open();
    await choice(code);
    await close();
    await lang(code);
    const pack = loadPack(code);
    await expect(page.locator('.sets'), code).toContainText(pack[plan] ?? plan);
    await expect(page.locator('.sets'), code).toContainText(pack['Bishop & knight'] ?? 'Bishop & knight');
    await fits(code + ' endgames');
  }
  await open();
  await page.locator('.automatic').click();
  await close();
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'languages', { value: ['de-AT'] });
    window.dispatchEvent(new Event('languagechange'));
  });
  await lang('de');
  expect(errors).toEqual([]);
  console.log(
    'PASS · detection, override, reload, search, RTL chessboard, all ' + languages.length + ' languages'
  );
} finally {
  await browser.close();
}
