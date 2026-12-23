// What the reader window shows for each route: its crumb, its head and its text, which is a page to
// fetch or is built here from the scene's own data (about, contact, and systems without a page).
import type { SectionId } from '../../components/types';
import type { Config } from './config';
import type { Galaxies } from './galaxy';
import type { Orbit } from './layout';
import type { Logos } from './logos';
import type { Panels } from './panels';
import type { ReaderCopy, ReaderView } from './reader';
import { type Page, type Route, toHash } from './route';
import type { StarSystem } from './system';

/** Where a planet leads: a project and a tool have a galaxy of their own. */
export const routeOfPlanet = (sec: SectionId, { kind, label }: Orbit): Route => ({
  sec: kind === 'project' ? 'projects' : kind === 'tool' ? 'stack' : sec,
  sys: label,
});

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text: string, cls?: string) {
  const n = document.createElement(tag);
  n.textContent = text;
  if (cls) n.className = cls;
  return n;
}

export function createViews(
  root: HTMLElement,
  config: Config,
  copy: ReaderCopy,
  o: {
    galaxies: Galaxies;
    system: StarSystem;
    logos: Logos;
    panels: Panels;
    pageOf(r: Route): Page | null;
    mobile(): boolean;
  },
) {
  const { logos, panels } = o;

  /** The about window's text, one element for all its routes so that its columns shrink and grow
   * in place: with a topic open they are the way to the others, and its own leads back. */
  let about: HTMLElement | null = null;
  function aboutText(topic?: string): HTMLElement | null {
    const template = root.querySelector<HTMLTemplateElement>('[data-about-reader]');
    about ??= (template?.content.firstElementChild?.cloneNode(true) as HTMLElement) ?? null;
    if (!about) return null;
    about.classList.toggle('all', !topic);
    for (const a of about.querySelectorAll<HTMLAnchorElement>('[data-about-topic]')) {
      const label = a.dataset.aboutTopic ?? '';
      const open = label === topic;
      a.href = toHash(open ? { sec: 'about' } : { sec: 'about', sys: label });
      if (open) {
        a.setAttribute('aria-current', 'page');
        a.setAttribute('aria-label', `${label}, ${about.dataset.overview}`);
      } else {
        a.removeAttribute('aria-current');
        a.removeAttribute('aria-label');
      }
    }
    for (const section of about.querySelectorAll<HTMLElement>('[data-topic]'))
      section.hidden = section.dataset.topic !== topic;
    return about;
  }

  /** A section without a page (contact): its panel's own content, without its navigation. */
  function panelText(i: number, name: string): Node[] {
    const box = el('div', '', 'rsys');
    box.append(el('p', name, 'k'));
    for (const n of panels.of(i).children) {
      if (n.matches('[data-back], p.sys')) continue;
      const c = n.cloneNode(true) as HTMLElement;
      c.removeAttribute('id');
      box.append(c);
    }
    return [box];
  }

  /** A system without a page: what orbits it, each a link to its own system. */
  function systemText(i: number, r: Route & { sys: string }, kicker: string): Node[] {
    const box = el('div', '', 'rsys');
    box.append(el('p', kicker, 'k'), el('h2', r.sys));
    const galaxy = o.galaxies.of(i);
    const sys = galaxy.systems.find((x) => x.label === r.sys);
    const orbit = sys ? o.system.orbitOf(galaxy, sys) : [];
    if (orbit.length) {
      const ul = el('ul', '', 'rows');
      for (const planet of orbit) {
        const li = document.createElement('li');
        const a = el('a', planet.label);
        logos.lead(a, planet.label);
        a.href = toHash(routeOfPlanet(r.sec, planet));
        li.append(a, el('span', config.copy.kinds[planet.kind]));
        ul.append(li);
      }
      box.append(el('p', copy.orbit, 'k'), ul);
    }
    const go = el('a', config.copy.go[r.sec], 'go');
    go.href = toHash({ sec: r.sec });
    box.append(go);
    return [box];
  }

  return function viewFor(r: Route): ReaderView {
    const i = config.sections.indexOf(r.sec);
    const name = config.names[i] ?? r.sec;
    const role = r.sec === 'experience' && r.sys ? config.roles[r.sys] : undefined;
    const crumb = [copy.universe, name.toLowerCase(), ...(r.sys ? [role?.role ?? r.sys] : [])];
    const title = r.sys ?? name;
    const kind = r.sec === 'projects' ? 'project' : r.sec === 'stack' ? 'tool' : 'item';
    // every window opens its head onto its system or its galaxy (the frame loop keeps it in view)
    // a galaxy's disc is too faint for a badge: its bullet stands in once the porthole closes
    const port = r.sys
      ? {
          kicker: `${name} · ${role?.kind ?? config.copy.kinds[kind]}`,
          title: role?.role,
          org: role?.org,
          years: role?.years,
          system: true,
          logo: logos.mark(r.sys),
        }
      : { kicker: config.heads[r.sec], mark: config.marks[i] };
    const view: ReaderView = { crumb, title, port };
    if (r.sec === 'about') {
      const text = aboutText(r.sys);
      // the summaries are in the text: the head says what the site's owner does, where it fits
      if (!r.sys && !o.mobile()) view.port = { ...port, kicker: config.aboutRole };
      if (text) return { ...view, nodes: [text] };
    }
    const page = o.pageOf(r);
    if (page) return { ...view, page };
    if (!r.sys) return { ...view, nodes: panelText(i, name) };
    // the head is hidden from screen readers: they get its words here
    const kicker = [port.kicker, role?.years].filter(Boolean).join(' · ');
    return { ...view, nodes: systemText(i, { ...r, sys: r.sys }, kicker) };
  };
}
