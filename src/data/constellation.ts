// Data for the hero's universe (docs/mockups/i-universe.html): one galaxy per
// section with its bullet, what each agent costs and the
// sample arms of the galaxies whose content does not come from the site's data yet.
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

/** What an agent costs when the orchestrator routes a task to it. */
export type AgentResult = { tok: number; ms: number };

export const RESULTS: Record<SectionId, AgentResult> = {
  about: { tok: 212, ms: 420 },
  experience: { tok: 318, ms: 610 },
  projects: { tok: 488, ms: 930 },
  stack: { tok: 264, ms: 540 },
  contact: { tok: 173, ms: 350 },
};

/** An arm of a galaxy and its star systems. `id` links a system to the rest of the site. */
export type GalaxyItem = { label: string; id?: string };
export type Arm = { name: string; items: GalaxyItem[] };

/** The galaxies that show their arms as categories however few systems they hold; the others do it
 * once they are crowded (`grouped` in src/scripts/constellation/layout.ts). */
export const CATEGORISED: SectionId[] = ['experience'];

/** Arms for the galaxies that the site's data does not fill yet (stack and experience come from
 * src/data, projects from the content collection when they have entries). */
export const ARMS: Record<'projects' | 'contact', Arm[]> = {
  projects: [
    { name: 'ml', items: [{ label: 'crispness-model', id: 'crispness-model' }] },
    { name: 'agents', items: [{ label: 'agent-harness', id: 'agent-harness' }] },
    { name: 'games', items: [{ label: 'snake-pixelart', id: 'snake-pixelart' }] },
    {
      name: 'tooling',
      items: [
        { label: 'heim', id: 'heim' },
        { label: 'portfolio', id: 'portfolio' },
      ],
    },
  ],
  contact: [
    { name: 'direct', items: [{ label: 'email' }, { label: 'cv' }] },
    { name: 'profiles', items: [{ label: 'github' }, { label: 'linkedin' }] },
  ],
};
