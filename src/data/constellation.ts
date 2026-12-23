// Data for the hero's universe (docs/mockups/i-universe.html): one galaxy per section with its
// bullet, how long each agent takes and the arms of the contact galaxy.
import type { SectionId } from '../components/types';
import { type Locale, localizePath } from '../i18n';
import { site } from '../site';
import type { Area } from './stack';

/** `mark` is the section's bullet: a code glyph on its label and at its galaxy's core. */
export type Section = { id: SectionId; mark: string; href: (l: Locale) => string };

export const SECTIONS: Section[] = [
  { id: 'about', mark: '@', href: (l) => localizePath('/about', l) },
  { id: 'experience', mark: 'Δ', href: (l) => `${localizePath('/about', l)}#experience` },
  { id: 'projects', mark: '</>', href: (l) => localizePath('/projects', l) },
  { id: 'stack', mark: '{}', href: (l) => `${localizePath('/about', l)}#stack` },
  { id: 'contact', mark: '→', href: () => `mailto:${site.email}` },
];

/** What the about galaxy holds: a UI string (`hero.about.*`), its symbol and its summary. */
export const ABOUT_TOPICS = [
  { label: 'profile', icon: 'profile', summary: 'hero.about.intro' },
  { label: 'approach', icon: 'network', summary: 'hero.about.method' },
  { label: 'direction', icon: 'compass', summary: 'hero.about.goal' },
] as const;

/** What stands round a galaxy while it is pointed at: its name and its symbol, the URL of a logo
 * (drawn as an accent silhouette) or, with none, its initials. */
export type Around = { label: string; icon?: string; mark?: string };
/** The most a galaxy shows round it: more would not fit beside its neighbours. */
export const AROUND_MAX = 5;
/** The symbol of a skill's area, and of a project: the tool that says most about it (a file in
 * public/icons, without `.svg`). A project that is not here shows its first tool's. */
export const AREA_ICONS: Record<Area, string> = {
  ai: 'sparkles',
  ml: 'scikitlearn',
  backend: 'nestjs',
  code: 'python',
  tools: 'git',
};
export const PROJECT_ICONS: Record<string, string> = {
  'crispness-model': 'scikitlearn',
  'agent-harness': 'bot',
  'snake-pixelart': 'gamepad-2',
  heim: 'linux-tux',
  // the colour logo is a filled square: its silhouette would lose the letters
  portfolio: 'typescript-mono',
};

/** How long an agent takes (ms) when the orchestrator routes a task to it. */
export const LATENCY: Record<SectionId, number> = {
  about: 420,
  experience: 610,
  projects: 930,
  stack: 540,
  contact: 350,
};

/** An arm of a galaxy and its star systems. `id` links a system to the rest of the site. */
export type GalaxyItem = { label: string; id?: string };
export type Arm = { name: string; items: GalaxyItem[] };

/** The galaxies that show their arms as categories however few systems they hold; the others do it
 * once they are crowded (`grouped` in src/scripts/constellation/layout.ts). */
export const CATEGORISED: SectionId[] = ['experience'];

/** The contact galaxy's arms; the others are built from the site's data (Constellation.astro). */
export const CONTACT_ARMS: Arm[] = [
  { name: 'direct', items: [{ label: 'email' }, { label: 'cv' }] },
  { name: 'profiles', items: [{ label: 'github' }, { label: 'linkedin' }] },
];
