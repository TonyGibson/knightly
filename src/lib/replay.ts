import { Chess, type Move, type Square } from 'chess.js';
import { names } from './book.ts';
import { continuation, inspectSquare, targets } from './positionGuide.ts';
import type { Feedback } from './engine';

export const replyColor = '#096cb0';
const danger = '#ca3036',
  positive = '#087354';
export function buildReplay(played: Move, feedback: Feedback, lesson?: Move) {
  if (!feedback.replay || played.san !== feedback.played) return;
  const replies = continuation(new Chess(played.after), feedback.replay.line);
  const best = continuation(new Chess(played.before), [feedback.replay.best])[0];
  const book = lesson?.before === played.before && lesson.lan !== played.lan ? lesson : undefined;
  const alternative = book ?? (best?.lan !== played.lan ? best : undefined);
  if (!replies.length && !alternative) return;
  return { moves: [played, ...replies], alternative, book: !!book, change: feedback.change };
}
export type Replay = NonNullable<ReturnType<typeof buildReplay>>;

function centralTarget(move: Move) {
  return inspectSquare(new Chess(move.after), move.to).targets.find((s) =>
    ['d4', 'e4', 'd5', 'e5'].includes(s)
  );
}

// A preview owns its board. None of these moves are committed to the lesson or saved game.
export function replayFrame(replay: Replay, index: number) {
  const compare = index === -1;
  const move = compare ? replay.alternative! : replay.moves[index];
  const board = new Chess(move.before);
  board.move(move);
  const prior = new Chess(move.before);
  const color = move.color === 'w' ? 'White' : 'Black';
  const arrows = [{ from: move.from, to: move.to, color: compare ? positive : replyColor }];
  const info = inspectSquare(board, move.to);
  const piece = names[move.promotion ?? move.piece];
  const frame = (text: string, target?: Square, kind: 'risk' | 'guard' | 'idea' = 'idea') => ({
    board,
    arrows,
    text,
    target,
    kind,
    move
  });
  const threatened = targets(board, board.turn());
  if (board.isCheck()) {
    const king = threatened.find((t) => board.get(t.square)?.type === 'k')!;
    for (const from of king.attackers) arrows.push({ from, to: king.square, color: danger });
    return frame(
      board.isCheckmate()
        ? 'Checkmate. The king cannot escape, block the check or take the attacker.'
        : 'The king on ' + king.square + ' is in check and must be protected immediately.',
      king.square,
      'risk'
    );
  }
  if (board.isGameOver()) return frame('The position is a draw.');
  if (move.captured) {
    const capture = board.moves({ verbose: true }).find((m) => m.captured && m.to === move.to);
    const message = capture
      ? 'A recapture is possible with ' + capture.san + '.'
      : 'There is no immediate recapture on ' + move.to + '.';
    return frame(
      color +
        ' takes the ' +
        names[move.captured] +
        (move.isEnPassant() ? ' en passant. ' : '. ') +
        message,
      move.to,
      compare ? 'guard' : 'risk'
    );
  }

  // Include discovered attacks from a different piece, not just the one that moved.
  for (const t of threatened) {
    const from = t.attackers.find((s) => !prior.attackers(t.square, move.color).includes(s));
    if (!from) continue;
    const victim = names[board.get(t.square)!.type];
    const detail = t.defended ? 'The ' + victim + ' has a defender.' : 'No friendly piece guards it.';
    arrows.push({ from, to: t.square, color: compare ? positive : danger });
    return frame(
      'The ' +
        names[board.get(from)!.type] +
        ' on ' +
        from +
        ' attacks the ' +
        victim +
        ' on ' +
        t.square +
        '. ' +
        detail,
      t.square,
      compare ? 'guard' : 'risk'
    );
  }
  if (index === 0) {
    const exposed = targets(board, move.color).find(
      (t) =>
        !t.defended &&
        (t.square === move.to ||
          prior.isAttacked(t.square, move.color) ||
          !prior.isAttacked(t.square, board.turn()))
    );
    if (exposed) {
      const from = exposed.attackers[0];
      arrows.push({ from, to: exposed.square, color: danger });
      return frame(
        'The ' +
          names[board.get(from)!.type] +
          ' on ' +
          from +
          ' attacks the undefended ' +
          names[board.get(exposed.square)!.type] +
          ' on ' +
          exposed.square +
          '.',
        exposed.square,
        'risk'
      );
    }
  }
  const rank = move.color === 'w' ? 1 : 8;
  const f = ('f' + rank) as Square,
    g = ('g' + rank) as Square;
  if (
    (move.from === f || move.from === g) &&
    board.getCastlingRights(move.color).k &&
    !board.get(f) &&
    !board.get(g)
  ) {
    arrows.push({ from: ('e' + rank) as Square, to: g, color: positive });
    return frame(
      'Moving the ' +
        piece +
        ' clears the way for ' +
        color +
        ' to castle kingside. The green arrow shows the king’s route. This is a developing move.',
      g,
      'guard'
    );
  }
  if (move.isKingsideCastle() || move.isQueensideCastle())
    return frame(color + ' moves the king away from the center and brings the rook into play.');
  if (index === 0 && replay.alternative) {
    const center = centralTarget(replay.alternative);
    if (center && !info.targets.includes(center)) {
      return frame(
        move.san +
          ' leaves the ' +
          names[board.get(center)!.type] +
          ' on ' +
          center +
          ' unchallenged by this ' +
          piece +
          '. Compare the other move to see how to put pressure on it.',
        center
      );
    }
  }
  const square = info.empty.find((s) => ['d4', 'e4', 'd5', 'e5'].includes(s)) ?? info.protectedSquares[0];
  if (square) {
    arrows.push({ from: move.to, to: square, color: positive });
    return frame(
      'The ' +
        piece +
        ' on ' +
        move.to +
        (board.get(square)
          ? ' guards the ' + names[board.get(square)!.type] + ' on '
          : ' covers the central square ') +
        square +
        '.',
      square,
      'guard'
    );
  }
  return frame(
    'This move creates no new direct attack. Step through the line to see how the position develops.'
  );
}
