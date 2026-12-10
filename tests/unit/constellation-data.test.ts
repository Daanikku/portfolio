import { describe, expect, it } from 'vitest';
import { about } from '../../src/data/about';
import { ARMS, RESULTS, SECTIONS, TASKS, TOKENS } from '../../src/data/constellation';
import { AREAS, TOOLS, toolId } from '../../src/data/stack';
import { GLYPHS } from '../../src/scripts/constellation/layout';

const ids = ['about', 'experience', 'projects', 'stack', 'writing', 'contact'] as const;

describe('constellation data', () => {
  it('lists the six sections in order, each with its own bullet from the glyph atlas', () => {
    expect(SECTIONS.map((s) => s.id)).toEqual([...ids]);
    expect(SECTIONS.map((s) => s.mark)).toEqual(['@', 'Δ', '</>', '{}', '//', '→']);
    for (const s of SECTIONS) expect(GLYPHS).toContain(s.mark);
  });

  it('gives every sample galaxy at least two arms, none empty', () => {
    for (const arms of Object.values(ARMS)) {
      expect(arms.length).toBeGreaterThanOrEqual(2);
      for (const a of arms) expect(a.items.length).toBeGreaterThan(0);
    }
  });

  it('gives every agent its token count and latency', () => {
    const cost = Object.fromEntries(ids.map((id) => [id, [RESULTS[id].tok, RESULTS[id].ms]]));
    expect(cost).toEqual({
      about: [212, 420],
      experience: [318, 610],
      projects: [488, 930],
      stack: [264, 540],
      writing: [141, 380],
      contact: [173, 350],
    });
  });

  it('routes each task to its agents', () => {
    expect(TASKS.intro).toEqual([...ids]);
    expect(TASKS.me).toEqual(['about', 'contact']);
    expect(TASKS.knowledge).toEqual(['experience', 'about', 'stack']);
    expect(TASKS.work).toEqual(['projects', 'stack']);
  });

  it('links each constellation to its real page', () => {
    const href = (id: string) => SECTIONS.find((s) => s.id === id)?.href('es');
    expect(href('about')).toBe('/es/about/');
    expect(href('experience')).toBe('/es/about/#experience');
    expect(href('projects')).toBe('/es/projects/');
    expect(href('stack')).toBe('/es/about/#stack');
    expect(href('writing')).toBe('/es/writing/');
    expect(href('contact')).toBe('mailto:hello@example.com');
  });

  it('has four to six hover tokens per constellation', () => {
    for (const id of ids) {
      expect(TOKENS[id].length).toBeGreaterThanOrEqual(4);
      expect(TOKENS[id].length).toBeLessThanOrEqual(6);
    }
  });

  it('shares the about copy across locales', () => {
    expect(about.en.experience.length).toBe(about.es.experience.length);
    expect(about.en.bio.length).toBeGreaterThan(0);
  });

  it('groups every tool under a known area, each id once', () => {
    expect(AREAS).toEqual(['llms', 'agents', 'retrieval', 'evals', 'code']);
    for (const t of TOOLS) expect(AREAS).toContain(t.area);
    expect(new Set(TOOLS.map((t) => t.id)).size).toBe(TOOLS.length);
  });

  it('maps project stack values onto tool ids', () => {
    expect(toolId('claude-haiku-5-5')).toBe('claude');
    expect(toolId('cohere-rerank')).toBe('rerank');
    expect(toolId('PGVector')).toBe('pgvector');
    expect(toolId('langgraph')).toBe('langgraph');
  });
});
