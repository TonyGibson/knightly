import { translations, makeTranslator, type Messages } from './language';

const packs = import.meta.glob<Messages>('./locales/*.json', { import: 'default' });
export const locale = $state({
  code: 'en',
  status: 'idle' as 'idle' | 'loading' | 'ready' | 'failed'
});

let translate = $state.raw((source: string) => source);
let version = 0;

// Load only the selected language. A slow response must never undo a later choice.
export async function activate(code: string) {
  const id = ++version;
  locale.code = code;
  const core = translations[code];
  translate = (source) => core?.[source] ?? source;
  if (code === 'en') {
    locale.status = 'idle';
    return;
  }
  locale.status = 'loading';
  try {
    const pack = await packs[`./locales/${code}.json`]();
    if (id !== version) return;
    translate = makeTranslator({ ...pack, ...core });
    locale.status = 'ready';
  } catch {
    if (id === version) locale.status = 'failed';
  }
}

export function t(source: string | undefined) {
  return source ? translate(source) : '';
}
