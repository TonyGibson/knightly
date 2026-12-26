import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  boardAt,
  gamePositions,
  groups,
  matchingGroup,
  newPractice,
  record,
  session
} from '../src/lib/practice.ts';
const puzzles = JSON.parse(readFileSync('static/puzzles.json', 'utf8'));
test('every local puzzle starts with the opponent and ends on a legal player move', () => {
  assert.ok(puzzles.length >= 3500);
  assert.equal(new Set(puzzles.map((p) => p.id)).size, puzzles.length);
  for (const p of puzzles) {
    assert.equal(p.moves.length % 2, 0);
    const result = boardAt(p, p.moves.length);
    if (p.themes.includes('mate')) assert.ok(result.isCheckmate(), p.id);
  }
});
test('adaptive sets include due items, match topics and avoid duplicates', () => {
  const stats = newPractice();
  const p = puzzles[0];
  record(stats, p, false, 100);
  assert.equal(stats.target, 718);
  assert.equal(session(puzzles, [], stats, 'mix', 101)[0], p);
  assert.deepEqual(session(puzzles, [], stats, 'review', 101), [p]);
  record(stats, p, true, 200);
  assert.equal(session(puzzles, [], stats, 'review', 201).length, 0);
  assert.equal(session(puzzles, [], stats, 'review', 86400201).length, 1);
  for (let i = 0; i < groups.length; i++) {
    const items = session(puzzles, [], stats, i);
    assert.equal(new Set(items).size, 5);
    assert.ok(items.every((it) => matchingGroup(it, i)));
  }
});
test('game review uses the position before the human mistake, excluding bot replies', () => {
  const game = {
    moves: ['f3', 'e5', 'g4', 'Qh4#'],
    side: 'w',
    feedback: {
      1: { bad: true, played: 'f3' },
      2: { bad: true, played: 'e5' },
      3: { bad: true, played: 'g4' }
    }
  };
  const saved = gamePositions([game, game]);
  assert.deepEqual(
    saved.map((p) => p.mistake),
    ['f3', 'g4']
  );
  assert.equal(boardAt(saved[1], 0).get('g2').type, 'p');
  assert.equal(boardAt(saved[1], 0).turn(), 'w');
});
