import { describe, expect, it } from 'vitest';
import type { SectionId } from '../../src/components/types';
import {
  pageFor,
  parseHash,
  routeOfLink,
  sameRoute,
  toHash,
} from '../../src/scripts/constellation/route';

const HREFS: Record<SectionId, string> = {
  about: '/en/about/',
  experience: '/en/about/#experience',
  projects: '/en/projects/',
  stack: '/en/about/#stack',
  contact: 'mailto:someone@example.com',
};
const PROJECTS = ['agent-harness', 'heim'];

describe('parseHash', () => {
  it('reads a section and a system', () => {
    expect(parseHash('#about')).toEqual({ sec: 'about' });
    expect(parseHash('#projects/agent-harness')).toEqual({
      sec: 'projects',
      sys: 'agent-harness',
    });
  });

  it('decodes labels with spaces', () => {
    expect(parseHash('#about/ai%20agents')).toEqual({ sec: 'about', sys: 'ai agents' });
  });

  it('ignores what is not a route', () => {
    for (const h of ['', '#', '#main', '#nope/x', '#about/%E0%A4%A'])
      expect(parseHash(h)).toBeNull();
    expect(parseHash('#stack/')).toEqual({ sec: 'stack' });
  });
});

describe('toHash', () => {
  it('round-trips through parseHash', () => {
    for (const r of [
      { sec: 'contact' as const },
      { sec: 'about' as const, sys: 'ai agents' },
      { sec: 'stack' as const, sys: 'c++/c#' },
    ])
      expect(parseHash(toHash(r))).toEqual(r);
  });
});

describe('sameRoute', () => {
  it('compares section and system', () => {
    expect(sameRoute({ sec: 'about' }, { sec: 'about' })).toBe(true);
    expect(sameRoute({ sec: 'about' }, { sec: 'about', sys: 'x' })).toBe(false);
    expect(sameRoute(null, { sec: 'about' })).toBe(false);
  });
});

describe('routeOfLink', () => {
  const at = (path: string, hash = '') => routeOfLink(path, hash, '/en/', PROJECTS);

  it('maps the site pages to routes', () => {
    expect(at('/en/about/')).toEqual({ sec: 'about' });
    expect(at('/en/about/', '#stack')).toEqual({ sec: 'stack' });
    expect(at('/en/about/', '#experience')).toEqual({ sec: 'experience' });
    expect(at('/en/projects/')).toEqual({ sec: 'projects' });
    expect(at('/en/projects/heim/')).toEqual({ sec: 'projects', sys: 'heim' });
    expect(at('/en/', '#contact')).toEqual({ sec: 'contact' });
  });

  it('leaves other links alone', () => {
    expect(at('/en/projects/unknown/')).toBeNull();
    expect(at('/es/about/')).toBeNull();
    expect(at('/cv/cv-en.pdf')).toBeNull();
    expect(at('/en/writing/x/')).toBeNull();
  });
});

describe('pageFor', () => {
  it('maps sections to their standalone page and anchor', () => {
    expect(pageFor({ sec: 'about' }, HREFS, '/en/', PROJECTS)).toEqual({ url: '/en/about/' });
    expect(pageFor({ sec: 'stack' }, HREFS, '/en/', PROJECTS)).toEqual({
      url: '/en/about/',
      anchor: 'stack',
    });
    expect(pageFor({ sec: 'projects' }, HREFS, '/en/', PROJECTS)).toEqual({
      url: '/en/projects/',
    });
  });

  it('maps a project system to its case study', () => {
    expect(pageFor({ sec: 'projects', sys: 'heim' }, HREFS, '/es/', PROJECTS)).toEqual({
      url: '/es/projects/heim/',
    });
  });

  it('has no page for contact or systems without one', () => {
    expect(pageFor({ sec: 'contact' }, HREFS, '/en/', PROJECTS)).toBeNull();
    expect(pageFor({ sec: 'stack', sys: 'python' }, HREFS, '/en/', PROJECTS)).toBeNull();
    expect(pageFor({ sec: 'projects', sys: 'best RMSE 0.12' }, HREFS, '/en/', PROJECTS)).toBeNull();
  });
});
