import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { about } from '../../src/data/about';
import { AREAS, TOOLS, toolIcon, toolId } from '../../src/data/stack';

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
    expect(toolIcon('  SKLEARN ')).toBe('/icons/scikitlearn.svg');
    expect(toolId('  C#Script  ')).toBe('c#script');
    expect(toolId('constructor')).toBe('constructor');
  });

  it('resolves every project stack value to a listed tool', () => {
    const values = stackValues();
    expect(values.length).toBeGreaterThan(0);
    const unknown = values.filter((v) => !TOOLS.some((t) => t.id === toolId(v)));
    expect(unknown).toEqual([]);
  });

  it('gives every tool a logo file in public/icons', () => {
    for (const t of TOOLS) expect(existsSync(`public/icons/${t.icon}.svg`), t.id).toBe(true);
    expect(toolIcon('Python')).toBe('/icons/python.svg');
    expect(toolIcon('C#')).toBe('/icons/c-sharp-mono.svg');
    expect(toolIcon('cobol')).toBeUndefined();
  });

  it('gives every org of the experience an existing logo or its initials', () => {
    for (const [, , , org] of Object.values(about).flatMap((a) => a.experience)) {
      expect(org.mark.length).toBeGreaterThan(0);
      if (org.icon) expect(existsSync(`public/icons/${org.icon}.svg`), org.icon).toBe(true);
    }
  });
});
