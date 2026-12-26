import type { Move } from 'chess.js';
import { names } from './book';

export function moveLabel(m: Move, index: number) {
  return Math.ceil(index / 2) + (m.color === 'w' ? '. ' : '… ') + m.san;
}
export function describeMove(m: Move) {
  const player = m.color === 'w' ? 'White' : 'Black';
  const ending = m.san.endsWith('#') ? ' Checkmate.' : m.san.endsWith('+') ? ' Check.' : '';
  if (m.isKingsideCastle() || m.isQueensideCastle()) {
    return player + ' castles ' + (m.isKingsideCastle() ? 'kingside' : 'queenside') + '.' + ending;
  }
  const action = m.captured
    ? 'takes the ' + names[m.captured] + (m.isEnPassant() ? ' en passant' : ' on ' + m.to)
    : 'moves to ' + m.to;
  const promotion = m.promotion ? ' and promotes to a ' + names[m.promotion] : '';
  return player + '’s ' + names[m.piece] + ' on ' + m.from + ' ' + action + promotion + '.' + ending;
}
