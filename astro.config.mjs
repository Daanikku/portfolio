// @ts-check
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  // Replaced with the real *.vercel.app URL in Task 8.
  site: 'https://PLACEHOLDER.vercel.app',
  integrations: [mdx(), sitemap()],
  i18n: {
    locales: ['en', 'es'],
    defaultLocale: 'en',
    routing: { prefixDefaultLocale: true, redirectToDefaultLocale: true },
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
