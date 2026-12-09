// SAMPLE: replace the tools in the content phase.
// One list of tools, grouped by area. The about page, the hero's stack panel, the case-study
// meta line and the project filter (`/projects?tool=<id>`) all read it, so a tool has one id.

export type Area = 'llms' | 'agents' | 'retrieval' | 'evals' | 'code';
export type Tool = { id: string; label: string; area: Area };

export const AREAS: Area[] = ['llms', 'agents', 'retrieval', 'evals', 'code'];

export const TOOLS: Tool[] = [
  { id: 'claude', label: 'claude', area: 'llms' },
  { id: 'open-weight', label: 'open-weight models', area: 'llms' },
  { id: 'tool-use', label: 'tool use', area: 'agents' },
  { id: 'mcp', label: 'mcp', area: 'agents' },
  { id: 'planners', label: 'planners', area: 'agents' },
  { id: 'pgvector', label: 'pgvector', area: 'retrieval' },
  { id: 'bm25', label: 'bm25', area: 'retrieval' },
  { id: 'rerank', label: 'rerankers', area: 'retrieval' },
  { id: 'llm-judge', label: 'llm-as-judge', area: 'evals' },
  { id: 'golden-sets', label: 'golden sets', area: 'evals' },
  { id: 'python', label: 'python', area: 'code' },
  { id: 'typescript', label: 'typescript', area: 'code' },
];

/** Values a project's `stack` may use that name a listed tool another way. */
const ALIAS: [RegExp, string][] = [
  [/^claude(-|$)/, 'claude'],
  [/rerank/, 'rerank'],
];

/** The tool id for a value from a project's `stack` (unknown values pass through). */
export function toolId(value: string): string {
  const v = value.trim().toLowerCase();
  return ALIAS.find(([re]) => re.test(v))?.[1] ?? v;
}

export const toolsIn = (area: Area) => TOOLS.filter((t) => t.area === area);
