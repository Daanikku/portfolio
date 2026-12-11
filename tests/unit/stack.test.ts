import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AREAS, TOOLS, toolId } from '../../src/data/stack';

const DIR = 'src/content/projects';

/** Every `stack:` value from the projects' frontmatter, in both locales. */
function stackValues(): string[] {
  return readdirSync(DIR, { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.mdx'))
    .flatMap((f) => {
      const line = /^stack:\s*\[(.*)\]\s*$/m.exec(readFileSync(join(DIR, f), 'utf8'))?.[1] ?? '';
      return line
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean);
    });
}

describe('stack', () => {
  it('has the five real areas, in order', () => {
    expect(AREAS).toEqual(['ai', 'ml', 'backend', 'code', 'tools']);
  });

  it('lists every tool id once, under a known area', () => {
    expect(new Set(TOOLS.map((t) => t.id)).size).toBe(TOOLS.length);
    for (const t of TOOLS) expect(AREAS).toContain(t.area);
  });

  it('maps the aliases onto tool ids', () => {
    expect(toolId('sklearn')).toBe('scikit-learn');
    expect(toolId('C#')).toBe('csharp');
    expect(toolId('Python')).toBe('python');
  });

  it('resolves every project stack value to a listed tool', () => {
    const values = stackValues();
    expect(values.length).toBeGreaterThan(0);
    const unknown = values.filter((v) => !TOOLS.some((t) => t.id === toolId(v)));
    expect(unknown).toEqual([]);
  });
});
