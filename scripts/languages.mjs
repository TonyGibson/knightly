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
  // Simulate a browser that offers an optional language pack.
  await page.addInitScript(() => {
    Object.defineProperty(window, 'Translator', {
      configurable: true,
      value: {
        availability: async () => 'downloadable',
        create: async () => ({
          destroy() {},
          translate: async (text) =>
            text.includes('Open the center') ? 'Ouvrez le centre.' : 'FR ' + text
        })
      }
    });
  });
  await page.reload({ waitUntil: 'networkidle' });
  await open();
  await go('Télécharger la traduction');
  await expect(page.locator('.status')).toContainText('FR On-device');
  await close();
  await go('Commencer');
  await expect(page.locator('.coach')).toContainText('Ouvrez le centre.');
  await open();
  await choice('en');
  await close();
  await expect(page.locator('.coach')).toContainText('Open the center');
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
