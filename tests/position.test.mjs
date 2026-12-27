import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { position } from '../src/lib/book.ts';
import { inspectSquare, continuation, material } from '../src/lib/positionGuide.ts';
import { questionFor } from '../src/lib/reflection.ts';

test('inspect, material and previews preserve the exercise board', () => {
  const game = position(['e4', 'c6', 'd4', 'd5', 'e5']);
  const fen = game.fen();
  const pawn = inspectSquare(game, 'e5');
  assert.deepEqual(pawn.defenders, ['d4']);
  assert.deepEqual(new Set(pawn.empty), new Set(['d6', 'f6']));
  assert.deepEqual(pawn.legal, []);
  assert.equal(material(game), 0);
  assert.deepEqual(
    continuation(game, ['Bf5', 'g1f3', 'e6', 'Be2', 'c5']).map((m) => m.san),
    ['Bf5', 'Nf3', 'e6', 'Be2']
  );
  assert.equal(continuation(game, ['Bf5', 'invalid']).length, 1);
  assert.equal(game.fen(), fen);
  assert.equal(material(position(['e4', 'c6', 'd4', 'd5', 'exd5'])), 1);
});
test('coverage includes a pinned knight but legal moves exclude it', () => {
  const info = inspectSquare(new Chess('4r2k/8/8/8/8/8/4N3/4K3 w - - 0 1'), 'e2');
  assert.ok(info.empty.includes('f4'));
  assert.equal(info.legal.length, 0);
});
const grade = { title: 'Inaccuracy', grade: 'Inaccuracy', bad: true, text: '' };
const pv = (move) => ({ pv: [move], score: 0 });
test('only weak moves prompt a question, and the reply highlights a queen chase', () => {
  const move = position(['e4', 'c6', 'd4', 'd5', 'exd5']).move('Qxd5');
  for (const reply of ['b1c3', 'c2c4']) {
    const q = questionFor(move, grade, pv('c6d5'), pv(reply));
    assert.match(q.correct, /queen on d5/);
    assert.equal(q.focus.lan, reply);
    assert.equal(q.target, 'd5');
    assert.equal(new Set(q.answers).size, 3);
    assert.ok(q.answers.includes(q.correct));
  }
  assert.equal(questionFor(move, { ...grade, bad: false }, pv('c6d5'), pv('b1c3')), undefined);
  assert.equal(questionFor(move, grade, pv('d8d5'), pv('b1c3')), undefined);
});
test('questions distinguish a weak king diagonal from an immediate mate', () => {
  const first = questionFor(new Chess().move('f3'), grade, pv('e2e4'), pv('e7e5'));
  assert.match(first.correct, /diagonal/);
  const mate = questionFor(position(['f3', 'e5']).move('g4'), grade, pv('e2e4'), pv('d8h4'));
  assert.match(mate.correct, /checkmate/);
  assert.equal(mate.target, 'e1');
});

import { readFileSync } from 'node:fs';
import { parseBook, lessons } from '../src/lib/book.ts';
import { identifyLine } from '../src/lib/lineInsight.ts';
import { buildReplay, replayFrame } from '../src/lib/replay.ts';

test('off-line attempts are identified at the actual named move, without predicting a variation', () => {
  const all = [...lessons, ...parseBook(readFileSync('static/openings.tsv', 'utf8'))];
  const branch = (sequence, san) => identifyLine(all, sequence, position(sequence).move(san));
  const knights = branch(['e4', 'e5', 'Nf3', 'Nc6'], 'Nc3');
  assert.equal(knights.family, 'Three Knights Opening');
  assert.match(knights.idea, /protects the e4 pawn and controls d5/);
  const scan = branch(['e4'], 'd5');
  assert.equal(scan.title, 'Scandinavian Defense');
  assert.equal(scan.order, '1. e4 d5');
  assert.match(scan.idea, /e4 immediately/);
  assert.equal(branch(['e4'], 'c6').title, 'Caro-Kann Defense');
  assert.equal(branch(['e4', 'c6', 'd4', 'd5'], 'exd5').title, 'Caro-Kann Defense · Exchange Variation');
  assert.equal(branch(['e4', 'c6', 'd4', 'd5', 'exd5'], 'Qxd5'), undefined);
});

test('the Four Pawns replay shows the bishop clearing f1 and contrasts the c5 attack on d4', () => {
  const game = position('d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f4 O-O Nf3'.split(' '));
  const before = game.fen();
  const move = game.moves({ verbose: true }).find((m) => m.san === 'c6');
  const replay = buildReplay(move, {
    played: 'c6',
    replay: { best: 'c7c5', line: ['f1e2', 'b8d7', 'e4e5'] }
  });
  assert.equal(replay.moves.length, 4);
  const frame = replayFrame(replay, 1);
  assert.equal(frame.board.get('c6').color, 'b');
  assert.equal(frame.board.get('e2').type, 'b');
  assert.equal(frame.target, 'g1');
  assert.match(frame.text, /castle kingside/);
  const alternate = replayFrame(replay, -1);
  assert.equal(alternate.target, 'd4');
  assert.equal(alternate.board.get('f1').type, 'b');
  assert.equal(game.fen(), before);
});
test('a replay of a queen chase points from the attacking pawn to the exposed queen', () => {
  const move = position(['e4', 'c6', 'd4', 'd5', 'exd5']).move('Qxd5');
  const replay = buildReplay(move, {
    played: 'Qxd5',
    replay: { best: 'c6d5', line: ['c2c4', 'not-a-move'] }
  });
  assert.equal(replay.moves.length, 2);
  const frame = replayFrame(replay, 1);
  assert.equal(frame.target, 'd5');
  assert.equal(frame.kind, 'risk');
  assert.equal(frame.arrows[1].from, 'c4');
  assert.equal(buildReplay(move, { played: 'Qxd5' }), undefined);
});
