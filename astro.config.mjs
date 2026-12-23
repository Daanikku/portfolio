// @ts-check
import mdx from '@astrojs/mdx';
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  // Replaced with the real *.vercel.app URL in Task 8.
  site: 'https://PLACEHOLDER.vercel.app',
  integrations: [mdx()],
  i18n: {
    locales: ['en', 'es'],
    defaultLocale: 'en',
    // src/pages/index.astro owns the redirect from / to /en/.
    routing: { prefixDefaultLocale: true },
  },
});
