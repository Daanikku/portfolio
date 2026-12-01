// SAMPLE: replace. Data for the hero's orchestrated constellation (docs/mockups/DECISION.md,
// "Inicio v2"): one constellation per section, the agent result each returns, and the tasks
// the orchestrator can route.
import type { SectionId, TaskKey } from '../components/types';
import { type Locale, localizePath } from '../i18n';

export type Section = { id: SectionId; n: number; href: (l: Locale) => string };

export const SECTIONS: Section[] = [
  { id: 'about', n: 14, href: (l) => localizePath('/about', l) },
  { id: 'experience', n: 16, href: (l) => `${localizePath('/about', l)}#experience` },
  { id: 'projects', n: 22, href: (l) => localizePath('/projects', l) },
  { id: 'stack', n: 20, href: (l) => `${localizePath('/about', l)}#stack` },
  { id: 'writing', n: 12, href: (l) => localizePath('/writing', l) },
  { id: 'contact', n: 11, href: () => '#contact' },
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

export type AgentResult = { out: Record<Locale, string>; tok: number; ms: number };

export const RESULTS: Record<SectionId, AgentResult> = {
  about: { out: { en: 'bio · 2 lines', es: 'bio · 2 líneas' }, tok: 212, ms: 420 },
  experience: {
    out: { en: '2 roles · 2021 — now', es: '2 roles · 2021 — hoy' },
    tok: 318,
    ms: 610,
  },
  projects: {
    out: { en: '2 projects · faithfulness 0.91', es: '2 proyectos · faithfulness 0.91' },
    tok: 488,
    ms: 930,
  },
  stack: { out: { en: '5 areas · 11 tools', es: '5 áreas · 11 herramientas' }, tok: 264, ms: 540 },
  writing: { out: { en: '1 note', es: '1 nota' }, tok: 141, ms: 380 },
  contact: {
    out: { en: 'email · github · linkedin', es: 'email · github · linkedin' },
    tok: 173,
    ms: 350,
  },
};

export const TASKS: Record<TaskKey, SectionId[]> = {
  intro: ['about', 'experience', 'projects', 'stack', 'writing', 'contact'],
  rag: ['projects', 'stack'],
  stack: ['stack', 'experience'],
  contact: ['contact', 'about'],
};
