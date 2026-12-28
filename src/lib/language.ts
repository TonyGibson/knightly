import messages from './messages.json' with { type: 'json' };

export const languages = ['en', ...Object.keys(messages)];
export const translations: Record<string, Record<string, string>> = messages;
export function preference(value: unknown) {
  return typeof value === 'string' && languages.includes(value) ? value : 'auto';
}

export function detectLanguage(tags: readonly string[]) {
  for (const tag of tags) {
    try {
      const locale = new Intl.Locale(tag);
      const code = locale.language;
      if (code === 'zh') return locale.maximize().script === 'Hant' ? 'zh-Hant' : 'zh';
      if (code === 'nb' || code === 'nn') return 'no';
      if (languages.includes(code)) return code;
    } catch {
      // An invalid browser preference shouldn't prevent trying the next one.
    }
  }
  return 'en';
}

export function languageName(code: string, inLanguage = code) {
  const tag = code === 'zh' ? 'zh-Hans' : code;
  return new Intl.DisplayNames([inLanguage, 'en'], { type: 'language' }).of(tag) || code;
}

export function searchKey(text: string) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim();
}

// Never show a machine translation that changes a square, piece move or number.
export function sameNotation(original: string, result: string, allowReordering = false) {
  const tokens = /\b(?:[KQRBN]?[a-h1-8]?x?[a-h][1-8](?:=[QRBN])?|O-O(?:-O)?)\b[+#]?|\d+(?:\.\d+)?/g;
  function references(text: string) {
    const found = text.match(tokens) ?? [];
    return (allowReordering ? found.sort() : found).join(' ');
  }
  return !!result.trim() && references(original) === references(result);
}

export type Messages = Record<string, string>;

// Game records retain English and SAN. Match whole messages first, then
// compose recorded commentary from its known clauses and literal move data.
export function makeTranslator(messages: Messages) {
  const clauses = new Map<string, string[]>();
  const token = /[\p{L}’'-]+/u;
  for (const key of Object.keys(messages)) {
    if (key.includes('{')) continue;
    const first = key.match(token);
    if (!first || first.index !== 0) continue;
    const start = first[0];
    if (!clauses.has(start)) clauses.set(start, []);
    clauses.get(start)!.push(key);
  }
  for (const entries of clauses.values()) entries.sort((a, b) => b.length - a.length);

  // Piece descriptions also appear inside longer puzzle prompts and saved
  // reviews. A diagram-style phrase avoids imposing English possessives.
  const move =
    /^(White|Black)’s (pawn|knight|bishop|rook|queen|king) on ([a-h][1-8]) (?:moves to ([a-h][1-8])|takes the (\w+) (?:on ([a-h][1-8])|(en passant)))(?: and promotes to a (\w+))?\./;
  const hint = /^Look at (?:your|the) (pawn|knight|bishop|rook|queen|king) on ([a-h][1-8])\./;
  const instruction =
    /^Move the (pawn|knight|bishop|rook|queen|king) from ([a-h][1-8]) to ([a-h][1-8])\./;
  return function translate(source: string): string {
    if (Object.hasOwn(messages, source)) return messages[source];
    // Keep saved prompts readable after a language switch. A whole sentence
    // lets each language place the piece and the squares in its own order.
    const prompt = source.match(instruction) ?? source.match(hint);
    if (prompt) {
      const [sentence, piece, from, to] = prompt;
      const template =
        messages[to ? 'Move the {piece} from {from} to {to}.' : 'Look at your {piece} on {from}.'];
      if (template) {
        const text = template
          .replace('{piece}', messages[piece])
          .replace('{from}', from)
          .replace('{to}', to);
        const rest = source.slice(sentence.length).trimStart();
        return rest ? text + ' ' + translate(rest) : text;
      }
    }
    const described = source.match(move);
    if (described) {
      const [sentence, side, piece, from, to, victim, target, special, promotion] = described;
      const destination = to ? '→ ' + to : '× ' + messages[victim] + ' ' + (target || special);
      const promoted = promotion ? ' = ' + messages[promotion] : '';
      return (
        `${messages[side]} · ${messages[piece]} ${from} ${destination}${promoted}.` +
        translate(source.slice(sentence.length))
      );
    }
    const words = /[\p{L}’'-]+/gu;
    let result = '';
    let offset = 0;
    for (let match = words.exec(source); match; match = words.exec(source)) {
      const pos = match.index;
      // Never substitute inside a square, algebraic move or ECO code.
      if (/\d/.test(source[words.lastIndex] || '')) continue;
      const key = clauses
        .get(match[0])
        ?.find(
          (key) => source.startsWith(key, pos) && !/[\p{L}\d]/u.test(source[pos + key.length] || '')
        );
      if (!key) continue;
      result += source.slice(offset, pos) + messages[key];
      words.lastIndex = offset = pos + key.length;
    }
    return result + source.slice(offset);
  };
}
