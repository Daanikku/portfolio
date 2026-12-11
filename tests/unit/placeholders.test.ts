import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The sample content is gone: nothing under src/ may still carry a placeholder.
const BANNED = ['SAMPLE: replace', 'example.com', 'hello@', 'RAG-Evals', 'Triage Agent'];

function files(dir: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .map((f) => join(dir, f))
    .filter((f) => statSync(f).isFile());
}

describe('placeholders', () => {
  it('leaves no sample text under src/', () => {
    const hits = files('src').flatMap((f) => {
      const text = readFileSync(f, 'utf8');
      return BANNED.filter((b) => text.includes(b)).map((b) => `${f}: ${b}`);
    });
    expect(hits).toEqual([]);
  });

  it('keeps the reference PDFs (phone number) out of git', () => {
    const ignored = readFileSync('.gitignore', 'utf8').split('\n');
    expect(ignored).toContain('docs/content/references/');
  });

  it('only states certificate facts the CV gives (name, issuer, year)', () => {
    const about = readFileSync('src/data/about.ts', 'utf8');
    for (const invented of ['AWS Academy', 'practical use of generative AI', 'uso práctico'])
      expect(about).not.toContain(invented);
  });
});
