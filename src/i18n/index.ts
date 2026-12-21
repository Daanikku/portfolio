import { ui } from './ui';

export type Locale = 'en' | 'es';
export type UIKey = keyof typeof ui.en;

export const locales: readonly Locale[] = ['en', 'es'];
export const defaultLocale: Locale = 'en';

export function isLocale(x: string): x is Locale {
  return (locales as readonly string[]).includes(x);
}

export function t(locale: Locale, key: UIKey): string {
  const dict: Partial<Record<UIKey, string>> = ui[locale];
  return dict[key] ?? ui.en[key];
}

/** The keys that count something: each has a `.one` and an `.other` text, with `{n}` in it. */
export type CountKey = UIKey extends infer K ? (K extends `${infer B}.one` ? B : never) : never;

/** `t` for a number of things: `tn('en', 'head.projects', 5)` → `5 projects`. */
export function tn(locale: Locale, key: CountKey, n: number): string {
  return t(locale, `${key}.${n === 1 ? 'one' : 'other'}`).replace('{n}', String(n));
}

function segments(path: string): string[] {
  return path.split('/').filter(Boolean);
}

function join(parts: string[]): string {
  return parts.length ? `/${parts.join('/')}/` : '/';
}

/** Prefixes `path` (which has no locale) with `locale`, ending in a slash. */
export function localizePath(path: string, locale: Locale): string {
  return join([locale, ...segments(path)]);
}

/** Returns the same page under `target`, replacing any leading locale. */
export function switchLocalePath(pathname: string, target: Locale): string {
  const parts = segments(pathname);
  const rest = parts[0] && isLocale(parts[0]) ? parts.slice(1) : parts;
  return join([target, ...rest]);
}
