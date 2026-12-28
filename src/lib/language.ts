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
export function sameNotation(original: string, result: string) {
  const tokens = /\b(?:[KQRBN]?[a-h1-8]?x?[a-h][1-8](?:=[QRBN])?|O-O(?:-O)?)\b[+#]?|\d+(?:\.\d+)?/g;
  return (
    !!result.trim() && (original.match(tokens) || []).join(' ') === (result.match(tokens) || []).join(' ')
  );
}
