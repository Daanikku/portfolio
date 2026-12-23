// Where the visitor is, and how they get elsewhere one level at a time: from the universe to a
// galaxy, through a crowded one's categories to a system, and back. How each trip looks is in
// trips.ts and flight.ts; the windows it leads to, in windows.ts.
import type { View } from './camera';
import type { Config } from './config';
import { CLIMB, DIVE, type Dive } from './dive';
import { type createFlight, diveInto } from './flight';
import type { Galaxies, Galaxy, System } from './galaxy';
import type { Home } from './home';
import type { HomeTurn } from './home-turn';
import type { Kit } from './kit';
import { ease, tanOf } from './math';
import type { Names } from './names';
import type { Panels } from './panels';
import { landing, type Player } from './player';
import { GAL_FOV } from './port';
import { nextStep, type Route } from './route';
import type { HeroScreen } from './screen';
import type { SectionHead } from './section-head';
import type { StarSystem } from './system';
import type { Tags } from './tags';
import type { Trips } from './trips';

/** `arm`: the open category of a crowded galaxy, -1 while its categories show. `trip`: the one
 * that led to the system; leaving it goes back the same way. */
export type Place =
  | { lv: 0 }
  | { lv: 1; galaxy: Galaxy; arm: number }
  | { lv: 2; galaxy: Galaxy; arm: number; sys: System; trip: Dive };
type InGalaxy = Extract<Place, { lv: 1 }>;
type InSystem = Extract<Place, { lv: 2 }>;

export type Journey = ReturnType<typeof createJourney>;

export function createJourney(
  hero: HTMLElement,
  config: Pick<Config, 'sections' | 'names'>,
  o: {
    clock: Kit['shared']['uTime'];
    screen: HeroScreen;
    view: View;
    player: Player;
    turn: HomeTurn;
    names: Names;
    galaxies: Galaxies;
    head: SectionHead;
    system: StarSystem;
    tags: Tags;
    panels: Panels;
    trips: Trips;
    flight(galaxy: Galaxy, from: System | null, to: System | null): ReturnType<typeof createFlight>;
    /** How far the home's camera stands. */
    homeR(): number;
  },
  on: {
    /** It sets off for a route. */
    leaving(r: Route): void;
    /** The system that the visitor picked is about to land. */
    landing(r: Route): void;
  },
) {
  const { screen, view, player, galaxies, head, system, tags, panels, trips } = o;
  const { rig, goal, camera } = view;
  const ids = config.sections;
  let place: Place = { lv: 0 };
  /** What the reader window opens on is at the screen's centre: a system always, a galaxy while
   * its window is open (otherwise it is beside its panel). */
  let centred = false;
  /** Where the home's camera was left. */
  let left = { th: 0, ph: 0, r: 0 };

  /** Sends the camera to rest: beside the galaxy's panel, or on the screen's centre for the reader
   * window. What is playing has the distance in its own hands. */
  function aim() {
    hero.dataset.land = place.lv !== 0 && centred ? 'centre' : 'panel';
    if (place.lv === 0) [goal.ox, goal.oy] = [0, screen.homeOffset];
    else [goal.ox, goal.oy] = centred ? screen.centre : screen.besidePanel;
    if (!player.moving) goal.r = place.lv === 0 ? o.homeR() : view.rest(place.lv);
  }
  /** The open category, everywhere but the scene. */
  function showCategory({ galaxy, arm }: InGalaxy) {
    const name = galaxy.arms[arm]?.name ?? '';
    hero.dataset.arm = name;
    panels.showCategory(galaxy.i, name);
    tags.open(galaxy, arm);
  }
  /** Names what there is at this level. */
  function nameLevel() {
    tags.clear();
    if (place.lv === 2) tags.namePlanets(system.planets);
    if (place.lv !== 1) return;
    screen.measureStage();
    tags.nameGalaxy(config.names[place.galaxy.i] ?? place.galaxy.id, place.galaxy);
    showCategory(place);
  }

  /** `then` runs once the galaxy's panel is open: the reader window, on a route's way in. */
  function enterGalaxy(i: number, then?: () => void) {
    if (player.moving || i < 0 || place.lv === 2) return;
    if (place.lv === 1) {
      // another galaxy from inside one: go home first, then jump
      if (place.galaxy.i !== i) back(() => enterGalaxy(i, then));
      return;
    }
    const sec = ids[i];
    if (sec) on.leaving({ sec });
    screen.touched();
    o.names.letGo();
    o.turn.take();
    left = { th: rig.th, ph: rig.ph, r: rig.r };
    head.clear();
    // it goes on turning from where the small one is
    const galaxy = galaxies.open(i, o.clock.value);
    place = { lv: 1, galaxy, arm: -1 };
    // the window is not open yet; the camera settles where the galaxy rests during the jump
    centred = false;
    aim();
    tags.unfold(0);
    nameLevel();
    player.play(trips.warp(galaxy, left), 1.5, 0, 1, () => {
      aim();
      panels.open(i);
      then?.();
    });
  }
  function leaveGalaxy({ galaxy }: InGalaxy, then?: () => void) {
    panels.close(galaxy.i);
    place = { lv: 0 };
    nameLevel();
    player.play(trips.warp(galaxy, left), 1.3, 1, 0, () => {
      aim();
      o.names.focus(galaxy.i);
      panels.hide(galaxy.i);
      then?.();
    });
  }

  /** `open` runs just before it lands. Picked by the visitor, a system opens straight into the
   * reader window: it has no other view, and leaving the window climbs back to its galaxy. */
  function enterSystem(sys: System, open?: () => void) {
    if (player.moving || place.lv !== 1) return;
    const { galaxy, arm } = place;
    const route: Route = { sec: galaxy.id, sys: sys.label };
    on.leaving(route);
    panels.close(galaxy.i);
    // from its window's head: back to the galaxy's own lens, and as far away as keeps its size
    if (camera.fov !== GAL_FOV) {
      rig.r *= view.lens() / tanOf(GAL_FOV);
      camera.fov = GAL_FOV;
      // the dive goes through the level's own galaxy: two at once would halve its frames
      head.drop();
    }
    const trip = diveInto(sys.pos, { th: rig.th, ph: rig.ph, r: rig.r }, view.rest(2));
    system.build(galaxy, sys, trip.to.th);
    place = { lv: 2, galaxy, arm, sys, trip };
    centred = true;
    aim();
    nameLevel();
    const step = trips.dive(galaxy, sys.a, trip);
    player.play(landing(step, DIVE, open ?? (() => on.landing(route))), DIVE, 0, 1, () => {
      trips.end(galaxy);
      panels.hide(galaxy.i);
      aim();
    });
  }
  function leaveSystem({ galaxy, arm, sys, trip }: InSystem, then?: () => void) {
    centred = false;
    place = { lv: 1, galaxy, arm };
    aim();
    nameLevel();
    player.play(trips.climb(galaxy, sys.a, trip), CLIMB, 1, 0, () => {
      trips.end(galaxy);
      system.group.visible = false;
      aim();
      panels.open(galaxy.i);
      // a category's only system was entered from its category's chip
      if (galaxy.onlyOf(sys.a)) tags.focusCategory(sys.a);
      else tags.focusSystem(sys.label);
      then?.();
    });
  }

  /** A category ⇄ its systems, inside the galaxy: no camera move, only the arms and chips. */
  const unfold = (galaxy: Galaxy) => (p: number) => {
    tags.unfold(p);
    galaxy.stars.material.uniforms.uArmDim.value = ease(p);
  };
  function enterCategory(a: number, then?: () => void) {
    if (player.moving || place.lv !== 1 || place.arm === a) return;
    const { galaxy } = place;
    if (!galaxy.categoryOf({ a })) return;
    screen.touched();
    const only = galaxy.onlyOf(a);
    if (only) {
      enterSystem(only, then);
      return;
    }
    place = { lv: 1, galaxy, arm: a };
    galaxy.stars.material.uniforms.uArmSel.value = a;
    showCategory(place);
    player.play(unfold(galaxy), 0.7, 0, 1, () => {
      tags.focusFirst(a);
      then?.();
    });
  }
  function leaveCategory({ galaxy, arm }: InGalaxy, then?: () => void) {
    player.play(unfold(galaxy), 0.5, 1, 0, () => {
      place = { lv: 1, galaxy, arm: -1 };
      showCategory(place);
      tags.focusCategory(arm);
      then?.();
    });
  }

  /** One level up, or out of the open category. */
  function back(then?: () => void) {
    if (player.moving || place.lv === 0) return;
    if (place.lv === 2) leaveSystem(place, then);
    else if (place.arm >= 0) leaveCategory(place, then);
    else leaveGalaxy(place, then);
  }

  /** From wherever the scene is to `r`'s galaxy (and system), the way a visitor would. */
  function travel(r: Route, then: () => void) {
    if (player.moving) {
      setTimeout(() => travel(r, then), 120);
      return;
    }
    on.leaving(r);
    const i = ids.indexOf(r.sec);
    const here = place.lv === 0 ? undefined : place.galaxy;
    // a system the galaxy does not have: as far as the galaxy
    const sys = here?.i === i ? here.systems.find((x) => x.label === r.sys) : undefined;
    // a system on its own, or the only one of its category, needs every category closed
    const inside = sys && here?.categoryOf(sys) && !here.onlyOf(sys.a);
    const to = { sec: i, sys: sys?.label, arm: inside ? sys.a : -1 };
    const at = {
      sec: here?.i ?? -1,
      sys: place.lv === 2 ? place.sys.label : undefined,
      arm: place.lv === 0 ? -1 : place.arm,
    };
    const again = () => travel(r, then);
    const step = nextStep(at, to);
    if (step === 'galaxy') enterGalaxy(i, again);
    else if (step === 'category') enterCategory(to.arm, again);
    else if (step === 'back') back(again);
    else if (step === 'system' && sys) enterSystem(sys, then);
    else then();
  }

  return {
    get place(): Place {
      return place;
    },
    get centred() {
      return centred;
    },
    /** The home's azimuth: the camera's, or where it was left. */
    get homeTh() {
      return place.lv === 0 ? rig.th : left.th;
    },
    aim,
    /** Moves a galaxy between the screen's centre and its place beside its panel. */
    centre(is: boolean) {
      centred = is;
      aim();
    },
    /** The home has another composition (a phone turned on its side): it starts from its own
     * resting view. */
    settle({ cam: { th, ph }, view: { r } }: Home) {
      left = { th, ph, r };
      if (place.lv === 0 && !player.moving) Object.assign(rig, { th, ph, vt: 0, vp: 0 });
    },
    enterGalaxy,
    enterCategory,
    enterSystem,
    back,
    travel,
    /** Straight to another system of the same galaxy, or out over all of it (`to` null), without a
     * stop on the way. `open` runs just before it lands, and `then` once it has. */
    fly(to: System | null, open: () => void, then: () => void) {
      if (place.lv === 0) return;
      const { galaxy } = place;
      if (!to) head.build(galaxy);
      const flight = o.flight(galaxy, place.lv === 2 ? place.sys : null, to);
      const { trip, secs } = flight;
      place = to && trip ? { lv: 2, galaxy, arm: -1, sys: to, trip } : { lv: 1, galaxy, arm: -1 };
      centred = true;
      panels.close(galaxy.i);
      aim();
      nameLevel();
      trips.show(place.lv);
      flight.name(tags.layer);
      player.play(landing(flight.step, secs, open), secs, 0, 1, () => {
        flight.end();
        if (to) panels.hide(galaxy.i);
        else panels.open(galaxy.i);
        then();
      });
    },
  };
}
