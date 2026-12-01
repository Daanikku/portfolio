// SAMPLE: replace the bio, stack and experience in the content phase.
// Shared by the about page and the hero's constellation panels.
import type { Locale } from '../i18n';

export type About = { lede: string; bio: string[]; experience: [string, string][] };

export const about: Record<Locale, About> = {
  en: {
    lede: 'AI engineer. I build LLM applications, agents and retrieval systems, and I measure them.',
    bio: [
      'Placeholder bio. Two or three short paragraphs: what you build, what you care about (evals, cost, latency), and what kind of team you want to join.',
      'Every project on this site states its baseline, how it was evaluated and what it cost to run.',
    ],
    experience: [
      ['AI engineer · Company', '2025 — now'],
      ['Software engineer · Company', '2021 — 2025'],
    ],
  },
  es: {
    lede: 'AI engineer. Construyo aplicaciones con LLMs, agentes y sistemas de recuperación, y los mido.',
    bio: [
      'Bio de ejemplo. Dos o tres párrafos cortos: qué construyes, qué te importa (evals, costo, latencia) y en qué tipo de equipo quieres estar.',
      'Cada proyecto de este sitio dice su baseline, cómo se evaluó y cuánto costó operarlo.',
    ],
    experience: [
      ['AI engineer · Empresa', '2025 — hoy'],
      ['Software engineer · Empresa', '2021 — 2025'],
    ],
  },
};

export const stack: [string, string][] = [
  ['llms', 'claude, open-weight models'],
  ['agents', 'tool use, mcp, planners'],
  ['retrieval', 'pgvector, bm25, rerankers'],
  ['evals', 'llm-as-judge, golden sets'],
  ['code', 'python, typescript'],
];
