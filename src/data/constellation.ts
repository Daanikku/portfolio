// SAMPLE: replace. Data for the hero's orchestrated constellation (docs/mockups/DECISION.md,
// "Inicio v2"): one constellation per section, what each agent costs, and the tasks
// the orchestrator can route.
import type { SectionId, TaskKey } from '../components/types';
import { type Locale, localizePath } from '../i18n';
import { site } from '../site';

export type Section = { id: SectionId; n: number; href: (l: Locale) => string };

export const SECTIONS: Section[] = [
  { id: 'about', n: 14, href: (l) => localizePath('/about', l) },
  { id: 'experience', n: 16, href: (l) => `${localizePath('/about', l)}#experience` },
  { id: 'projects', n: 22, href: (l) => localizePath('/projects', l) },
  { id: 'stack', n: 20, href: (l) => `${localizePath('/about', l)}#stack` },
  { id: 'writing', n: 12, href: (l) => localizePath('/writing', l) },
  { id: 'contact', n: 11, href: () => `mailto:${site.email}` },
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

export const TASKS: Record<TaskKey, SectionId[]> = {
  intro: ['about', 'experience', 'projects', 'stack', 'writing', 'contact'],
  rag: ['projects', 'stack'],
  stack: ['stack', 'experience'],
  contact: ['contact', 'about'],
};
