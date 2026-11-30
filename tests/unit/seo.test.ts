import { describe, expect, it } from 'vitest';
import { isSitemapPage, ogImagePath, publishedDetailPaths, readDraftFlag } from '../../src/lib/seo';

describe('ogImagePath', () => {
  it('maps a locale home to /og/<locale>.png', () => {
    expect(ogImagePath('/en/')).toBe('/og/en.png');
  });
  it('maps a nested page without the trailing slash', () => {
    expect(ogImagePath('/es/projects/rag-evals/')).toBe('/og/es/projects/rag-evals.png');
    expect(ogImagePath('/en/about')).toBe('/og/en/about.png');
  });
});

describe('publishedDetailPaths', () => {
  const entries = [
    { collection: 'projects', id: 'en/rag-evals', draft: false },
    { collection: 'projects', id: 'es/rag-evals', draft: true },
    { collection: 'projects', id: 'en/agent', draft: true },
    { collection: 'writing', id: 'es/notes', draft: false },
  ] as const;
  const paths = publishedDetailPaths(entries);

  it('lists published entries in their own locale', () => {
    expect(paths.has('/en/projects/rag-evals/')).toBe(true);
    expect(paths.has('/es/writing/notes/')).toBe(true);
  });
  it('drops drafts and untranslated fallbacks', () => {
    expect(paths.has('/es/projects/rag-evals/')).toBe(false);
    expect(paths.has('/en/projects/agent/')).toBe(false);
    expect(paths.has('/en/writing/notes/')).toBe(false);
  });
});

describe('isSitemapPage', () => {
  const published = new Set(['/en/projects/rag-evals/']);
  const ok = (p: string) => isSitemapPage(`https://x.vercel.app${p}`, published);
  it('keeps listing pages and published detail pages', () => {
    expect(ok('/en/')).toBe(true);
    expect(ok('/es/projects/')).toBe(true);
    expect(ok('/en/projects/rag-evals/')).toBe(true);
  });
  it('drops the root redirect, og images and unpublished detail pages', () => {
    expect(ok('/')).toBe(false);
    expect(ok('/og/en.png')).toBe(false);
    expect(ok('/es/projects/rag-evals/')).toBe(false);
    expect(ok('/en/writing/hello/')).toBe(false);
  });
});

describe('readDraftFlag', () => {
  it('reads draft from frontmatter only', () => {
    expect(readDraftFlag('---\ntitle: a\ndraft: true\n---\nbody')).toBe(true);
    expect(readDraftFlag('---\ntitle: a\n---\ndraft: true')).toBe(false);
    expect(readDraftFlag('---\ndraft: false\n---\n')).toBe(false);
  });
});
