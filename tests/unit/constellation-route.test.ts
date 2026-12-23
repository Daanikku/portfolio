import { describe, expect, it } from 'vitest';
import type { SectionId } from '../../src/components/types';
import {
  nextStep,
  pageFor,
  parseHash,
  type Route,
  routeOfLink,
  sameRoute,
  textUrlFor,
  toHash,
  windowMap,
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
  it('maps sections to their text page and anchor', () => {
    expect(pageFor({ sec: 'about' }, HREFS, '/en/', PROJECTS)).toBeNull();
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

describe('windowMap', () => {
  const tools = [{ id: 'cs', label: 'c#' }];

  it('sends each text page to its window', () => {
    expect(windowMap('about', '/en/', tools)).toEqual({
      to: '/en/#about',
      anchors: { '#experience': '/en/#experience', '#stack': '/en/#stack' },
    });
    expect(windowMap('projects', '/en/', tools)).toEqual({
      to: '/en/#projects',
      tools: { cs: '/en/#stack/c%23' },
    });
    expect(windowMap({ project: 'heim' }, '/es/', tools)).toEqual({ to: '/es/#projects/heim' });
  });
});

describe('textUrlFor', () => {
  const at = (r: Route) => textUrlFor(r, HREFS, '/en/', PROJECTS);

  it('gives the text behind a route', () => {
    expect(at({ sec: 'about', sys: 'my profile' })).toBe('/en/about/');
    expect(at({ sec: 'experience' })).toBe('/en/about/#experience');
    expect(at({ sec: 'stack', sys: 'python' })).toBe('/en/about/#stack');
    expect(at({ sec: 'projects', sys: 'heim' })).toBe('/en/projects/heim/');
    expect(at({ sec: 'contact' })).toBeNull();
  });
});

describe('nextStep', () => {
  const home = { sec: -1, arm: -1 };
  const galaxy = { sec: 2, arm: -1 };
  const system = { sec: 2, sys: 'llms', arm: 1 };

  it('goes into a galaxy, its category and the system, one at a time', () => {
    expect(nextStep(home, system)).toBe('galaxy');
    expect(nextStep(galaxy, system)).toBe('category');
    expect(nextStep({ ...galaxy, arm: 1 }, system)).toBe('system');
    expect(nextStep(system, system)).toBe('there');
  });
  it('goes straight to a system without a category to open', () => {
    expect(nextStep(galaxy, { sec: 2, sys: 'llms', arm: -1 })).toBe('system');
  });
  it('closes what is open on the way to anywhere else', () => {
    expect(nextStep({ ...galaxy, arm: 0 }, system)).toBe('back');
    expect(nextStep({ ...galaxy, arm: 0 }, { ...system, arm: -1 })).toBe('back');
    expect(nextStep({ sec: 2, sys: 'mcp', arm: 1 }, system)).toBe('back');
    expect(nextStep(system, galaxy)).toBe('back');
    expect(nextStep(system, { sec: 0, arm: -1 })).toBe('back');
    expect(nextStep({ ...galaxy, arm: 0 }, { sec: 0, arm: -1 })).toBe('back');
  });
  it('is there once in the galaxy, whatever category it shows', () => {
    expect(nextStep(galaxy, galaxy)).toBe('there');
    expect(nextStep({ ...galaxy, arm: 3 }, galaxy)).toBe('there');
  });
});
