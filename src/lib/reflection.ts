import { Chess, SQUARES, type Move, type Square } from 'chess.js';
import { names } from './book.ts';
import type { Feedback, Evaluation } from './engine';

export type Question = {
  played: Move;
  better: Move;
  reply?: Move;
  feedback: Feedback;
  focus: Move;
  answers: string[];
  correct: string;
  detail: string;
  target?: Square;
  prompt: string;
};

// Ask about a verifiable effect of a move, not a guessed reason for the engine's score.
function effect(move: Move, played: Move, better: Move) {
  const after = new Chess(move.after);
  const before = new Chess(move.before);
  const name = names[move.promotion ?? move.piece];
  const controls = (s: Square) => after.attackers(s, move.color).includes(move.to);
  const squares = SQUARES.filter(controls);
  const targets = squares.filter((s) => after.get(s)?.color === after.turn());
  const center = (['d4', 'e4', 'd5', 'e5'] as Square[]).filter(controls);
  const newAttack = targets.find((s) => !before.isAttacked(s, move.color));
  const attacked =
    move.color !== played.color && targets.includes(played.to) ? played.to : (newAttack ?? targets[0]);
  const defended = squares.find(
    (s) =>
      after.get(s)?.color === move.color &&
      before.isAttacked(s, after.turn()) &&
      after.get(s)?.type !== 'k'
  );
  const king = SQUARES.find((s) => after.get(s)?.type === 'k' && after.get(s)?.color === after.turn());
  const piece = (s: Square) => names[after.get(s)!.type] + ' on ' + s;
  const from = 'From ' + move.to + ', the ' + name;
  const wrong: string[] = [];
  if (!after.isCheck()) wrong.push('It gives check.');
  if (!move.captured) wrong.push('It captures a piece or pawn.');
  for (const s of ['e4', 'd4', 'e5', 'd5'] as Square[]) {
    if (!controls(s) && s !== move.to) wrong.push('The ' + name + ' now covers ' + s + '.');
  }
  for (const s of SQUARES) {
    const p = after.get(s);
    if (p && s !== move.to && !controls(s) && p.type !== 'k') {
      wrong.push(
        'The ' + name + ' ' + (p.color === move.color ? 'guards' : 'attacks') + ' the ' + piece(s) + '.'
      );
    }
  }
  if (move.piece !== 'k') wrong.push('It castles the king.');
  if (!move.promotion) wrong.push('It promotes a pawn.');
  const fact = (correct: string, detail: string, priority: number, target?: Square) => ({
    correct,
    detail,
    priority,
    target,
    wrong
  });
  if (after.isCheckmate())
    return fact(
      'It delivers checkmate.',
      'The king is in check. No capture, block or king move can save it.',
      10,
      king
    );
  const response = move.color !== played.color;
  if (response && !move.captured && attacked === played.to && played.piece === 'q' && !after.isCheck()) {
    const cost =
      better.piece !== 'q' && better.to === played.to && played.captured && better.captured
        ? 'Both moves take on ' +
          played.to +
          '. ' +
          better.san +
          ' leaves your queen on ' +
          played.from +
          ' and puts a ' +
          names[better.piece] +
          ' on ' +
          played.to +
          ' instead.'
        : 'You may have to spend another turn moving the queen instead of bringing out a new piece.';
    return fact(
      'It attacks my queen on ' + played.to + '.',
      from + ' attacks your queen. ' + cost,
      9,
      played.to
    );
  }
  const rank = move.color === 'w' ? '1' : '8';
  const pawnHome = move.color === 'w' ? 'f2' : 'f7';
  if (
    !response &&
    played.from === pawnHome &&
    played.piece === 'p' &&
    !played.captured &&
    before.get(('e' + rank) as Square)?.type === 'k' &&
    after.get(pawnHome)?.type === 'p' &&
    !move.captured &&
    !after.isCheck() &&
    move.piece !== 'k' &&
    !before.get(move.color === 'w' ? 'g3' : 'g6') &&
    before.moveNumber() <= 6
  ) {
    return fact(
      'It keeps the diagonal to my king blocked.',
      'Moving the f-pawn opens the diagonal from ' +
        (move.color === 'w' ? 'h4' : 'h5') +
        ' toward your king on e' +
        rank +
        '. ' +
        move.san +
        ' keeps the pawn on ' +
        pawnHome +
        ' in front of that diagonal.',
      5
    );
  }
  if (move.captured && (response || played.to !== move.to || !played.captured)) {
    const recapture = after.moves({ verbose: true }).find((m) => m.to === move.to && m.captured);
    return fact(
      'It takes the ' +
        names[move.captured] +
        (move.isEnPassant() ? ' en passant' : ' on ' + move.to) +
        '.',
      'The ' +
        name +
        ' from ' +
        move.from +
        ' captures the ' +
        names[move.captured] +
        '. ' +
        (recapture
          ? 'A recapture is possible with ' + recapture.san + '.'
          : 'There is no immediate legal recapture on ' + move.to + '.'),
      8
    );
  }
  if (after.isCheck())
    return fact(
      'It gives check.',
      'The king on ' + king + ' is under attack. The next move must deal with the check.',
      7,
      king
    );
  if (move.promotion)
    return fact('It promotes a pawn.', 'The pawn reaches the back rank and becomes a ' + name + '.', 8);
  if (move.isKingsideCastle() || move.isQueensideCastle())
    return fact(
      'It castles the king.',
      'The king and rook move together, bringing the rook closer to the center.',
      5
    );
  if (
    !response &&
    move.captured &&
    played.captured &&
    played.to === move.to &&
    played.piece === 'q' &&
    move.piece !== 'q'
  )
    return fact(
      'It keeps the queen back on ' + played.from + '.',
      'Both moves take on ' +
        played.to +
        '. Using the ' +
        name +
        ' avoids bringing your queen out where it can be chased.',
      5
    );
  if (attacked)
    return fact(
      'The ' + name + ' attacks the ' + piece(attacked) + '.',
      from +
        ' puts pressure on the ' +
        piece(attacked) +
        '. ' +
        (after.isAttacked(attacked, after.turn())
          ? 'It has a defender. Check the possible exchanges.'
          : 'No friendly piece guards that target.'),
      newAttack ? 6 : 4,
      attacked
    );
  if (defended)
    return fact(
      'The ' + name + ' guards the ' + piece(defended) + '.',
      from + ' helps defend the ' + piece(defended) + ' against an attack.',
      5,
      defended
    );
  if (center.length)
    return fact(
      'The ' + name + ' now covers ' + center[0] + '.',
      from +
        ' controls ' +
        center.join(' and ') +
        '. This makes it harder for the other side to occupy the center.',
      3,
      center[0]
    );
  const covered = squares[0];
  if (covered)
    return fact(
      'The ' + name + ' now covers ' + covered + '.',
      from + ' covers ' + covered + (after.get(covered) ? ', guarding the ' + piece(covered) : '') + '.',
      1,
      covered
    );
  return fact(
    'The ' + name + ' moves to ' + move.to + '.',
    'The ' + name + ' goes from ' + move.from + ' to ' + move.to + '.',
    0
  );
}

export function questionFor(
  played: Move,
  feedback: Feedback,
  before: Evaluation,
  after?: Evaluation
): Question | undefined {
  if (!feedback.bad || !feedback.grade) return;
  const find = (fen: string, lan: string) =>
    new Chess(fen).moves({ verbose: true }).find((m) => m.lan === lan);
  const better = find(played.before, before.pv[0]);
  if (!better || better.lan === played.lan) return;
  const reply = after && find(played.after, after.pv[0]);
  const response = reply && effect(reply, played, better);
  const alternative = effect(better, played, better);
  const focus = reply && response && response.priority >= alternative.priority ? reply : better;
  const { correct, detail, wrong, target } = focus === reply && response ? response : alternative;
  // Vary the alternatives so a learner has to check the board even on quiet moves.
  const pool = wrong.slice(0, 8);
  const answers: string[] = [];
  while (answers.length < 2 && pool.length)
    answers.push(...pool.splice(Math.floor(Math.random() * pool.length), 1));
  answers.splice(Math.floor(Math.random() * 3), 0, correct);
  const player = focus.color === 'w' ? 'White' : 'Black';
  const prompt =
    focus === reply
      ? 'After ' + played.san + ', ' + player + ' can play ' + focus.san + '. What does that reply do?'
      : 'Compare ' +
        played.san +
        ' with ' +
        focus.san +
        ', Stockfish’s choice. What does ' +
        focus.san +
        ' do?';
  return { played, better, reply, feedback, focus, answers, correct, detail, target, prompt };
}
