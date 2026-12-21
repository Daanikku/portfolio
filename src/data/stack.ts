// One list of tools, grouped by area. The about page, the hero's stack panel, the case-study
// meta line and the project filter (`/projects?tool=<id>`) all read it, so a tool has one id.

export type Area = 'ai' | 'ml' | 'backend' | 'code' | 'tools';
/** `icon`: the file in public/icons (without `.svg`). A brand's real logo, or a concept with no
 * logo (llms, agents, rag) or a tool with none in a licensed set (pygame) a Lucide glyph. The
 * site draws it as a one-colour silhouette (a CSS mask), so a logo whose details are drawn in
 * white on a filled shape uses its `-mono` file, where those details are holes. Fetched with the
 * taste-skill icons.mjs; sources in icons-credits.json. */
export type Tool = { id: string; label: string; area: Area; icon: string };

export const AREAS: Area[] = ['ai', 'ml', 'backend', 'code', 'tools'];

export const TOOLS: Tool[] = [
  { id: 'llms', label: 'llms', area: 'ai', icon: 'sparkles' },
  { id: 'agents', label: 'agents', area: 'ai', icon: 'bot' },
  { id: 'mcp', label: 'mcp', area: 'ai', icon: 'mcp' },
  { id: 'rag', label: 'rag', area: 'ai', icon: 'database-search' },
  { id: 'scikit-learn', label: 'scikit-learn', area: 'ml', icon: 'scikitlearn' },
  { id: 'pandas', label: 'pandas', area: 'ml', icon: 'pandas-icon' },
  { id: 'numpy', label: 'numpy', area: 'ml', icon: 'numpy' },
  { id: 'matplotlib', label: 'matplotlib', area: 'ml', icon: 'matplotlib-mono' },
  { id: 'nestjs', label: 'nestjs', area: 'backend', icon: 'nestjs' },
  { id: 'odoo', label: 'odoo', area: 'backend', icon: 'odoo' },
  { id: 'python', label: 'python', area: 'code', icon: 'python' },
  { id: 'typescript', label: 'typescript', area: 'code', icon: 'typescript-mono' },
  { id: 'csharp', label: 'c#', area: 'code', icon: 'c-sharp-mono' },
  { id: 'git', label: 'git', area: 'tools', icon: 'git' },
  { id: 'aws', label: 'aws', area: 'tools', icon: 'aws' },
  { id: 'linux', label: 'linux', area: 'tools', icon: 'linux-tux' },
  { id: 'unity', label: 'unity', area: 'tools', icon: 'unity' },
  { id: 'pygame', label: 'pygame', area: 'tools', icon: 'gamepad-2' },
  { id: 'shell', label: 'shell', area: 'tools', icon: 'bash-mono' },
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

/** A tool's icon URL, or undefined for a stack value that names no listed tool. */
export function toolIcon(value: string): string | undefined {
  const t = TOOLS.find((x) => x.id === toolId(value));
  return t && iconSrc(t.icon);
}

export const iconSrc = (name: string) => `/icons/${name}.svg`;

export const toolsIn = (area: Area) => TOOLS.filter((t) => t.area === area);
