import { HE } from './he';

export type Lang = 'en' | 'he';
export const LANGS: { id: Lang; label: string }[] = [{ id: 'en', label: 'English' }, { id: 'he', label: 'עִבְרִית' }];

let current: Lang = 'en';
export const getLang = () => current;
export const isRtl = () => current === 'he';

/** Switches the whole page: language and reading direction (Hebrew reads right to left). */
export function setLang(l: Lang) {
  current = l;
  if (typeof document !== 'undefined') { const e = document.documentElement; e.lang = l; e.dir = l === 'he' ? 'rtl' : 'ltr'; }
}
/** First visit: follow the browser's language. */
export function detectLang(): Lang {
  try { const n = (navigator.languages?.[0] ?? navigator.language ?? 'en').toLowerCase(); return n.startsWith('he') || n.startsWith('iw') ? 'he' : 'en'; } catch { return 'en'; }
}

/**
 * Translate a piece of text. The English text is the key, so the code reads naturally and English never needs a dictionary.
 * `{name}` placeholders are filled after translating, so Hebrew can put them wherever its grammar needs them.
 * Text with no Hebrew entry falls back to English (a test fails if one is forgotten).
 */
export function t(en: string, params?: Record<string, string | number>): string {
  const s = current === 'he' ? (HE[en] ?? en) : en;
  return params ? s.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? '')) : s;
}
