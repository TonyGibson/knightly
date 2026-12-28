import type { Color } from 'chess.js';
import type { Line } from './book';
import { inFamily } from './drills.ts';

export const firstMoves = [
  ['e4', 'King’s pawn'],
  ['d4', 'Queen’s pawn'],
  ['c4', 'c-pawn'],
  ['Nf3', 'King’s knight'],
  ['other', 'Other first moves']
] as const;

export function moveGroup(l: Line) {
  return firstMoves.find(([move]) => move === l.moves[0])?.[0] ?? 'other';
}

export function matchesFilters(l: Line, side: Color | '', move: string) {
  return (!side || l.side === side) && (!move || moveGroup(l) === move);
}

const starters = ['Caro-Kann Defense', 'King’s Indian Defense', 'Italian Game'];

// Index the library once. The Accelerated Dragon also has a dedicated guided course.
export function indexFamilies(lines: Line[]) {
  const groups = new Map<string, Line[]>();
  function add(name: string, line: Line) {
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name)!.push(line);
  }
  for (const l of lines) {
    add(l.family, l);
    if (l.family !== 'Accelerated Dragon' && inFamily(l, 'Accelerated Dragon')) {
      add('Accelerated Dragon', l);
    }
  }
  return [...groups]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, lines]) => ({
      name,
      lines,
      courses: lines.filter((l) => l.notes)
    }));
}

export function catalogSections(index: ReturnType<typeof indexFamilies>, side: Color | '', move: string) {
  const entries = index.flatMap(({ name, lines, courses }) => {
    const choices = lines.filter((l) => matchesFilters(l, side, move));
    if (!choices.length) return [];
    const line =
      choices.find((l) => l.notes) ??
      choices.reduce((a, b) => (a.moves.length <= b.moves.length ? a : b));
    return [{ name, line, courses, count: lines.length }];
  });
  const recommended = starters.flatMap((name) =>
    entries.filter((e) => e.name === name && e.line.notes && !e.line.trap)
  );
  const guided = entries.filter((e) => e.line.notes && !recommended.includes(e));
  const book = entries.filter((e) => !e.line.notes);
  return [
    { title: 'Start here', entries: recommended },
    { title: recommended.length ? 'More guided openings' : 'Guided openings', entries: guided },
    ...firstMoves.map(([value, label]) => ({
      title: value === 'other' ? label : '1.' + value + ' · ' + label,
      entries: book.filter((e) => moveGroup(e.line) === value)
    }))
  ].filter((s) => s.entries.length);
}

// A comma separates a named branch from its continuations in the ECO book.
export function groupVariations(lines: Line[]) {
  const branches = new Map<string, Line[]>();
  for (const l of lines) {
    const name = l.title.split(', ')[0];
    if (!branches.has(name)) branches.set(name, []);
    branches.get(name)!.push(l);
  }
  const groups = [...branches]
    .filter(([name, items]) => items.length > 1 || name === 'Starting position')
    .sort(([a, x], [b, y]) =>
      a === 'Starting position'
        ? -1
        : b === 'Starting position'
          ? 1
          : y.length - x.length || a.localeCompare(b)
    )
    .map(([name, items]) => ({
      title: name === 'Starting position' ? 'Opening moves' : name,
      lines: items.sort((a, b) => a.moves.length - b.moves.length)
    }));
  const singles = [...branches]
    .filter(([name, items]) => name !== 'Starting position' && items.length === 1)
    .flatMap(([, items]) => items)
    .sort((a, b) => a.title.localeCompare(b.title));
  if (singles.length) groups.push({ title: 'Other variations', lines: singles });
  return groups;
}

export const simple = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’.-]/g, '')
    .trim();

export function searchLines(lines: Line[], query: string, translate?: (source: string) => string) {
  const cleaned = query
    .replace(/\b\d+\.+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
  const isMoves = /^(?:(?:[KQBNR]?[a-h]?[1-8]?x?[a-h][1-8][+#]?|O-O(?:-O)?)(?: |$))+$/i.test(cleaned);
  const words = simple(cleaned).split(/\s+/);
  const phrase = words.join('');
  const matches = lines.flatMap((l) => {
    const moves = l.moves.join(' ').toLowerCase();
    if (isMoves) {
      if (!(' ' + moves + ' ').includes(' ' + cleaned.toLowerCase() + ' ')) return [];
      return [{ l, primary: moves.startsWith(cleaned.toLowerCase()) }];
    }
    const family = simple(l.family);
    const localFamily = translate ? simple(translate(l.family)) : '';
    const localTitle = translate ? simple(translate(l.title)) : '';
    const text = [family, localFamily, simple(l.title), localTitle, l.code.toLowerCase(), moves].join(
      ' '
    );
    const primary = [family, localFamily].some((s) => s.replaceAll(' ', '').includes(phrase));
    if (!primary && !words.every((w) => text.includes(w))) return [];
    return [{ l, primary }];
  });
  // A search for Sicilian should show the defense before unrelated lines named after it.
  return matches
    .sort(
      (a, b) =>
        Number(b.primary) - Number(a.primary) ||
        Number(!!b.l.notes) - Number(!!a.l.notes) ||
        (a.l.notes ? 0 : a.l.moves.length - b.l.moves.length)
    )
    .map(({ l }) => l);
}
