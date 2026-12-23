import { type CollectionEntry, type CollectionKey, getCollection } from 'astro:content';
import type { Locale } from '../i18n';
import { type Localized, selectLocalized } from './localize';

export type LocalizedEntry<C extends CollectionKey> = Localized<CollectionEntry<C>>;

const draftsVisible = import.meta.env.DEV || import.meta.env.PUBLIC_INCLUDE_DRAFTS === 'true';

export async function getProjects(locale: Locale): Promise<LocalizedEntry<'projects'>[]> {
  return selectLocalized(await getCollection('projects'), locale, draftsVisible);
}
