import { describe, expect, it } from 'vitest';
import { selectLocalized } from '../../src/lib/localize';
import { projectSchema } from '../../src/lib/schemas';

type Fake = { id: string; data: { order?: number; date: Date; draft: boolean } };

const entry = (id: string, data: Partial<Fake['data']> = {}): Fake => ({
  id,
  data: { date: new Date('2026-01-01'), draft: false, ...data },
});

describe('selectLocalized', () => {
  it('falls back to the other locale when a key is missing', () => {
    const result = selectLocalized([entry('en/agent-sample')], 'es', false);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ key: 'agent-sample', locale: 'en', isFallback: true });
  });

  it('prefers the requested locale when both exist', () => {
    const result = selectLocalized([entry('en/rag-evals'), entry('es/rag-evals')], 'es', false);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ key: 'rag-evals', locale: 'es', isFallback: false });
    expect(result[0]?.entry.id).toBe('es/rag-evals');
  });

  it('excludes drafts unless includeDrafts is set', () => {
    const entries = [entry('en/a', { draft: true }), entry('en/b')];
    expect(selectLocalized(entries, 'en', false).map((e) => e.key)).toEqual(['b']);
    expect(
      selectLocalized(entries, 'en', true)
        .map((e) => e.key)
        .sort(),
    ).toEqual(['a', 'b']);
  });

  it('falls back when the requested locale is only a draft', () => {
    const entries = [entry('es/a', { draft: true }), entry('en/a')];
    const result = selectLocalized(entries, 'es', false);
    expect(result[0]).toMatchObject({ key: 'a', locale: 'en', isFallback: true });
  });

  it('sorts by order, then by date descending', () => {
    const entries = [
      entry('en/second', { order: 2 }),
      entry('en/old', { order: 1, date: new Date('2025-01-01') }),
      entry('en/new', { order: 1, date: new Date('2026-06-01') }),
    ];
    expect(selectLocalized(entries, 'en', false).map((e) => e.key)).toEqual([
      'new',
      'old',
      'second',
    ]);
  });
});

describe('projectSchema', () => {
  const base = {
    title: 'Sample',
    summary: 'A project.',
    date: '2026-03-01',
    stack: ['python'],
    links: {},
  };

  it('rejects a featured project without a metric', () => {
    expect(projectSchema.safeParse({ ...base, featured: true }).success).toBe(false);
  });

  it('accepts a featured project with a metric', () => {
    const metric = { label: 'faithfulness', value: '0.91' };
    expect(projectSchema.safeParse({ ...base, featured: true, metric }).success).toBe(true);
  });

  it('rejects a summary longer than 160 characters', () => {
    expect(projectSchema.safeParse({ ...base, summary: 'x'.repeat(161) }).success).toBe(false);
  });

  it('applies defaults', () => {
    const parsed = projectSchema.parse(base);
    expect(parsed).toMatchObject({ featured: false, order: 99, draft: false, status: 'shipped' });
  });

  it('accepts an in-progress project and rejects unknown statuses', () => {
    expect(projectSchema.safeParse({ ...base, status: 'building' }).success).toBe(true);
    expect(projectSchema.safeParse({ ...base, status: 'wip' }).success).toBe(false);
  });
});
