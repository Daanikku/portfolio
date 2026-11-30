import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isLocale, locales } from '../i18n';

/** Collections with per-entry detail pages at `/<locale>/<collection>/<key>/`. */
export const detailCollections = ['projects', 'writing'] as const;
type DetailCollection = (typeof detailCollections)[number];

/** The OG image route for a page: `/en/projects/x/` → `/og/en/projects/x.png`. */
export function ogImagePath(pathname: string): string {
  const trimmed = pathname.replace(/^\/+|\/+$/g, '');
  return `/og/${trimmed || 'en'}.png`;
}

export type ContentFile = { collection: DetailCollection; id: string; draft: boolean };

/**
 * Detail pages worth indexing: published entries in their own locale. Drafts never
 * appear, and an untranslated fallback page (other locale's content) is left out,
 * since its canonical points at the original.
 */
export function publishedDetailPaths(entries: readonly ContentFile[]): Set<string> {
  const paths = new Set<string>();
  for (const { collection, id, draft } of entries) {
    const [locale, key] = id.split('/');
    if (draft || !key || !isLocale(locale)) continue;
    paths.add(`/${locale}/${collection}/${key}/`);
  }
  return paths;
}

const detailPage = new RegExp(`^/(${locales.join('|')})/(${detailCollections.join('|')})/[^/]+/$`);

/** Sitemap filter: no root redirect, no OG images, detail pages only when published. */
export function isSitemapPage(url: string, published: ReadonlySet<string>): boolean {
  const { pathname } = new URL(url);
  if (pathname === '/' || pathname.startsWith('/og/')) return false;
  return detailPage.test(pathname) ? published.has(pathname) : true;
}

/** `draft` from an MD/MDX frontmatter block; mirrors the schema default (false). */
export function readDraftFlag(source: string): boolean {
  const front = /^---\r?\n([\s\S]*?)\r?\n---/.exec(source)?.[1] ?? '';
  return /^draft:\s*true\s*$/m.test(front);
}

/** Read every content file's draft flag from disk (used by astro.config at build time). */
export function readContentFiles(contentDir: string): ContentFile[] {
  const files: ContentFile[] = [];
  for (const collection of detailCollections) {
    for (const locale of locales) {
      const dir = join(contentDir, collection, locale);
      let names: string[];
      try {
        names = readdirSync(dir);
      } catch {
        continue;
      }
      for (const name of names) {
        if (!/\.mdx?$/.test(name)) continue;
        const draft = readDraftFlag(readFileSync(join(dir, name), 'utf8'));
        files.push({ collection, id: `${locale}/${name.replace(/\.mdx?$/, '')}`, draft });
      }
    }
  }
  return files;
}
