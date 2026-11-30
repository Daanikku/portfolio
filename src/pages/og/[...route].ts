import { OGImageRoute } from 'astro-og-canvas';
import { locales, t } from '../../i18n';
import { getProjects, getWriting } from '../../lib/content';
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
  for (const section of ['projects', 'writing'] as const) {
    pages[`${locale}/${section}`] = {
      title: t(locale, `${section}.title`),
      description: t(locale, `${section}.lede`),
      kicker: `${kicker}/${section}`,
    };
  }
  for (const item of await getProjects(locale)) {
    const { title, summary } = item.entry.data;
    pages[`${locale}/projects/${item.key}`] = {
      title,
      description: summary,
      kicker: `${kicker}/projects/${item.key}`,
    };
  }
  for (const item of await getWriting(locale)) {
    const { title, summary } = item.entry.data;
    pages[`${locale}/writing/${item.key}`] = {
      title,
      description: summary,
      kicker: `${kicker}/writing/${item.key}`,
    };
  }
}

// Tokens from docs/mockups/DECISION.md (dark theme).
const bg: [number, number, number] = [13, 14, 12]; // --bg #0d0e0c
const fg: [number, number, number] = [239, 238, 230]; // --fg #efeee6
const muted: [number, number, number] = [154, 155, 146]; // --muted #9a9b92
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
