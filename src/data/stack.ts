// One list of tools, grouped by area. The about page, the hero's stack panel, the case-study
// meta line and the project filter (`/projects?tool=<id>`) all read it, so a tool has one id.

export type Area = 'ai' | 'ml' | 'backend' | 'code' | 'tools';
export type Tool = { id: string; label: string; area: Area };

export const AREAS: Area[] = ['ai', 'ml', 'backend', 'code', 'tools'];

export const TOOLS: Tool[] = [
  { id: 'llms', label: 'llms', area: 'ai' },
  { id: 'agents', label: 'agents', area: 'ai' },
  { id: 'mcp', label: 'mcp', area: 'ai' },
  { id: 'rag', label: 'rag', area: 'ai' },
  { id: 'scikit-learn', label: 'scikit-learn', area: 'ml' },
  { id: 'pandas', label: 'pandas', area: 'ml' },
  { id: 'numpy', label: 'numpy', area: 'ml' },
  { id: 'matplotlib', label: 'matplotlib', area: 'ml' },
  { id: 'nestjs', label: 'nestjs', area: 'backend' },
  { id: 'odoo', label: 'odoo', area: 'backend' },
  { id: 'python', label: 'python', area: 'code' },
  { id: 'typescript', label: 'typescript', area: 'code' },
  { id: 'csharp', label: 'c#', area: 'code' },
  { id: 'git', label: 'git', area: 'tools' },
  { id: 'aws', label: 'aws', area: 'tools' },
  { id: 'linux', label: 'linux', area: 'tools' },
  { id: 'unity', label: 'unity', area: 'tools' },
  { id: 'pygame', label: 'pygame', area: 'tools' },
  { id: 'shell', label: 'shell', area: 'tools' },
];

/** Values a project's `stack` may use that name a listed tool another way. */
const ALIAS: [RegExp, string][] = [
  [/^sklearn$/, 'scikit-learn'],
  [/^c#$/, 'csharp'],
];

/** The tool id for a value from a project's `stack` (unknown values pass through). */
export function toolId(value: string): string {
  const v = value.trim().toLowerCase();
  return ALIAS.find(([re]) => re.test(v))?.[1] ?? v;
}

export const toolsIn = (area: Area) => TOOLS.filter((t) => t.area === area);
