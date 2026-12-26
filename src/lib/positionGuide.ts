import { Chess, SQUARES, type Color, type Square, type Move } from 'chess.js';
const points = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export const otherColor = (color: Color) => (color === 'w' ? 'b' : 'w');

export function material(game: Chess) {
  let total = 0;
  for (const square of SQUARES) {
    const p = game.get(square);
    if (p) total += points[p.type] * (p.color === 'w' ? 1 : -1);
  }
  return total;
}

// These are geometric relationships. Pinned pieces still control squares.
export function inspectSquare(game: Chess, square: Square) {
  const piece = game.get(square);
  const color = piece?.color ?? game.turn();
  const control = SQUARES.filter((s) => piece && game.attackers(s, color).includes(square));
  return {
    piece,
    color,
    opponents: game.attackers(square, otherColor(color)),
    defenders: game.attackers(square, color),
    targets: control.filter((s) => game.get(s)?.color === otherColor(color)),
    protectedSquares: control.filter((s) => game.get(s)?.color === color),
    empty: control.filter((s) => !game.get(s)),
    legal: piece?.color === game.turn() ? game.moves({ square, verbose: true }) : []
  };
}
export function targets(game: Chess, color: Color) {
  return SQUARES.flatMap((square) => {
    const p = game.get(square);
    if (!p || p.color !== color) return [];
    const attackers = game.attackers(square, otherColor(color));
    if (!attackers.length) return [];
    const defended = !!game.attackers(square, color).length;
    const priority = p.type === 'k' ? 100 : points[p.type] + (defended ? 0 : 10);
    return [{ square, attackers, defended, priority }];
  }).sort((a, b) => b.priority - a.priority);
}
export function continuation(game: Chess, notation: string[]) {
  const board = new Chess(game.fen());
  const steps: Move[] = [];
  for (const san of notation.slice(0, 4)) {
    const next = board.moves({ verbose: true }).find((m) => m.san === san || m.lan === san);
    if (!next || board.isGameOver()) break;
    steps.push(next);
    board.move(next);
  }
  return steps;
}
