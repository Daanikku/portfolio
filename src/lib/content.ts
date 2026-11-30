import { type CollectionEntry, type CollectionKey, getCollection } from 'astro:content';
import type { Locale } from '../i18n';
import { type Localized, selectLocalized } from './localize';

export { selectLocalized } from './localize';
export { projectSchema, writingSchema } from './schemas';

export type LocalizedEntry<C extends CollectionKey> = Localized<CollectionEntry<C>>;

type Options = { includeDrafts?: boolean };

function draftsVisible(opts?: Options): boolean {
  return (
    opts?.includeDrafts ?? (import.meta.env.DEV || import.meta.env.PUBLIC_INCLUDE_DRAFTS === 'true')
  );
}

export async function getProjects(
  locale: Locale,
  opts?: Options & { featured?: boolean },
): Promise<LocalizedEntry<'projects'>[]> {
  const list = selectLocalized(await getCollection('projects'), locale, draftsVisible(opts));
  return opts?.featured === undefined
    ? list
    : list.filter((p) => p.entry.data.featured === opts.featured);
}

export async function getWriting(
  locale: Locale,
  opts?: Options,
): Promise<LocalizedEntry<'writing'>[]> {
  return selectLocalized(await getCollection('writing'), locale, draftsVisible(opts));
}
