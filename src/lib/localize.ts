import { isLocale, type Locale, locales } from '../i18n';

/** The minimum an entry needs for locale selection; `id` is `<locale>/<key>`. */
export type LocalizableEntry = {
  id: string;
  data: { draft: boolean; date: Date; order?: number };
};

export type Localized<E> = { entry: E; key: string; locale: Locale; isFallback: boolean };

function splitId(id: string): { locale: Locale; key: string } | undefined {
  const slash = id.indexOf('/');
  const locale = id.slice(0, slash);
  if (slash < 1 || !isLocale(locale)) return undefined;
  return { locale, key: id.slice(slash + 1) };
}

/**
 * One entry per key: the `locale` version if it exists, otherwise another
 * locale's version flagged `isFallback`. Drafts are dropped first, so a draft
 * translation falls back to the published original.
 */
export function selectLocalized<E extends LocalizableEntry>(
  entries: readonly E[],
  locale: Locale,
  includeDrafts: boolean,
): Localized<E>[] {
  const byKey = new Map<string, Map<Locale, E>>();
  for (const entry of entries) {
    if (entry.data.draft && !includeDrafts) continue;
    const parts = splitId(entry.id);
    if (!parts) continue;
    const versions = byKey.get(parts.key) ?? new Map<Locale, E>();
    versions.set(parts.locale, entry);
    byKey.set(parts.key, versions);
  }

  const result: Localized<E>[] = [];
  for (const [key, versions] of byKey) {
    const own = versions.get(locale);
    if (own) {
      result.push({ entry: own, key, locale, isFallback: false });
      continue;
    }
    const other = locales.find((l) => versions.has(l));
    const entry = other && versions.get(other);
    if (other && entry) result.push({ entry, key, locale: other, isFallback: true });
  }

  return result.sort(
    (a, b) =>
      (a.entry.data.order ?? 99) - (b.entry.data.order ?? 99) ||
      b.entry.data.date.getTime() - a.entry.data.date.getTime(),
  );
}
