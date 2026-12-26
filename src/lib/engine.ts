import { Chess, type Move } from 'chess.js';
import { names } from './book';
import { reportFailure } from './diagnostics';
export type Evaluation = { score: number; pv: string[]; mate?: number };
export type Feedback = {
  title: string;
  text: string;
  bad?: boolean;
  grade?: string;
  change?: string;
  book?: boolean;
  retry?: boolean;
  played?: string;
  consequence?: string;
  swing?: string;
  replay?: { best: string; line: string[] };
};

export class Engine {
  private worker?: Worker;
  private cancel?: () => void;
  private cache = new Map<string, Evaluation[]>();
  private pending?: { id: string; search: Promise<Evaluation[]> };
  close() {
    this.cancel?.();
    this.worker?.terminate();
    this.worker = undefined;
  }
  search(fen: string, depth = 11, count = 1): Promise<Evaluation[]> {
    const id = [fen, depth, count].join('/');
    const cached = this.cache.get(id);
    if (cached) return Promise.resolve(cached);
    if (this.pending?.id === id) return this.pending.search;
    if (this.cancel) this.close();
    const worker = (this.worker ??= new Worker('/engine/stockfish-19-lite-single.js'));
    const search = new Promise<Evaluation[]>((resolve, reject) => {
      let lines: Evaluation[] = [];
      const timer = setTimeout(() => {
        reportFailure('engine-timeout');
        this.close();
      }, 15000);
      this.cancel = () => {
        this.pending = undefined;
        this.cancel = undefined;
        clearTimeout(timer);
        reject(new Error('Search interrupted'));
      };
      worker.onerror = () => {
        reportFailure('engine-error');
        this.close();
      };
      worker.onmessage = ({ data }: MessageEvent<string>) => {
        if (data === 'uciok') {
          worker.postMessage('setoption name MultiPV value ' + count);
          worker.postMessage('position fen ' + fen);
          worker.postMessage('go depth ' + depth);
        }
        const match = data.match(/multipv (\d+) score (cp|mate) (-?\d+).* pv (.+)/);
        if (match) {
          const n = Number(match[3]),
            mate = match[2] === 'mate' ? n : undefined;
          lines[+match[1] - 1] = {
            score: mate ? Math.sign(mate) * (10000 - Math.abs(mate)) : n,
            mate,
            pv: match[4].trim().split(' ')
          };
        }
        if (data.startsWith('bestmove')) {
          this.pending = undefined;
          clearTimeout(timer);
          this.cancel = undefined;
          if (!lines[0]) return reject(new Error('No principal variation'));
          lines = lines.filter(Boolean);
          if (this.cache.size > 500) this.cache.clear();
          this.cache.set(id, lines);
          resolve(lines);
        }
      };
      worker.postMessage('uci');
    });
    this.pending = { id, search };
    return search;
  }
}
export function asMove(game: Chess, uci: string) {
  return game.moves({ verbose: true }).find((m) => m.lan === uci);
}
export function whiteScore(e: Evaluation, game: Chess) {
  return game.turn() === 'w' ? e.score : -e.score;
}
export function formatEval(e: Evaluation, game: Chess) {
  const sign = game.turn() === 'w' ? 1 : -1;
  if (e.mate) return 'Mate in ' + Math.abs(e.mate) + ' for ' + (e.mate * sign > 0 ? 'White' : 'Black');
  const val = whiteScore(e, game) / 100;
  return (val > 0 ? '+' : '') + val.toFixed(2);
}
export function review(m: Move, before: Evaluation, after?: Evaluation): Feedback {
  const prior = new Chess(m.before),
    next = new Chess(m.after);
  const best = asMove(prior, before.pv[0])!;
  const loss = best.lan === m.lan ? 0 : Math.max(0, before.score + (after?.score ?? 0));
  const title =
    best.lan === m.lan
      ? 'Best move'
      : loss <= 35
        ? 'Good move'
        : loss <= 90
          ? 'Inaccuracy'
          : loss <= 200
            ? 'Mistake'
            : 'Blunder';
  const answer = after && asMove(next, after.pv[0]);
  const mover = m.color === 'w' ? 'White' : 'Black';
  const opponent = m.color === 'w' ? 'Black' : 'White';
  let text =
    best.lan === m.lan
      ? m.san + ' was Stockfish’s first choice for ' + mover + '.'
      : 'Stockfish ' + (loss <= 35 ? 'slightly ' : '') + 'preferred ' + best.san + ' for ' + mover + '.';
  let consequence = '';
  if (answer) {
    const action =
      answer.isKingsideCastle() || answer.isQueensideCastle()
        ? 'castle'
        : answer.captured
          ? 'take your ' +
            names[answer.captured] +
            ' with the ' +
            names[answer.piece] +
            ' from ' +
            answer.from
          : 'move the ' + names[answer.piece] + ' to ' + answer.to;
    const notation = answer.to === answer.san ? '' : ' (' + answer.san + ')';
    const check = answer.san.endsWith('#')
      ? ' for checkmate'
      : answer.san.endsWith('+')
        ? ' with check'
        : '';
    consequence = 'After ' + m.san + ', ' + opponent + ' could ' + action + notation + check + '.';
    if (after?.mate && after.mate > 1)
      consequence += ' ' + opponent + ' has a forced mate in ' + after.mate + '.';
    text += ' ' + consequence;
  }
  let swing = '';
  if (after && !before.mate && !after.mate) {
    const delta = whiteScore(after, next) - whiteScore(before, prior);
    swing =
      delta === 0
        ? 'The estimated advantage stayed the same.'
        : 'The evaluation shifted by ' +
          (Math.abs(delta) / 100).toFixed(2) +
          ' ' +
          (Math.abs(delta) === 100 ? 'pawn' : 'pawns') +
          ' in ' +
          (delta > 0 ? 'White' : 'Black') +
          '’s favor.';
  }
  const change =
    formatEval(before, prior) +
    ' → ' +
    (after ? formatEval(after, next) : next.isCheckmate() ? 'Checkmate' : 'Draw');
  return {
    title,
    text,
    consequence,
    swing,
    bad: loss > 35,
    grade: title,
    change,
    played: m.san,
    replay: { best: best.lan, line: after?.pv.slice(0, 3) ?? [] }
  };
}
export function botChoice(game: Chess, lines: Evaluation[], level: number) {
  const options = game.moves({ verbose: true });
  if (level === 0 && Math.random() < 0.3 && !game.isCheck())
    return options[Math.floor(Math.random() * options.length)];
  const choice = lines[Math.floor(Math.random() ** (level === 0 ? 1.25 : 2.6) * lines.length)];
  return asMove(game, choice.pv[0]) ?? options[0];
}
