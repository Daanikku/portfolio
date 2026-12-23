import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { about } from '../../src/data/about';
import {
  ABOUT_TOPICS,
  AREA_ICONS,
  LATENCY,
  PROJECT_ICONS,
  SECTIONS,
} from '../../src/data/constellation';
import { AREAS } from '../../src/data/stack';
import { GLYPHS } from '../../src/scripts/constellation/layout';

const ids = ['about', 'experience', 'projects', 'stack', 'contact'] as const;

describe('constellation data', () => {
  it('lists the five sections in order, each with its own bullet from the glyph atlas', () => {
    expect(SECTIONS.map((s) => s.id)).toEqual([...ids]);
    expect(SECTIONS.map((s) => s.mark)).toEqual(['@', 'Δ', '</>', '{}', '→']);
    for (const s of SECTIONS) expect(GLYPHS).toContain(s.mark);
  });

  it('gives every agent its latency', () => {
    expect(LATENCY).toEqual({
      about: 420,
      experience: 610,
      projects: 930,
      stack: 540,
      contact: 350,
    });
  });

  it('links each constellation to its real page', () => {
    const href = (id: string) => SECTIONS.find((s) => s.id === id)?.href('es');
    expect(href('about')).toBe('/es/about/');
    expect(href('experience')).toBe('/es/about/#experience');
    expect(href('projects')).toBe('/es/projects/');
    expect(href('stack')).toBe('/es/about/#stack');
    expect(href('contact')).toBe('mailto:cardonamu.daniel@proton.me');
  });

  it('has a symbol in public/icons for every topic, area and project', () => {
    const icons = [
      ...ABOUT_TOPICS.map((t) => t.icon),
      ...AREAS.map((a) => AREA_ICONS[a]),
      ...Object.values(PROJECT_ICONS),
    ];
    for (const icon of icons) expect(existsSync(`public/icons/${icon}.svg`), icon).toBe(true);
    const projects = readdirSync('src/content/projects/en').map((f) => f.replace(/\.mdx$/, ''));
    for (const key of Object.keys(PROJECT_ICONS)) expect(projects).toContain(key);
  });

  it('shares the about copy across locales', () => {
    expect(about.en.experience.length).toBe(about.es.experience.length);
    expect(about.en.bio.length).toBeGreaterThan(0);
  });
});
