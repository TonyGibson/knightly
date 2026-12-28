import { SvelteMap } from 'svelte/reactivity';
import { sameNotation, translations } from './language';

type Model = { translate(text: string): Promise<string>; destroy(): void };
type Pair = { sourceLanguage: string; targetLanguage: string };
type TranslatorAPI = {
  availability(pair: Pair): Promise<string>;
  create(pair: Pair): Promise<Model>;
};

export const locale = $state({
  code: 'en',
  status: 'idle' as 'idle' | 'loading' | 'available' | 'ready' | 'unsupported' | 'failed'
});
const cache = new SvelteMap<string, string>();
let session: Model | undefined;
let version = 0;

// Core UI translations always work offline. Only request a new browser model on a click.
export async function activate(code: string, download = false) {
  const id = ++version;
  session?.destroy();
  session = undefined;
  cache.clear();
  locale.code = code;
  locale.status = 'idle';
  if (code === 'en') return;
  const api = (window as Window & { Translator?: TranslatorAPI }).Translator;
  if (!api) {
    locale.status = 'unsupported';
    return;
  }
  const pair = { sourceLanguage: 'en', targetLanguage: code };
  try {
    if (!download) {
      const state = await api.availability(pair);
      if (id !== version) return;
      if (state !== 'available') {
        locale.status = state === 'unavailable' ? 'unsupported' : 'available';
        return;
      }
    }
    locale.status = 'loading';
    const model = await api.create(pair);
    if (id !== version) return model.destroy();
    session = model;
    locale.status = 'ready';
  } catch {
    if (id === version) locale.status = 'failed';
  }
}

async function translate(source: string, model: Model) {
  if (session !== model || cache.has(source)) return;
  cache.set(source, source);
  try {
    const result = await model.translate(source);
    if (session === model && sameNotation(source, result)) cache.set(source, result);
  } catch {
    // Keep the English original if the device cannot translate this sentence.
  }
}

export function t(source: string) {
  if (locale.code === 'en' || !source) return source;
  const pack = translations[locale.code];
  if (Object.hasOwn(pack, source)) return pack[source];
  if (locale.status === 'ready' && session) {
    const result = cache.get(source);
    if (result) return result;
    const model = session;
    queueMicrotask(() => translate(source, model));
  }
  return source;
}
