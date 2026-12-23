// Where the reader window points: a section (a galaxy) and, optionally, one of its systems.
// The route lives in the URL hash (`#about`, `#projects/agent-harness`) so a window can be
// shared and the browser's Back closes it. Pure: no DOM, no three.
import type { SectionId } from '../../components/types';

export type Route = { sec: SectionId; sys?: string };

const SECTIONS: readonly SectionId[] = ['about', 'experience', 'projects', 'stack', 'contact'];

const isSection = (x: string): x is SectionId => (SECTIONS as readonly string[]).includes(x);

/** `#projects/agent-harness` → `{ sec: 'projects', sys: 'agent-harness' }`; null if it isn't a route. */
export function parseHash(hash: string): Route | null {
  const raw = hash.replace(/^#/, '');
  if (!raw) return null;
  const cut = raw.indexOf('/');
  const sec = cut < 0 ? raw : raw.slice(0, cut);
  if (!isSection(sec)) return null;
  if (cut < 0) return { sec };
  let sys: string;
  try {
    sys = decodeURIComponent(raw.slice(cut + 1));
  } catch {
    return null;
  }
  return sys ? { sec, sys } : { sec };
}

export function toHash(r: Route): string {
  return r.sys ? `#${r.sec}/${encodeURIComponent(r.sys)}` : `#${r.sec}`;
}

export function sameRoute(a: Route | null, b: Route | null): boolean {
  return !!a && !!b && a.sec === b.sec && (a.sys ?? '') === (b.sys ?? '');
}

/**
 * The route a link on the site stands for, so a link inside the reader window travels instead
 * of leaving the universe: `/en/about/#stack` → stack, `/en/projects/heim/` → that project.
 */
export function routeOfLink(
  pathname: string,
  hash: string,
  base: string,
  projects: readonly string[],
): Route | null {
  if (!pathname.startsWith(base)) return null;
  if (pathname === base) return parseHash(hash);
  const parts = pathname.slice(base.length).split('/').filter(Boolean);
  if (parts[0] === 'about' && parts.length === 1) {
    const anchor = hash.replace(/^#/, '');
    return { sec: anchor === 'stack' || anchor === 'experience' ? anchor : 'about' };
  }
  if (parts[0] === 'projects' && parts.length === 1) return { sec: 'projects' };
  if (parts[0] === 'projects' && parts.length === 2 && projects.includes(parts[1] as string))
    return { sec: 'projects', sys: parts[1] as string };
  return null;
}

/** The text page that holds a route's text, and the section of it that is the route's. */
export type Page = { url: string; anchor?: string };

/**
 * The page the reader window shows for a route, or null when the window builds its text from
 * the scene's own data (contact, and systems that have no page of their own).
 * `hrefs` are the sections' links (`/en/about/#stack`), `base` the locale's root (`/en/`),
 * `projects` the keys that have a case study.
 */
export function pageFor(
  r: Route,
  hrefs: Record<SectionId, string>,
  base: string,
  projects: readonly string[],
): Page | null {
  if (r.sec === 'about') return null;
  if (r.sys) {
    if (r.sec === 'projects' && projects.includes(r.sys))
      return { url: `${base}projects/${r.sys}/` };
    return null;
  }
  const href = hrefs[r.sec];
  if (!href?.startsWith('/')) return null;
  const [url = href, anchor] = href.split('#');
  return anchor ? { url, anchor } : { url };
}

/** The window a text page opens, as addresses: `to`, unless its anchor or `?tool=` names another. */
export type WindowMap = {
  to: string;
  anchors?: Record<string, string>;
  tools?: Record<string, string>;
};

/**
 * Where a text page (TextLayout.astro) sends whoever can see the universe. It is worked out at
 * build time: the script that reads it runs before first paint and can import nothing.
 */
export function windowMap(
  page: 'about' | 'projects' | { project: string },
  base: string,
  tools: readonly { id: string; label: string }[],
): WindowMap {
  const at = (r: Route) => base + toHash(r);
  if (page === 'about')
    return {
      to: at({ sec: 'about' }),
      anchors: { '#experience': at({ sec: 'experience' }), '#stack': at({ sec: 'stack' }) },
    };
  if (page === 'projects')
    return {
      to: at({ sec: 'projects' }),
      tools: Object.fromEntries(tools.map((t) => [t.id, at({ sec: 'stack', sys: t.label })])),
    };
  return { to: at({ sec: 'projects', sys: page.project }) };
}

/** The other way round: the text to read when a route's window cannot open (no WebGL). */
export function textUrlFor(
  r: Route,
  hrefs: Record<SectionId, string>,
  base: string,
  projects: readonly string[],
): string | null {
  const page = pageFor(r, hrefs, base, projects);
  if (page) return page.anchor ? `${page.url}#${page.anchor}` : page.url;
  const href = hrefs[r.sec];
  return href?.startsWith('/') ? href : null;
}

/** Where the visitor is or is going: a galaxy, by its place in the config (-1: the home), one of
 * its systems and the arm of the category that is open or has to be (-1: none). */
type Stop = { sec: number; sys?: string; arm: number };

/**
 * The next step from `at` towards `to`, the way a visitor would go: one level at a time, through
 * the system's category if it has one to open. `there`: nothing left to do.
 */
export function nextStep(at: Stop, to: Stop): 'galaxy' | 'category' | 'system' | 'back' | 'there' {
  if (at.sec < 0) return 'galaxy';
  if (at.sec !== to.sec) return 'back';
  if (at.sys) return at.sys === to.sys ? 'there' : 'back';
  if (!to.sys) return 'there';
  if (at.arm === to.arm) return 'system';
  return at.arm < 0 ? 'category' : 'back';
}
