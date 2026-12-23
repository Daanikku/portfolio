// The window over the scene: which route it shows, how the scene leads to it and what leaving it
// does. `#about`, `#projects/agent-harness`: the header links, shared URLs and the links inside a
// window all travel there as if by hand, and then open it.
import type { SectionId } from '../../components/types';
import type { View } from './camera';
import type { Config } from './config';
import type { Galaxies } from './galaxy';
import type { Point } from './home';
import type { Journey } from './journey';
import type { Logos } from './logos';
import { ease, lerp } from './math';
import type { Panels } from './panels';
import { landing, type Player } from './player';
import { createReader } from './reader';
import { pageFor, parseHash, type Route, routeOfLink, sameRoute, toHash } from './route';
import { AWAY, type HeroScreen } from './screen';
import type { SectionHead } from './section-head';
import type { StarSystem } from './system';
import { createViews, routeOfPlanet } from './views';

/** How long a galaxy takes from beside its panel to the screen's centre (s). */
const GLIDE = 0.45;

const inUrl = (r: Route | null) => sameRoute(parseHash(location.hash), r);
/** The URL forgets the route. Never Back: an earlier entry may be another route, and would travel
 * there. */
const forget = () => history.replaceState(null, '', location.pathname + location.search);

export type Windows = ReturnType<typeof createWindows>;

export function createWindows(
  root: HTMLElement,
  dialog: HTMLDialogElement,
  config: Config,
  o: {
    screen: HeroScreen;
    view: View;
    player: Player;
    galaxies: Galaxies;
    head: SectionHead;
    system: StarSystem;
    logos: Logos;
    panels: Panels;
    journey: Journey;
    /** The window has opened or closed: the scene may have to run, or not. */
    wake(): void;
  },
  reduce: boolean,
) {
  const { view, player, head, panels, journey, wake } = o;
  /** The route the window shows (its hash is in the URL while it is open). */
  let reading: Route | null = null;
  /** On its way up from a system whose window has closed. */
  let climbing = false;
  /** A galaxy is on its way to the screen's centre, for its window to open on it. */
  let gliding = false;
  /** What the pointer is over: a link's planet, and a point of the porthole. */
  let linked = '';
  let pointer: Point = AWAY;

  const pageOf = (r: Route) => pageFor(r, config.hrefs, config.base, config.projects);
  /** Where a link inside the window leads in the universe, if it does. */
  function routeOf(url: URL): Route | null {
    // a tool chip (`/projects/?tool=llms`) is that tool's system in the stack galaxy
    const tool = config.tools[url.searchParams.get('tool') ?? ''];
    return tool
      ? { sec: 'stack', sys: tool }
      : routeOfLink(url.pathname, url.hash, config.base, config.projects);
  }

  const reader = createReader(dialog, {
    onPoint(url) {
      linked = (url && routeOf(url)?.sys) || '';
    },
    onAim(e) {
      pointer = e ? o.screen.local(e) : AWAY;
    },
    onPick() {
      const { place } = journey;
      if (o.system.hot && place.lv !== 0) goTo(routeOfPlanet(place.galaxy.id, o.system.hot));
    },
    follow(url) {
      const r = routeOf(url);
      if (!r) return false;
      goTo(r);
      return true;
    },
    onClose(quiet) {
      const r = reading;
      reading = null;
      // the porthole held the galaxy: back to where it rests beside its panel. Not while the
      // scene is already on its way to its galaxy (`climb`) or to another route (a link inside
      // the window): `close` arrives a task after dialog.close(), and the trip has set its aim.
      // (a galaxy's own glide in is no trip: the window closed under it, so it goes back too)
      if (!player.moving || gliding) journey.centre(false);
      wake();
      if (quiet) return;
      // the visitor left: the URL forgets the route, and they end up in the galaxy
      if (inUrl(r)) forget();
      // the climb from a system hands the focus to its chip
      if (!r?.sys && journey.place.lv !== 0) panels.focusLink(journey.place.galaxy.i);
    },
    onLeave: () => climb(),
  });
  const viewFor = createViews(root, config, reader.copy, { ...o, pageOf, mobile: o.screen.mobile });

  /** A system is only seen through its window: once that closes, up to its galaxy. The window opens
   * just before the system lands, so the climb may have to wait for it. */
  function climb() {
    climbing = true;
    const go = () => {
      // already up, or another window opened meanwhile
      if (!climbing || journey.place.lv !== 2) return;
      if (player.moving) {
        setTimeout(go, 60);
        return;
      }
      climbing = false;
      journey.back();
    };
    go();
  }

  function open(r: Route) {
    reading = r;
    climbing = false;
    reader.open(viewFor(r));
    wake();
  }
  /** Opens the window on `r`, where the scene already is. `push`: a new history entry (Back
   * closes it); `replace`: the window moved on from a route that already had one. */
  function read(r: Route, mode: 'push' | 'replace' | 'none') {
    if (reader.isOpen && sameRoute(r, reading)) return;
    // a section's window glides in: it waits for whatever moves now (a category folding, an
    // earlier glide) rather than cut it short
    const { place } = journey;
    const galaxy = !r.sys && place.lv === 1 ? place.galaxy : null;
    if (galaxy && player.moving) {
      setTimeout(() => read(r, mode), 120);
      return;
    }
    if (mode !== 'none' && !inUrl(r)) {
      if (mode === 'push') history.pushState(null, '', toHash(r));
      else history.replaceState(null, '', toHash(r));
    }
    // built before the glide, so it costs no frame of it
    if (galaxy) head.build(galaxy);
    if (!galaxy || journey.centred) {
      open(r);
      return;
    }
    glideIn(() => {
      // the URL moved on while the galaxy glided (Back, another link): no window, back beside
      // its panel
      if (inUrl(r)) open(r);
      else journey.centre(false);
    });
  }

  /** A section's window opens in one move, like a system's: its galaxy glides from beside its
   * panel to the screen's centre, and the window opens through it just before it lands. */
  function glideIn(then: () => void) {
    const { rig, goal } = view;
    gliding = true;
    journey.centre(true);
    const from = { x: rig.ox, y: rig.oy };
    const to = { x: goal.ox, y: goal.oy };
    if (Math.hypot(to.x - from.x, to.y - from.y) < 2) {
      gliding = false;
      then();
      return;
    }
    const step = (p: number) => {
      rig.ox = lerp(from.x, to.x, ease(p));
      rig.oy = lerp(from.y, to.y, ease(p));
    };
    player.play(landing(step, GLIDE, then), GLIDE, 0, 1, () => {
      gliding = false;
    });
  }

  /** Between the topics of the about window: it folds, the camera flies over the galaxy straight
   * to the other system (or out to the whole galaxy), without a stop on the way, and the window
   * unfolds as it lands (dive.ts, `flightPose`; docs/mockups/cc-about-travel.html, C). */
  function fly(r: Route) {
    const { place } = journey;
    // the window opens just before its system lands; folding, it is on its way already
    if (!reader.isOpen || climbing || place.lv === 0) return;
    if (player.moving) {
      setTimeout(() => fly(r), 60);
      return;
    }
    // nothing moves: the window stays, and its text and its head change
    if (reduce) {
      journey.travel(r, () => read(r, 'replace'));
      return;
    }
    const to = place.galaxy.systems.find((x) => x.label === r.sys) ?? null;
    const arrive = () => {
      // the URL moved on during the flight (Back, another link): no window here
      if (inUrl(r)) open(r);
    };
    journey.fly(to, arrive, () => {
      if (reader.isOpen) return;
      journey.centre(false);
      // left for nowhere else: a system never rests without its window
      if (to && !parseHash(location.hash)) climb();
    });
    history.replaceState(null, '', toHash(r));
    reader.depart();
  }

  /** A link inside the window: travel on; the window's history entry now points there. */
  function goTo(r: Route) {
    if (r.sec === 'about' && reading?.sec === 'about') {
      fly(r);
      return;
    }
    reader.close(true);
    journey.travel(r, () => read(r, 'replace'));
  }

  for (const a of root.querySelectorAll<HTMLAnchorElement>('.cpanel .go[data-read]'))
    a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      read({ sec: a.dataset.read as SectionId }, 'push');
    });

  return {
    get isOpen() {
      return reader.isOpen;
    },
    get hasPort() {
      return reader.hasPort;
    },
    get port() {
      return reader.port;
    },
    get gliding() {
      return gliding;
    },
    get linked() {
      return linked;
    },
    /** Where the pointer is on the porthole. */
    get pointer() {
      return pointer;
    },
    read,
    prefetch(r: Route) {
      const page = pageOf(r);
      if (page) reader.prefetch(page.url);
    },
    /** A window on its way in never opens: the URL forgets it, as a visitor's close does, and the
     * galaxy goes back beside its panel. */
    callOff() {
      if (parseHash(location.hash)) forget();
      journey.centre(false);
    },
    /** Goes where the URL says. */
    fromHash() {
      const r = parseHash(location.hash);
      const { isOpen } = reader;
      if (r && isOpen && sameRoute(r, reading)) return;
      reader.close(true);
      if (r) journey.travel(r, () => read(r, 'none'));
      // the browser's Back leaves the window the way its own button does
      else if (isOpen) climb();
    },
  };
}
