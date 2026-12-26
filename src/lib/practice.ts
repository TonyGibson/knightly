import { Chess } from 'chess.js';
import type { Color, Move } from 'chess.js';
import type { Lesson } from './endgames';
import type { Feedback } from './engine';

export type Puzzle = {
  id: string;
  fen: string;
  moves: string[];
  themes: string[];
  rating: number;
  mistake?: string;
  lesson?: Lesson;
};
export type RecordEntry = { streak: number; due: number; misses: number };
export type PracticeStats = {
  log: Record<string, RecordEntry>;
  target: number;
  attempts: number;
  clean: number;
  day: string;
  today: string[];
};
export function newPractice(): PracticeStats {
  return { log: {}, target: 750, attempts: 0, clean: 0, day: '', today: [] };
}
export const groups = [
  {
    name: 'Loose pieces',
    tags: ['hangingPiece', 'trappedPiece', 'capturingDefender'],
    hint: 'Look for a piece with too few defenders or no safe escape.'
  },
  {
    name: 'Checkmates',
    tags: ['mate'],
    hint: 'List every check and look for squares the king can escape to.'
  },
  {
    name: 'Forks & pins',
    tags: ['fork', 'pin', 'skewer', 'discoveredAttack'],
    hint: 'Look for two targets or a valuable piece behind another piece.'
  },
  {
    name: 'Defense',
    tags: ['defensiveMove'],
    hint: 'What would your opponent play if they had another turn?'
  },
  {
    name: 'Endgames',
    guided: true,
    tags: [
      'pawnEndgame',
      'rookEndgame',
      'bishopEndgame',
      'knightEndgame',
      'queenEndgame',
      'queenRookEndgame'
    ],
    hint: 'Count moves to promotion and check whether your king can help.'
  },
  {
    name: 'Calculation',
    tags: ['long', 'veryLong'],
    hint: 'Calculate your opponent’s best response before you commit.'
  }
];
export const endgameIndex = groups.findIndex((g) => g.guided);
export const motifs: Record<string, string> = {
  backRankMate: 'A trapped king can be mated on its home rank. Check its escape squares first.',
  smotheredMate: 'The king’s own pieces block its exits. A knight can jump over them.',
  fork: 'A fork attacks two targets at once. A check often forces the king to move first.',
  pin: 'A pinned piece exposes something more valuable if it moves. Look behind it.',
  skewer: 'An attack forces the front piece to move, exposing the piece behind it.',
  hangingPiece: 'Count attackers and defenders. Look for a piece that cannot be safely recaptured.',
  discoveredAttack: 'Moving one piece uncovers an attack from a piece behind it.',
  defensiveMove: 'Find the threat first. Look for a move that stops it or forces a stronger reply.',
  promotion: 'Count the steps to promotion and look for a way to gain a tempo with check.',
  advancedPawn: 'A pawn close to promotion can force a piece to abandon another job.',
  deflection: 'Draw a defender away from the square or piece it needs to protect.',
  trappedPiece: 'Check each escape square before attacking the trapped piece.',
  sacrifice: 'Consider giving up material for a forced continuation. Calculate the reply first.',
  mate: 'Check every escape, capture and block before you decide it’s mate.'
};
export function themeFor(p: Puzzle) {
  return (
    Object.keys(motifs).find((key) => p.themes.includes(key)) ??
    p.themes.find((t) => !/^(short|oneMove|long|veryLong|master|crushing|advantage)$/.test(t)) ??
    'calculation'
  );
}
export function label(theme: string) {
  const words = theme.replace(/([A-Z0-9])/g, ' $1').toLowerCase();
  return words[0].toUpperCase() + words.slice(1);
}
type Game = { moves: string[]; feedback: Record<number, Feedback>; side: Color };
export function gamePuzzle(m: Move): Puzzle {
  return {
    id: 'game-' + m.before.split(' ').slice(0, 4).join(' '),
    fen: m.before,
    moves: [],
    themes: ['gameReview'],
    rating: 0,
    mistake: m.san
  };
}
export function gamePositions(games: Game[]) {
  const results = new Map<string, Puzzle>();
  for (const g of games) {
    const chess = new Chess();
    for (const [i, san] of g.moves.entries()) {
      const m = chess.move(san);
      const f = g.feedback[i + 1];
      if (!f?.bad || m.color !== g.side || f.played !== san) continue;
      const puzzle = gamePuzzle(m);
      if (!results.has(puzzle.id)) results.set(puzzle.id, puzzle);
    }
  }
  return [...results.values()];
}
export function matchingGroup(p: Puzzle, group: number) {
  if (group === 0 && p.themes.includes('mate')) return false;
  return groups[group].tags.some((t) => p.themes.includes(t));
}
export function session(
  puzzles: Puzzle[],
  games: Puzzle[],
  stats: PracticeStats,
  group: number | 'mix' | 'games' | 'review',
  now = Date.now()
) {
  const pool =
    group === 'games'
      ? games
      : typeof group === 'number'
        ? puzzles.filter((p) => matchingGroup(p, group))
        : [...games, ...puzzles];
  const rank = pool
    .map((p) => {
      const log = stats.log[p.id];
      const priority = log ? (log.due <= now ? (log.streak === 0 ? 0 : 1) : 4) : p.mistake ? 2 : 3;
      const distance = p.mistake ? 0 : Math.abs(p.rating - stats.target);
      return { p, priority, score: distance + Math.random() * 400 };
    })
    .filter((x) => group !== 'review' || x.priority <= 1)
    .sort((a, b) => a.priority - b.priority || a.score - b.score);
  const selected: Puzzle[] = [];
  // Keep a mix of motifs in a short session, with room for new problems.
  if (group === 'mix') {
    for (const { p, priority } of rank) {
      if (priority >= 3 || selected.length >= 2) break;
      selected.push(p);
    }
    const order = groups
      .map((_, index) => ({ index, weight: Math.random() }))
      .sort((a, b) => a.weight - b.weight);
    for (const { index: n } of order) {
      if (selected.length === 5) break;
      const row = rank.find(
        (r) =>
          r.priority === 3 &&
          matchingGroup(r.p, n) &&
          Math.abs(r.p.rating - stats.target) <= 300 &&
          !selected.includes(r.p)
      );
      if (row) selected.push(row.p);
    }
  }
  for (const { p } of rank) {
    if (selected.length >= 5) break;
    if (!selected.includes(p)) selected.push(p);
  }
  return selected;
}
export function record(stats: PracticeStats, p: Puzzle, clean: boolean, now = Date.now()) {
  const old = stats.log[p.id];
  const streak = clean ? Math.min(5, (old?.streak ?? 0) + 1) : 0;
  stats.log[p.id] = {
    streak,
    misses: (old?.misses ?? 0) + (clean ? 0 : 1),
    due: now + [0, 1, 3, 7, 14, 30][streak] * 86400000
  };
  stats.attempts++;
  if (clean) stats.clean++;
  if (!p.mistake && !p.lesson && (!old || old.due <= now)) {
    stats.target = Math.max(450, Math.min(2050, stats.target + (clean ? 16 : -32)));
  }
}
export function boardAt(p: Puzzle, ply: number) {
  const chess = new Chess(p.fen);
  for (const uci of p.moves.slice(0, ply)) chess.move(uci);
  return chess;
}
