import type { Color } from 'chess.js';
import type { Line } from './book';

export type Mix = {
  family: string;
  side: Color;
  source: 'guided' | 'library';
  lines: Line[];
};
export type DrillRecord = { misses: number; priority: number; lastMissPly?: number };
export type DrillStats = Record<string, DrillRecord>;

export function inFamily(l: Line, family: string) {
  return (
    l.family === family ||
    (family === 'Accelerated Dragon' &&
      l.family === 'Sicilian Defense' &&
      l.title.startsWith('Accelerated Dragon'))
  );
}

// Match library and lesson copies of the same move sequence. Their titles can differ.
export function drillId(l: Line, side: Color) {
  return [side, l.family, ...l.moves].join('|');
}

// Use only moves visible on the board. The same position can be on the
// way to several different lines, including the Exchange and Panov.
export function recognizeVariation(mix: Mix, lines: Line[], played: string[]) {
  let best: { title: string; code: string; at: number } | undefined;
  for (const l of lines) {
    if (!inFamily(l, mix.family) || l.title === 'Starting position') continue;
    if (mix.source === 'guided' && !l.namedAt) continue;
    const at = l.namedAt ?? l.moves.length;
    if (at > played.length || (best && best.at >= at)) continue;
    if (!l.moves.slice(0, at).every((m, i) => played[i] === m)) continue;
    best = { title: l.title, code: l.code, at };
  }
  return best;
}

export function buildMix(lines: Line[], family: string, side: Color, source: Mix['source']): Mix {
  const distinct = new Map<string, Line>();
  for (const l of lines) {
    if (!inFamily(l, family) || (source === 'guided' && !l.notes)) continue;
    // Don't ask the learner to walk into a scripted trap.
    if (l.trap && l.side !== side) continue;
    // Black must have at least one decision. Keep shorter named endpoints
    // available for focused practice, even if a longer line extends them.
    if (l.moves.length < (side === 'w' ? 1 : 2)) continue;
    const id = l.moves.join(' ');
    if (!distinct.has(id) || l.notes) distinct.set(id, l);
  }
  return { family, side, source, lines: [...distinct.values()] };
}

export function preferredMix(lines: Line[], l: Line, side: Color) {
  if (l.notes) {
    const guided = buildMix(lines, l.family, side, 'guided');
    if (guided.lines.length > 1) return guided;
  }
  return buildMix(lines, l.family, side, 'library');
}

// A round includes retries at the same board position. A correction after a
// mistake or a hint is useful practice but is not fresh, unaided recall.
export class DrillRound {
  private missed = new Set<number>();
  assisted = false;
  miss(stats: DrillStats, l: Line, side: Color, ply: number) {
    if (this.missed.has(ply)) return;
    this.missed.add(ply);
    const id = drillId(l, side);
    const item = stats[id] ?? { misses: 0, priority: 0 };
    stats[id] = { misses: item.misses + 1, priority: Math.min(6, item.priority + 1), lastMissPly: ply };
  }
  finish(stats: DrillStats, l: Line, side: Color) {
    if (this.assisted || this.missed.size) return;
    const id = drillId(l, side);
    const record = stats[id];
    if (record?.priority) stats[id] = { ...record, priority: record.priority - 1 };
  }
}

type Cycle = {
  seen: Set<string>;
  previous?: string;
  sinceReview: number;
  extra: boolean;
};

export class DrillPicker {
  private cycles = new Map<string, Cycle>();
  private random: () => number;
  constructor(random = Math.random) {
    this.random = random;
  }

  private cycle(mix: Mix) {
    const id = [mix.family, mix.side, mix.source].join('|');
    let cycle = this.cycles.get(id);
    if (!cycle) {
      cycle = { seen: new Set(), sinceReview: 0, extra: false };
      this.cycles.set(id, cycle);
    }
    return cycle;
  }

  private choose(options: Line[], side: Color, stats: DrillStats) {
    const priority = (l: Line) => stats[drillId(l, side)]?.priority ?? 0;
    const max = Math.max(...options.map(priority));
    const candidates = options.filter((l) => priority(l) === max);
    return candidates[Math.floor(this.random() * candidates.length)];
  }

  draw(mix: Mix, stats: DrillStats) {
    const { side, lines } = mix;
    if (!lines.length) throw Error('No playable lines');
    const cycle = this.cycle(mix);
    const id = (l: Line) => drillId(l, side);
    const fresh = lines.filter((l) => !cycle.seen.has(id(l)));
    // Leave room for two regular draws between extra reviews. With only
    // two lines, a review may repeat the last draw to break a strict 50/50 split.
    const due =
      cycle.sinceReview >= 2
        ? lines.filter(
            (l) =>
              (lines.length === 2 || id(l) !== cycle.previous) &&
              cycle.seen.has(id(l)) &&
              (stats[id(l)]?.priority ?? 0) >= (lines.length > 12 ? 1 : 2)
          )
        : [];
    if (!fresh.length && !due.length) {
      cycle.seen.clear();
      cycle.sinceReview = 0;
      fresh.push(...lines);
    }
    cycle.extra = due.length > 0;
    let candidates = cycle.extra ? due : fresh.filter((l) => id(l) !== cycle.previous);
    if (!candidates.length) candidates = fresh;
    const next = this.choose(candidates, side, stats);
    cycle.sinceReview = cycle.extra ? 0 : cycle.sinceReview + 1;
    cycle.seen.add(id(next));
    cycle.previous = id(next);
    return next;
  }

  // A player cannot know which of several legal repertoire moves was
  // secretly drawn. Follow their choice, keeping the unseen line for later.
  continueWith(mix: Mix, selected: Line, prefix: string[], san: string, stats: DrillStats) {
    if (selected.moves[prefix.length] === san) return selected;
    const options = mix.lines.filter(
      (l) => l.moves[prefix.length] === san && prefix.every((m, i) => l.moves[i] === m)
    );
    if (!options.length) return;
    const cycle = this.cycle(mix);
    const fresh = options.filter((l) => !cycle.seen.has(drillId(l, mix.side)));
    const next = this.choose(fresh.length ? fresh : options, mix.side, stats);
    if (!cycle.extra && fresh.length) cycle.seen.delete(drillId(selected, mix.side));
    cycle.previous = drillId(next, mix.side);
    cycle.seen.add(cycle.previous);
    return next;
  }
}
