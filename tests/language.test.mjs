import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  languages,
  translations,
  detectLanguage,
  preference,
  languageName,
  sameNotation,
  searchKey
} from '../src/lib/language.ts';

test('browser order, region variants and invalid preferences', () => {
  assert.equal(detectLanguage(['bad_tag', 'xx', 'es-MX', 'it']), 'es');
  assert.equal(detectLanguage(['pt-BR']), 'pt');
  assert.equal(detectLanguage(['zh-TW']), 'zh-Hant');
  assert.equal(detectLanguage(['zh-Hans-HK']), 'zh');
  assert.equal(detectLanguage(['nb-NO']), 'no');
  assert.equal(detectLanguage(['xx']), 'en');
  assert.equal(preference('constructor'), 'auto');
  assert.equal(preference('es'), 'es');
  assert.equal(searchKey(' Español '), 'espanol');
});
test('every selectable language has the same core messages', () => {
  for (const code of languages) {
    assert.ok(languageName(code));
    assert.equal(detectLanguage([code]), code);
    if (code === 'en') continue;
    for (const source of Object.keys(translations.es))
      assert.ok(translations[code][source]?.trim(), code + ' ' + source);
  }
});
test('machine translations preserve numbers and chess notation', () => {
  assert.ok(sameNotation('Play Nf3 then O-O.', 'Juega Nf3 y luego O-O.'));
  assert.ok(!sameNotation('Play Qxf7#.', 'Juega Qxf7.'));
  assert.ok(!sameNotation('Push e8=Q.', 'Avanza e8=R.'));
  assert.ok(!sameNotation('Play e5.', 'Juega e6.'));
});
