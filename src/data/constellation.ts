// SAMPLE: replace. Data for the hero's universe (docs/mockups/i-universe.html): one galaxy per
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
  { id: 'writing', mark: '//', href: (l) => localizePath('/writing', l) },
  { id: 'contact', mark: '→', href: () => `mailto:${site.email}` },
];

/** Real words that surface on the stars of a hovered constellation. */
export const TOKENS: Record<SectionId, string[]> = {
  about: [
    'ai engineer',
    'llm apps',
    'evals first',
    'cost budgets',
    'latency targets',
    'agents + rag',
  ],
  experience: ['AI engineer', '2025 — now', 'Software engineer', '2021 — 2025'],
  projects: [
    'rag-evals',
    'faithfulness 0.91',
    '▲18%',
    'triage-agent',
    'human-in-the-loop',
    '300 cases',
  ],
  stack: ['python', 'typescript', 'pgvector', 'bm25', 'claude', 'mcp'],
  writing: ['hello, world', '2026-11-30', 'notes', 'evals'],
  contact: ['email', 'github', 'linkedin', 'cv.pdf'],
};

/** What an agent costs when the orchestrator routes a task to it. */
export type AgentResult = { tok: number; ms: number };

export const RESULTS: Record<SectionId, AgentResult> = {
  about: { tok: 212, ms: 420 },
  experience: { tok: 318, ms: 610 },
  projects: { tok: 488, ms: 930 },
  stack: { tok: 264, ms: 540 },
  writing: { tok: 141, ms: 380 },
  contact: { tok: 173, ms: 350 },
};

/** The routes: everything, the person (about me), what he knows, and the work. */
export const TASKS: Record<TaskKey, SectionId[]> = {
  intro: ['about', 'experience', 'projects', 'stack', 'writing', 'contact'],
  me: ['about', 'contact'],
  knowledge: ['experience', 'about', 'stack'],
  work: ['projects', 'stack'],
};

/** An arm of a galaxy and its star systems. `id` links a system to the rest of the site. */
export type GalaxyItem = { label: string; id?: string };
export type Arm = { name: string; items: GalaxyItem[] };

/** Arms for the galaxies that the site's data does not fill yet (stack and experience come from
 * src/data, projects and writing from the content collections when they have entries). */
export const ARMS: Record<'about' | 'projects' | 'writing' | 'contact', Arm[]> = {
  about: [
    { name: 'role', items: [{ label: 'ai engineer' }, { label: 'llm apps' }] },
    { name: 'principles', items: [{ label: 'evals first' }, { label: 'cost budgets' }] },
    { name: 'focus', items: [{ label: 'latency targets' }, { label: 'agents + rag' }] },
  ],
  projects: [
    {
      name: 'rag',
      items: [{ label: 'rag-evals', id: 'rag-evals' }, { label: 'faithfulness 0.91' }],
    },
    {
      name: 'agents',
      items: [{ label: 'triage-agent', id: 'triage-agent' }, { label: 'human-in-the-loop' }],
    },
  ],
  writing: [
    { name: 'notes', items: [{ label: 'hello, world' }, { label: 'evals' }] },
    { name: '2026', items: [{ label: '2026-11-30' }] },
  ],
  contact: [
    { name: 'direct', items: [{ label: 'email' }, { label: 'cv.pdf' }] },
    { name: 'profiles', items: [{ label: 'github' }, { label: 'linkedin' }] },
  ],
};
