import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lessons, parseBook, position, caro } from '../src/lib/book.ts';
import { DrillPicker, DrillRound, drillId, buildMix, preferredMix, inFamily } from '../src/lib/drills.ts';

test('all lesson positions and hints', () => {
  for (const l of lessons) {
    assert.equal(l.notes.length, Math.ceil(l.moves.length / 2));
    assert.deepEqual(position(l.moves).history(), l.moves);
  }
});
test('all database lines are legal', () => {
  const lines = parseBook(readFileSync('static/openings.tsv', 'utf8'));
  assert.equal(lines.length, 3865);
  for (const l of lines) assert.deepEqual(position(l.moves).history(), l.moves);
});

test('mixed Caro-Kann drills cover all six lines before repeating', () => {
  const picker = new DrillPicker();
  const pool = buildMix(lessons, caro, 'b', 'guided');
  const next = () => picker.draw(pool, {});
  const repertoire = lessons.filter((l) => l.family === caro);
  assert.equal(repertoire.length, 6);
  for (let cycle = 0; cycle < 10; cycle++) {
    const lines = Array.from({ length: 6 }, () => next());
    assert.deepEqual(new Set(lines), new Set(repertoire));
    for (const l of lines) {
      assert.equal(l.side, 'b');
      assert.deepEqual(l.moves.slice(0, 2), ['e4', 'c6']);
      for (let i = 1; i < l.moves.length; i += 2) {
        const prefix = l.moves.slice(0, i).join(' ');
        const replies = lines
          .filter((other) => other.moves.slice(0, i).join(' ') === prefix)
          .map((other) => other.moves[i]);
        assert.equal(new Set(replies).size, 1, 'Black must never need to guess an unrevealed branch');
      }
    }
  }
});

const all = [...lessons, ...parseBook(readFileSync('static/openings.tsv', 'utf8'))];
test('all opening families offer every distinct playable line for each side', () => {
  for (const side of ['w', 'b']) {
    const picker = new DrillPicker();
    for (const family of new Set(all.map((l) => l.family))) {
      const mix = buildMix(all, family, side, 'library');
      const expected = new Set(
        all
          .filter(
            (l) =>
              inFamily(l, family) && (!l.trap || l.side === side) && (side === 'w' || l.moves.length >= 2)
          )
          .map((l) => l.moves.join(' '))
      );
      assert.equal(mix.lines.length, expected.size);
      const seen = new Set(mix.lines.map(() => picker.draw(mix, {}).moves.join(' ')));
      assert.deepEqual(seen, expected);
    }
  }
  const dragon = buildMix(all, 'Accelerated Dragon', 'b', 'library');
  assert.ok(dragon.lines.length > 3);
  assert.ok(dragon.lines.every((l) => l.moves.slice(0, 8).join(' ') === 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6'));
  assert.equal(
    preferredMix(
      all,
      all.find((l) => l.family === 'Saragossa Opening'),
      'w'
    ).lines.length,
    1
  );
});
test('mixed practice accepts valid choices by the learner, and follows the resulting branch', () => {
  const french = preferredMix(
    all,
    lessons.find((l) => l.family === 'French Defense'),
    'w'
  );
  assert.equal(french.lines.length, 3);
  const picker = new DrillPicker(() => 0);
  const selected = picker.draw(french, {});
  const prefix = selected.moves.slice(0, 4);
  const other = picker.continueWith(french, selected, prefix, 'exd5', {});
  assert.equal(other.title, 'Exchange Variation');
  assert.equal(other.moves[5], 'exd5');
  assert.equal(picker.continueWith(french, selected, prefix, 'h4', {}), undefined);
  assert.equal(picker.draw(french, {}), selected);
});
test('mistakes count once per decision, persist by side and ease only with clean recall', () => {
  const stats = {};
  const line = lessons[0],
    id = drillId(line, 'b');
  const round = new DrillRound();
  for (const ply of [1, 1, 3]) round.miss(stats, line, 'b', ply);
  round.finish(stats, line, 'b');
  const assisted = new DrillRound();
  assisted.assisted = true;
  assisted.finish(stats, line, 'b');
  new DrillRound().finish(stats, line, 'w');
  assert.deepEqual(stats[id], { misses: 2, priority: 2, lastMissPly: 3 });
  const loaded = JSON.parse(JSON.stringify(stats));
  new DrillRound().finish(loaded, line, 'b');
  assert.deepEqual(loaded[id], { misses: 2, priority: 1, lastMissPly: 3 });
  new DrillRound().finish(loaded, line, 'b');
  assert.equal(loaded[id].priority, 0);
});
test('repeat misses get extra practice between other variations without starving unseen ones', () => {
  const mix = buildMix(all, 'English Opening', 'w', 'guided');
  const hard = mix.lines.at(-1);
  const stats = { [drillId(hard, 'w')]: { priority: 2, misses: 2 } };
  const picker = new DrillPicker(() => 0);
  const draws = Array.from({ length: 4 }, () => picker.draw(mix, stats));
  assert.deepEqual(draws, [hard, mix.lines[0], hard, mix.lines[1]]);
  assert.equal(new DrillPicker(() => 0).draw(mix, {}), mix.lines[0]);
});

test('a two-line mix still gives repeated misses extra practice', () => {
  const mix = buildMix(lessons.slice(0, 2), caro, 'b', 'guided');
  const hard = mix.lines[0];
  const stats = { [drillId(hard, 'b')]: { priority: 3, misses: 3 } };
  const picker = new DrillPicker();
  const draws = Array.from({ length: 12 }, () => picker.draw(mix, stats));
  assert.equal(draws.filter((l) => l === hard).length, 8);
});

import { recognizeVariation } from '../src/lib/drills.ts';
test('Black learns only the branch visible on the board, including Exchange into Panov', () => {
  for (const source of ['guided', 'library']) {
    const pool = buildMix(all, caro, 'b', source);
    const identify = (m) => recognizeVariation(pool, all, m.split(' '))?.title;
    assert.equal(identify('e4 c6 d4 d5'), undefined);
    assert.equal(identify('e4 c6 d4 d5 e5'), 'Advance Variation');
    assert.equal(identify('e4 c6 d4 d5 exd5'), 'Exchange Variation');
    assert.equal(identify('e4 c6 d4 d5 exd5 cxd5'), 'Exchange Variation');
    assert.equal(identify('e4 c6 d4 d5 exd5 cxd5 c4'), 'Panov Attack');
    assert.equal(identify('e4 c6 d4 d5 f3'), 'Fantasy Variation');
    assert.equal(identify('e4 c6 Nc3 d5 Nf3'), 'Two Knights Attack');
  }
  for (const l of lessons) {
    const mix = buildMix(all, l.family, 'b', 'guided');
    assert.equal(recognizeVariation(mix, all, l.moves.slice(0, l.namedAt))?.title, l.title);
  }
});
test('traps teach the intended side and both mating patterns checkmate', () => {
  const scholar = buildMix(all, 'Scholar’s Mate', 'b', 'guided');
  assert.equal(scholar.lines.length, 2);
  assert.ok(scholar.lines.every((l) => l.side === 'b' && !position(l.moves).isCheckmate()));
  assert.equal(lessons.filter((l) => l.trap && position(l.moves).isCheckmate()).length, 2);
});
