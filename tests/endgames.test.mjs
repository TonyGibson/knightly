import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { endgameLessons, reachesGoal, explainEnding } from '../src/lib/endgames.ts';
import { newPractice, record, session } from '../src/lib/practice.ts';

test('guided endgames give a legal step for every turn and reach the stated goal', () => {
  assert.equal(new Set(endgameLessons.map((p) => p.id)).size, 15);
  for (const p of endgameLessons) {
    const game = new Chess(p.fen);
    const opponent = game.turn() === 'w' ? 'b' : 'w';
    assert.ok(!game.isAttacked(game.findPiece({ type: 'k', color: opponent })[0], game.turn()), p.id);
    assert.equal(p.lesson.steps.length * 2 - 1, p.moves.length, p.id);
    for (const [i, m] of p.moves.entries()) {
      assert.ok(!game.isGameOver(), p.id);
      const move = game.move(m);
      assert.equal(reachesGoal(move), i === p.moves.length - 1, p.id);
    }
    assert.equal(game.isCheckmate(), p.lesson.goal === 'mate', p.id);
  }
});
test('a safe rook promotion works, losing the new queen, insufficient material and stalemate do not', () => {
  const p = endgameLessons[0];
  const game = new Chess(p.fen);
  assert.equal(reachesGoal(game.move('e8=Q')), false);
  game.undo();
  game.move('Kd7');
  game.move('Kf6');
  assert.ok(reachesGoal(game.move('e8=R')));
  game.undo();
  assert.ok(!reachesGoal(game.move('e8=B')));
  assert.match(explainEnding(game), /single bishop/);
  const queen = new Chess(endgameLessons.find((p) => p.id === 'ending-queen-stalemate').fen);
  queen.move('Qg6');
  assert.match(explainEnding(queen), /Stalemate/);
  const mate = new Chess(endgameLessons.find((p) => p.id === 'ending-queen-king').fen);
  for (const m of ['Qb2', 'Kg1', 'Kf3', 'Kf1']) mate.move(m);
  assert.ok(reachesGoal(mate.move('Qc1#')));
});
test('endgame lessons enter review without changing the puzzle difficulty', () => {
  const stats = newPractice();
  const target = stats.target;
  const p = endgameLessons[0];
  record(stats, p, false, 100);
  assert.deepEqual(session(endgameLessons, [], stats, 'review', 101), [p]);
  record(stats, p, true, 102);
  assert.deepEqual(session(endgameLessons, [], stats, 'review', 103), []);
  assert.equal(stats.target, target);
});
