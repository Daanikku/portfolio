import { OGImageRoute } from 'astro-og-canvas';
import { locales, t } from '../../i18n';
import { getProjects } from '../../lib/content';
import { site } from '../../site';

// One 1200×630 PNG per page and locale, at the path `ogImagePath()` gives BaseLayout:
// `/og/en.png`, `/og/es/projects/<key>.png`, …
type Card = { title: string; description: string; kicker: string };
const pages: Record<string, Card> = {};

for (const locale of locales) {
  const kicker = `${site.handle}@portfolio:~/${locale}`;
  pages[locale] = {
    title: t(locale, 'meta.title'),
    description: t(locale, 'meta.description'),
    kicker,
  };
  pages[`${locale}/about`] = {
    title: `${t(locale, 'about.title')} — ${site.name}`,
    description: t(locale, 'meta.description'),
    kicker: `${kicker}/about`,
  };
  pages[`${locale}/projects`] = {
    title: t(locale, 'projects.title'),
    description: t(locale, 'projects.lede'),
    kicker: `${kicker}/projects`,
  };
  for (const item of await getProjects(locale)) {
    const { title, summary } = item.entry.data;
    pages[`${locale}/projects/${item.key}`] = {
      title,
      description: summary,
      kicker: `${kicker}/projects/${item.key}`,
    };
  }
}

// Tokens from docs/mockups/DECISION.md ("Inicio v2").
const bg: [number, number, number] = [7, 8, 11]; // --bg #07080b
const fg: [number, number, number] = [233, 237, 242]; // --fg #e9edf2
const muted: [number, number, number] = [154, 163, 176]; // --muted #9aa3b0
const accent: [number, number, number] = [200, 240, 81]; // --accent #c8f051

export const { getStaticPaths, GET } = await OGImageRoute({
  pages,
  getSlug: (path) => `${path}.png`,
  getImageOptions: (_path, page: Card) => ({
    title: page.title,
    description: `${page.description}\n\n> ${page.kicker}`,
    bgGradient: [bg],
    border: { color: accent, width: 12, side: 'inline-start' },
    padding: 72,
    font: {
      title: { families: ['JetBrains Mono'], weight: 'Bold', size: 64, color: fg, lineHeight: 1.1 },
      description: { families: ['JetBrains Mono'], size: 30, color: muted, lineHeight: 1.4 },
    },
    fonts: ['./public/fonts/jetbrains-mono-latin.woff2'],
  }),
});
