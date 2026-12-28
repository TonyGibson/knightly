import { readFileSync, readdirSync } from 'node:fs';
import { parse } from 'svelte/compiler';
import { lessons } from '../src/lib/book.ts';
import { endings, endgameLessons } from '../src/lib/endgames.ts';
import { groups, motifs } from '../src/lib/practice.ts';
import { searchLines } from '../src/lib/catalog.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  languages,
  translations,
  detectLanguage,
  preference,
  languageName,
  sameNotation,
  makeTranslator,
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

function loadPack(code) {
  return JSON.parse(
    readFileSync(new URL('../src/lib/locales/' + code + '.json', import.meta.url), 'utf8')
  );
}

test('static interface messages are in the shared catalogue', () => {
  const messages = { ...translations.nl, ...loadPack('nl') };
  const lib = new URL('../src/lib/', import.meta.url);
  const files = [...readdirSync(lib).filter((f) => f.endsWith('.svelte')), '../routes/+page.svelte'];
  for (const file of files) {
    const source = readFileSync(new URL(file, lib), 'utf8');
    function visit(node) {
      if (!node || typeof node !== 'object') return;
      if (node.type === 'CallExpression' && node.callee.name === 't') {
        const arg = node.arguments[0];
        if (arg.type === 'Literal' && /[a-z]{2}/i.test(arg.value)) {
          assert.ok(Object.hasOwn(messages, arg.value), file + ' ' + arg.value);
        }
      }
      Object.values(node).forEach(visit);
    }
    visit(parse(source, { modern: true }).fragment);
  }
});

test('every locale covers the trainer, lessons, endgames and practice content', () => {
  const keys = Object.keys(loadPack('nl')).sort();
  const content = new Set([
    ...lessons.flatMap((l) => [l.family, l.title, ...l.notes]),
    ...endings.flatMap((set) => [set.name, set.plan]),
    ...endgameLessons.flatMap((p) => [p.lesson.title, ...p.lesson.steps, p.lesson.takeaway]),
    ...groups.flatMap((group) => [group.name, group.hint]),
    ...Object.values(motifs),
    'Lines',
    'Skills',
    'Mixed drill',
    'Learn one line',
    'Browse all openings',
    'White ahead',
    'Black ahead',
    'Move',
    'moves',
    'of',
    'Day streak',
    'Move replay',
    'Choose variation',
    'Undo move',
    'Legal destinations',
    'Restart game'
  ]);
  for (const code of languages.slice(1)) {
    const pack = loadPack(code);
    assert.deepEqual(Object.keys(pack).sort(), keys, code);
    const all = { ...pack, ...translations[code] };
    for (const text of content) assert.ok(all[text]?.trim(), code + ' ' + text);
    const t = makeTranslator(all);
    const hint = t('Look at your pawn on c7. Check which squares it can reach.');
    const reveal = t('Move the pawn from c7 to c6. ' + lessons[0].notes[0]);
    assert.ok(
      hint.includes(all.pawn) &&
        hint.includes('c7') &&
        hint.endsWith(all['Check which squares it can reach.']),
      code + ' ' + hint
    );
    assert.ok(
      reveal.includes(all.pawn) &&
        reveal.includes('c7') &&
        reveal.includes('c6') &&
        reveal.endsWith(all[lessons[0].notes[0]]),
      code + ' ' + reveal
    );
    assert.doesNotMatch(hint + reveal, /[{}]|undefined/);
    const moves = 'B12 · 1. e4 c6 2. d4 d5 3. exd5 cxd5 4. Nf3 O-O';
    assert.equal(t(moves), moves, code);

    for (const [text, value] of Object.entries(pack)) {
      assert.ok(value.trim(), code + ' ' + text);
      // Catch untranslated sentences even when a longer note is only partly in English.
      for (const sentence of text.split(/(?<=[.!?]) (?=[A-Z])/)) {
        if (sentence.length >= 18 && /[.?!]$/.test(sentence)) {
          assert.ok(!value.includes(sentence), code + ' ' + sentence);
        }
      }
      const slots = (s) => (s.match(/\{\w+\}/g) ?? []).sort();
      assert.deepEqual(slots(value), slots(text), code + ' ' + text);
      // Local grammar may place a square before the piece attacking it.
      // Every referenced move and number must still be present exactly once per use.
      assert.equal(sameNotation(text, value, true), true, code + ' ' + text + ' => ' + value);
      assert.doesNotMatch(value, /[⁇�]|https?:\/\//, code + ' ' + text);
    }
    for (const key of ['Learn one line', 'Browse all openings', 'Mixed drill', lessons[0].notes[0]])
      assert.notEqual(pack[key], key, code + ' ' + key);
  }
});

test('localizing commentary keeps chess data and searches both names', () => {
  const t = makeTranslator({ ...loadPack('nl'), ...translations.nl });
  assert.equal(t('Move the pawn from c7 to c6.'), 'Verplaats de pion van c7 naar c6.');
  assert.equal(t('White’s knight on b1 moves to c3.'), 'Wit · paard b1 → c3.');
  assert.equal(
    t('White’s queen on h5 takes the pawn on f7. Checkmate.'),
    'Wit · dame h5 × pion f7. Schaakmat.'
  );
  assert.equal(
    t('1. e4 c6 2. d4 d5 3. exd5 cxd5 4. Nf3 O-O'),
    '1. e4 c6 2. d4 d5 3. exd5 cxd5 4. Nf3 O-O'
  );
  const filtered = searchLines(lessons, 'Caro-Kann-verdediging Ruilvariant', t);
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].title, 'Exchange Variation');
  assert.deepEqual(filtered, searchLines(lessons, 'Caro-Kann Defense Exchange', t));
});
