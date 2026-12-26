import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lessons, parseBook } from '../src/lib/book.ts';
import { inFamily } from '../src/lib/drills.ts';
import {
  searchLines,
  catalogSections,
  indexFamilies,
  groupVariations,
  firstMoves,
  moveGroup
} from '../src/lib/catalog.ts';

const all = [...lessons, ...parseBook(readFileSync('static/openings.tsv', 'utf8'))];
const catalog = indexFamilies(all);

test('catalog shows every family once, including the guided Accelerated Dragon and related book lines', () => {
  const sections = catalogSections(catalog, '', '');
  const names = sections.flatMap((group) => group.entries.map((e) => e.name));
  assert.equal(names.length, new Set(names).size);
  assert.deepEqual(new Set(names), new Set(all.map((l) => l.family)));
  assert.deepEqual(
    sections[0].entries.map((e) => [e.line.side, e.line.moves[0]]),
    [
      ['b', 'e4'],
      ['b', 'd4'],
      ['w', 'e4']
    ]
  );
  for (const { name, lines } of catalog)
    assert.deepEqual(
      lines,
      all.filter((l) => inFamily(l, name))
    );
});
test('side and opening move filters display an actual matching line including transpositions', () => {
  for (const side of ['b', 'w'])
    for (const [move] of firstMoves) {
      const entries = catalogSections(catalog, side, move).flatMap((s) => s.entries);
      for (const e of entries) {
        assert.equal(e.line.side, side);
        assert.equal(moveGroup(e.line), move);
      }
      const expected = catalog.filter((g) =>
        g.lines.some((l) => l.side === side && moveGroup(l) === move)
      );
      assert.deepEqual(new Set(entries.map((e) => e.name)), new Set(expected.map((e) => e.name)));
    }
});
test('variation groups retain every individual line including unique names and setup moves', () => {
  for (const { lines } of catalog) {
    const book = lines.filter((l) => !l.notes);
    const groups = groupVariations(book);
    assert.equal(new Set(groups.map((g) => g.title)).size, groups.length);
    const entries = groups.flatMap((g) => g.lines);
    assert.equal(entries.length, book.length);
    assert.deepEqual(new Set(entries), new Set(book));
  }
});

test('search ranks family names and basic setups ahead of incidental variation names', () => {
  assert.equal(searchLines(all, 'Sicilian')[0].moves.join(' '), 'e4 c5');
  assert.equal(searchLines(all, 'Caro Kann Exchange')[0].title, 'Exchange Variation');
  assert.equal(searchLines(all, '1. e4 c6 2. d4 d5')[0].family, 'Caro-Kann Defense');
  assert.equal(searchLines(all, 'B12')[0].code, 'B12');
});
