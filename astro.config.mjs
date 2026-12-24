// @ts-check
import mdx from '@astrojs/mdx';
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  site: 'https://dcardona.dev',
  integrations: [mdx()],
  i18n: {
    locales: ['en', 'es'],
    defaultLocale: 'en',
    // src/pages/index.astro owns the redirect from / to /en/.
    routing: { prefixDefaultLocale: true },
  },
});
