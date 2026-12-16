// Data for the hero's universe (docs/mockups/i-universe.html): one galaxy per
// section with its bullet, what each agent costs, the routes the orchestrator can run and the
// sample arms of the galaxies whose content does not come from the site's data yet.
import type { SectionId, TaskKey } from '../components/types';
import { type Locale, localizePath } from '../i18n';
import { site } from '../site';

/** `mark` is the section's bullet: a code glyph on its label and at its galaxy's core. */
export type Section = { id: SectionId; mark: string; href: (l: Locale) => string };

export const SECTIONS: Section[] = [
  { id: 'about', mark: '@', href: (l) => localizePath('/about', l) },
  { id: 'experience', mark: 'Δ', href: (l) => `${localizePath('/about', l)}#experience` },
  { id: 'projects', mark: '</>', href: (l) => localizePath('/projects', l) },
  { id: 'stack', mark: '{}', href: (l) => `${localizePath('/about', l)}#stack` },
  { id: 'contact', mark: '→', href: () => `mailto:${site.email}` },
];

/** What a hovered section previews: a symbol (`icon`, a file in public/icons without `.svg`,
 * drawn as an accent silhouette), or its label where no symbol would say what it is. */
export type Token = { label: string; icon?: string };

/** The row under each section's label on hover: three at most. */
export const TOKENS: Record<SectionId, Token[]> = {
  about: [
    { label: 'systems eng. student', icon: 'graduation-cap' },
    { label: 'ai agents', icon: 'bot' },
    { label: 'software architecture', icon: 'network' },
  ],
  experience: [
    { label: 'home power' },
    { label: 'google', icon: 'google-icon' },
    { label: 'aws', icon: 'aws' },
  ],
  projects: [{ label: 'crispness-model' }, { label: 'agent-harness' }, { label: 'snake-pixelart' }],
  stack: [
    { label: 'python', icon: 'python' },
    // the colour logo is a filled square: its silhouette would lose the letters
    { label: 'typescript', icon: 'typescript-mono' },
    { label: 'nestjs', icon: 'nestjs' },
  ],
  contact: [
    { label: 'email', icon: 'mail' },
    { label: 'github', icon: 'github' },
    { label: 'linkedin', icon: 'linkedin' },
  ],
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

/** The routes: everything, the person (about me), what he knows, and the work. */
export const TASKS: Record<TaskKey, SectionId[]> = {
  intro: ['about', 'experience', 'projects', 'stack', 'contact'],
  me: ['about', 'contact'],
  knowledge: ['experience', 'about', 'stack'],
  work: ['projects', 'stack'],
};

/** An arm of a galaxy and its star systems. `id` links a system to the rest of the site. */
export type GalaxyItem = { label: string; id?: string };
export type Arm = { name: string; items: GalaxyItem[] };

/** The galaxies that show their arms as categories however few systems they hold; the others do it
 * once they are crowded (`grouped` in src/scripts/constellation/layout.ts). */
export const CATEGORISED: SectionId[] = ['experience'];

/** Arms for the galaxies that the site's data does not fill yet (stack and experience come from
 * src/data, projects from the content collection when they have entries). */
export const ARMS: Record<'about' | 'projects' | 'contact', Arm[]> = {
  about: [
    { name: 'role', items: [{ label: 'systems eng. student' }, { label: 'ai agents' }] },
    { name: 'focus', items: [{ label: 'software architecture' }, { label: 'machine learning' }] },
    { name: 'now', items: [{ label: 'home power intern' }, { label: 'grad 2027' }] },
  ],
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
    { name: 'direct', items: [{ label: 'email' }, { label: 'cv.pdf' }] },
    { name: 'profiles', items: [{ label: 'github' }, { label: 'linkedin' }] },
  ],
};
