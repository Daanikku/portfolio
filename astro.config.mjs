// @ts-check
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import { isSitemapPage, publishedDetailPaths, readContentFiles } from './src/lib/seo.ts';

// Read straight from the content files: drafts and untranslated fallbacks stay out of the
// sitemap even in a PUBLIC_INCLUDE_DRAFTS build.
const published = publishedDetailPaths(readContentFiles('./src/content'));

// https://astro.build/config
export default defineConfig({
  // Replaced with the real *.vercel.app URL in Task 8.
  site: 'https://PLACEHOLDER.vercel.app',
  integrations: [
    mdx(),
    sitemap({
      i18n: { defaultLocale: 'en', locales: { en: 'en', es: 'es' } },
      filter: (page) => isSitemapPage(page, published),
    }),
  ],
  i18n: {
    locales: ['en', 'es'],
    defaultLocale: 'en',
    routing: { prefixDefaultLocale: true, redirectToDefaultLocale: true },
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
