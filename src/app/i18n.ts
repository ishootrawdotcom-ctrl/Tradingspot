const LANG_KEY = 'tradingspot:lang';

export type AppLang = 'en' | 'es';

export function getLang(): AppLang {
  try {
    return localStorage.getItem(LANG_KEY) === 'es' ? 'es' : 'en';
  } catch {
    return 'en';
  }
}

export function setLang(next: AppLang): void {
  try {
    localStorage.setItem(LANG_KEY, next);
  } catch {
    // ignore storage errors
  }
  window.location.reload();
}

export function toggleLang(): void {
  setLang(getLang() === 'es' ? 'en' : 'es');
}

export function t(en: string, es: string): string {
  return getLang() === 'es' ? es : en;
}

export const tr = t;
