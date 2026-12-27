import { Chess, type Move } from 'chess.js';
import { names, type Line } from './book.ts';
import { inspectSquare } from './positionGuide.ts';

// A name belongs to a specific move order. A longer line sharing the same
// prefix is only a possibility until its defining move has been played.
const ideas: Record<string, string> = {
  'e4 d5': 'Black challenges e4 immediately.',
  'e4 c6': 'Black prepares …d5 so the c-pawn can take back if White captures.',
  'e4 e6': 'Black prepares …d5 with the e-pawn. The bishop on c8 will need a way out.',
  'e4 c5': 'Black controls d4 from the side and can trade a wing pawn for a central pawn.',
  'e4 e5': 'Both sides claim the center. White can develop a knight with Nf3 and attack e5.',
  'e4 Nf6': 'Black attacks e4, inviting White to push pawns that Black can challenge later.',
  'e4 d6': 'Black prepares …Nf6 and leaves the c-pawn and e-pawn free to challenge the center.',
  'e4 c6 d4 d5 e5':
    'White gains space and takes f6 away from Black’s knight. Black can develop the c8 bishop before playing …e6.',
  'e4 c6 d4 d5 exd5':
    'White trades the e-pawn for Black’s d-pawn. Black can take back with the c-pawn and keep the queen safe.',
  'e4 c6 d4 d5 exd5 cxd5 c4': 'White attacks d5 with a second pawn and opens lines for the pieces.',
  'e4 e6 d4 d5 e5': 'White closes the center. Black can attack d4, the pawn supporting e5.',
  'e4 e6 d4 d5 exd5': 'White opens the center. Taking back with the e-pawn frees Black’s bishop on c8.',
  'd4 d5 c4': 'White offers a wing pawn to draw Black’s d-pawn away from the center.',
  'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f4':
    'White builds a broad pawn center. Black needs to challenge it before White finishes developing.',
  'e4 e5 Nf3 Nc6 Bc4': 'The bishop aims at f7, a pawn defended only by the king.',
  'e4 e5 Nf3 Nc6 Nc3': 'Your knight protects the e4 pawn and controls d5.',
  'e4 e5 Nf3 Nc6 Bb5': 'White puts pressure on the knight that defends e5.',
  c4: 'White controls d5 from the side and can choose how to place the central pawns later.'
};

export function purpose(move: Move) {
  const side = move.color === 'w' ? 'White' : 'Black';
  if (move.san.endsWith('#')) return side + ' delivers checkmate.';
  if (move.san.endsWith('+')) return 'The check forces an immediate reply.';
  if (move.isKingsideCastle() || move.isQueensideCastle())
    return side + ' brings the king to the side and the rook toward the center.';
  if (move.captured)
    return (
      side +
      ' takes the ' +
      names[move.captured] +
      ' with the ' +
      names[move.piece] +
      (move.isEnPassant() ? ' en passant.' : ' on ' + move.to + '.')
    );
  const board = new Chess(move.after);
  const info = inspectSquare(board, move.to);
  const target = info.targets[0];
  if (target)
    return (
      'The ' +
      names[move.piece] +
      ' attacks the ' +
      names[board.get(target)!.type] +
      ' on ' +
      target +
      '.'
    );
  const center = info.empty.filter((s) => ['d4', 'd5', 'e4', 'e5'].includes(s));
  if (center.length)
    return 'The ' + names[move.piece] + ' controls ' + center.join(' and ') + ' in the center.';
  const defender = info.protectedSquares.find((s) => board.isAttacked(s, board.turn()));
  if (defender)
    return (
      'The ' +
      names[move.piece] +
      ' helps guard the ' +
      names[board.get(defender)!.type] +
      ' on ' +
      defender +
      '.'
    );
  return side + ' moves the ' + names[move.piece] + ' from ' + move.from + ' to ' + move.to + '.';
}

export function identifyLine(all: Line[], prefix: string[], move: Move) {
  const played = [...prefix, move.san];
  const match = all.find(
    (l) => (l.namedAt ?? l.moves.length) === played.length && played.every((m, i) => l.moves[i] === m)
  );
  if (!match) return;
  const title = match.title === 'Starting position' ? match.family : match.family + ' · ' + match.title;
  const idea = ideas[played.join(' ')] ?? purpose(move);
  const order = played.map((m, i) => (i % 2 ? m : i / 2 + 1 + '. ' + m)).join(' ');
  return { family: match.family, title, code: match.code, idea, order };
}
