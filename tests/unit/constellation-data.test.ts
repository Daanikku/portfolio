import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { about } from '../../src/data/about';
import { ARMS, RESULTS, SECTIONS, TASKS, TOKENS } from '../../src/data/constellation';
import { GLYPHS } from '../../src/scripts/constellation/layout';

const ids = ['about', 'experience', 'projects', 'stack', 'contact'] as const;

describe('constellation data', () => {
  it('lists the five sections in order, each with its own bullet from the glyph atlas', () => {
    expect(SECTIONS.map((s) => s.id)).toEqual([...ids]);
    expect(SECTIONS.map((s) => s.mark)).toEqual(['@', 'Δ', '</>', '{}', '→']);
    for (const s of SECTIONS) expect(GLYPHS).toContain(s.mark);
  });

  it('gives every fallback galaxy at least two arms, none empty', () => {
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
    expect(href('contact')).toBe('mailto:cardonamu.daniel@proton.me');
  });

  it('previews each section with one to three tokens, every icon a file in public/icons', () => {
    for (const id of ids) {
      expect(TOKENS[id].length).toBeGreaterThanOrEqual(1);
      expect(TOKENS[id].length).toBeLessThanOrEqual(3);
      for (const { label, icon } of TOKENS[id]) {
        expect(label.length).toBeGreaterThan(0);
        if (icon) expect(existsSync(`public/icons/${icon}.svg`), icon).toBe(true);
      }
    }
  });

  it('shares the about copy across locales', () => {
    expect(about.en.experience.length).toBe(about.es.experience.length);
    expect(about.en.bio.length).toBeGreaterThan(0);
  });
});
