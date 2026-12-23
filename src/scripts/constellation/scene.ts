// The hero's universe (three.js), ported from docs/mockups/i-universe.html.
// Three levels: the universe (one galaxy per section around the name), a galaxy (its arms and
// star systems) and a star system (what orbits it). Universe → galaxy is a warp jump; galaxy →
// system is a dive through its stars (dive.ts). The orchestrator's run sends light along the
// filaments to every galaxy. The HTML labels are the navigation; the panels hold the content.
//
// This file puts the pieces together and draws each frame, in an order they depend on: the camera
// first, then what is placed by where it stands, then the texts, then the stars that dim by them.
import * as THREE from 'three';
import { createView, TILT } from './camera';
import type { Config } from './config';
import { createFlight } from './flight';
import { createGalaxies, DET_R } from './galaxy';
import { settleHome } from './home';
import { createHomeTurn } from './home-turn';
import { createInput } from './input';
import { createJourney } from './journey';
import { createKit } from './kit';
import type { Box } from './layout';
import { createLights } from './lights';
import { createLogos } from './logos';
import { clamp, softly } from './math';
import { createNames } from './names';
import { createPanels } from './panels';
import { createPlayer } from './player';
import { BADGE_R, FOV, framePort, GAL_FOV, GAL_PH, HEAD_PH, PORT_PH } from './port';
import type { Porthole } from './reader';
import { planRun, scheduleRun } from './run';
import { createScreen } from './screen';
import { createSectionHead } from './section-head';
import { createSystem, type Planet, SUN_R } from './system';
import { createTags } from './tags';
import { createTrips } from './trips';
import { createUniverse } from './universe';
import { createWindows } from './windows';

export type Constellation = { run(): void };

export function startConstellation(root: HTMLElement, config: Config): Constellation {
  const hero = (root.closest('.hero') as HTMLElement | null) ?? root;
  const $ = <T extends Element>(sel: string) => root.querySelector(sel) as T;
  const canvas = $<HTMLCanvasElement>('canvas');
  const core = $<HTMLButtonElement>('[data-core]');
  const coreBox = $<HTMLElement>('[data-core-box]');
  const homeView = $<HTMLButtonElement>('[data-home-view]');
  const dialog = $<HTMLDialogElement>('[data-reader]');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ids = config.sections;
  const labels = ids.map((id) => $<HTMLAnchorElement>(`a.lbl[data-c="${id}"]`));

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const screen = createScreen(hero, coreBox, labels);
  const kit = createKit(renderer.getPixelRatio(), screen.mobile());
  renderer.setClearColor(new THREE.Color(kit.colors.bg), 1);
  const { shared } = kit;

  // ---------------------------------------------------------------- what there is
  const view = createView(screen, shared);
  const { rig, goal, camera } = view;
  const player = createPlayer(reduce);
  // stands until the first resize knows the screen
  const opening = settleHome(ids, { w: 1440, h: 900 }, { top: 66, bottom: 827 }, 0);
  const universe = createUniverse(config, kit, scene, opening, reduce);
  const turn = createHomeTurn(rig, opening.cam, reduce);
  const lights = createLights(ids.length, reduce);
  const names = createNames(labels, coreBox, { screen, view, universe }, reduce);
  const galaxies = createGalaxies(config, kit, scene);
  const logos = createLogos(config, kit.colors);
  const system = createSystem(config, kit, logos, scene, reduce);
  const panels = createPanels(ids, config.copy.cats);
  const head = createSectionHead(dialog, kit, { screen, view, galaxies }, reduce);
  const tags = createTags(
    $<HTMLElement>('[data-layer]'),
    { screen, view, logos },
    { category: (a) => journey.enterCategory(a), system: (s) => journey.enterSystem(s) },
    reduce,
  );

  // ---------------------------------------------------------------- how it moves
  const homeR = () => universe.distance(rig.th, rig.ph, screen.labels) * turn.zoom;
  const parts = { scene, screen, view, player, turn, universe, names, galaxies, system, logos };
  const trips = createTrips(hero, $<HTMLElement>('[data-flash]'), kit, parts);
  const journey = createJourney(
    hero,
    config,
    {
      ...parts,
      clock: shared.uTime,
      head,
      tags,
      panels,
      trips,
      flight: (galaxy, from, to) => createFlight(kit, { ...parts, trips }, { galaxy, from, to }),
      homeR,
    },
    { leaving: (r) => windows.prefetch(r), landing: (r) => windows.read(r, 'push') },
  );
  const windows = createWindows(
    root,
    dialog,
    config,
    { ...parts, head, panels, journey, wake },
    reduce,
  );
  const input = createInput(canvas, labels, config, { ...parts, tags, journey, windows });
  for (const b of root.querySelectorAll('[data-back]'))
    b.addEventListener('click', () => journey.back());
  homeView.addEventListener('click', turn.goHome);

  // ---------------------------------------------------------------- the run
  let cancel = () => {};
  function run() {
    cancel();
    lights.start();
    root.dataset.state = 'running';
    for (const l of labels) l.removeAttribute('data-done');
    cancel = scheduleRun(
      planRun(ids),
      (e) => {
        if (e.kind === 'done') {
          root.dataset.state = 'done';
          return;
        }
        const i = ids.indexOf(e.id);
        if (e.kind === 'dispatch') lights.send(i, e.ms / 1000);
        else {
          lights.arrive(i);
          labels[i]?.setAttribute('data-done', '');
        }
      },
      { instant: reduce },
    );
  }
  let coreHot = false;
  for (const type of ['mouseenter', 'mouseleave', 'focus', 'blur'])
    core.addEventListener(type, () => {
      coreHot = type === 'mouseenter' || type === 'focus';
      if (type === 'mouseenter') screen.touched();
    });
  core.addEventListener('click', run);

  // ---------------------------------------------------------------- its size
  /** Puts the galaxies round the name, in the sky the header and the dock leave free. */
  function settlePlaces() {
    const { shape } = universe.home;
    const { w, h, sky } = screen;
    const home = settleHome(ids, { w, h }, { ...sky }, screen.homeOffset);
    universe.settle(home);
    const fresh = home.shape !== shape || !rig.r;
    turn.settle(home.cam, fresh);
    if (fresh) journey.settle(home);
    universe.place(journey.homeTh);
    names.remeasure();
  }
  function resize() {
    screen.resize();
    renderer.setSize(screen.w, screen.h, false);
    renderer.getDrawingBufferSize(shared.uRes.value);
    view.resize();
    settlePlaces();
    journey.aim();
    // the opening comes in from far away
    if (!rig.r) rig.r = goal.r * (reduce ? 1 : 2.5);
    // where the page has nothing to scroll, a finger turns the universe up and down too
    for (const el of [canvas, ...labels]) el.style.touchAction = screen.scrolls ? '' : 'none';
  }
  screen.watch(() => {
    screen.measure();
    settlePlaces();
    if (journey.place.lv === 0) [goal.ox, goal.oy] = [0, screen.homeOffset];
  });

  // ---------------------------------------------------------------- whether it runs
  let visible = true;
  let onScreen = true;
  let raf = 0;
  let t0 = performance.now();
  // the reader window holds the universe still behind it (one dimmed frame, no GPU work), but
  // a system's window keeps its system alive in the porthole
  const running = () => visible && onScreen && (!windows.isOpen || windows.hasPort);
  function wake() {
    const active = running();
    hero.dataset.running = String(active);
    if (active && !raf) {
      t0 = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }
  new IntersectionObserver(([entry]) => {
    onScreen = !!entry?.isIntersecting;
    wake();
  }).observe(hero);
  document.addEventListener('visibilitychange', () => {
    visible = document.visibilityState === 'visible';
    wake();
  });

  // ---------------------------------------------------------------- the frame
  const soft = softly(reduce);

  /** Aims the camera at what the window's porthole shows. */
  function aimThrough(port: Porthole) {
    const { place, centred } = journey;
    const { left, top } = hero.getBoundingClientRect();
    const subject =
      place.lv === 1
        ? { galaxy: true, R: DET_R, badge: BADGE_R, rest: view.rest(1) }
        : { galaxy: false, R: SUN_R, badge: system.badge, rest: view.rest(2) };
    const on = { w: screen.w, h: screen.h, left, top, middle: innerWidth / 2 };
    Object.assign(goal, framePort(port, subject, on, centred));
    // the ride is one move with the window's: the camera keeps to it, not after it
    if (!centred || port.ride === 1) return;
    const { fov, ...at } = goal;
    camera.fov = fov;
    Object.assign(rig, at);
  }

  /** Turns a galaxy or a system: a flick that dies away, and then what its window or its own slow
   * drift asks for. */
  function drift(lv: 1 | 2, port: Porthole | null, dt: number) {
    rig.th += rig.vt;
    rig.ph = clamp(rig.ph + rig.vp, ...TILT);
    rig.vt *= 0.94;
    rig.vp *= 0.94;
    if (port && lv === 2) {
      // back to the side the porthole sees the system from
      const off = system.facing - rig.th;
      rig.th += Math.atan2(Math.sin(off), Math.cos(off)) * soft(0.01, dt);
      rig.ph += (PORT_PH - rig.ph) * soft(0.01, dt);
    } else if (port) {
      // the head's camera holds still: only the galaxy turns
      rig.vt = rig.vp = 0;
      rig.ph += (HEAD_PH - rig.ph) * soft(0.002, dt);
    } else if (head.mix > 0 && lv === 1) rig.ph += (GAL_PH - rig.ph) * soft(0.01, dt);
    else if (!reduce && Math.abs(rig.vt) < 0.0004) rig.th += dt * (lv === 1 ? 0.012 : 0.03);
  }

  /** Moves the camera: what is playing has it, and otherwise it eases to its goal. */
  function moveCamera(port: Porthole | null, dt: number, raw: number) {
    const { lv } = journey.place;
    if (player.moving) {
      const done = player.tick(raw);
      if (done) {
        goal.r = rig.r;
        done();
        journey.aim();
      }
    } else {
      if (lv === 0) {
        turn.tick(dt, { held: names.hover > -1, dragging: input.dragging });
        goal.r = homeR();
      } else if (!input.dragging) drift(lv, port, dt);
      // the porthole follows the reader's scroll, so the camera follows it closely
      const far = rig.r > (lv === 0 ? universe.home.view.r * 1.8 : 300) && !port;
      rig.r += (goal.r - rig.r) * soft(port ? 0.0004 : 0.025, dt) * (far ? 0.55 : 1);
      if (lv === 1 && !reduce) galaxies.turn(dt);
    }
    const k = soft(port ? 0.0004 : 0.03, dt);
    // the jumps and the dive set their own lens
    if (!player.moving) camera.fov += (goal.fov - camera.fov) * k;
    rig.ox += (goal.ox - rig.ox) * k;
    rig.oy += (goal.oy - rig.oy) * k;
    view.place();
  }

  /** The way back to the opening view; it stands in for the hint while the view is another. */
  function showHomeView() {
    const away = journey.place.lv === 0 && !player.moving && turn.isAway;
    if (homeView.hidden !== away) return;
    if (!away && document.activeElement === homeView) core.focus({ preventScroll: true });
    homeView.hidden = !away;
  }

  /** The planet pointed at: by its link in the window, else the nearest one to the pointer. */
  function pointedPlanet(port: Porthole | null): Planet | null {
    if (journey.place.lv !== 2 || player.moving || (port && port.k > 0.1)) return null;
    const named = port && system.planets.find((p) => p.label === windows.linked);
    if (named) return named;
    if (port) return system.planetAt(windows.pointer, view);
    return input.dragging ? null : system.planetAt(input.pointer, view);
  }

  /** Tells the stars which texts show and where, so the ones next to them dim. */
  function hush() {
    // the home's have room round them already; on a phone, a disc has none to spare
    const home = trips.shown === 0;
    const [padX, padY] = !home ? [16, 13] : screen.w < 600 ? [0, -4] : [9, 7];
    const inHead = head.mix > 0.5 && windows.hasPort;
    const boxes: readonly Box[] = home ? names.boxes : inHead ? head.boxes : tags.boxes;
    const px = shared.uPx.value;
    shared.uQuiet.value.forEach((q, i) => {
      const b = boxes[i];
      if (!b) q.set(0, 0, 0, 0);
      else {
        const [x, y] = [b.x + b.w / 2, screen.h - b.y - b.h / 2];
        q.set(x, y, b.w / 2 + padX, b.h / 2 + padY).multiplyScalar(px);
      }
    });
  }

  function frame(now: number) {
    raf = 0;
    const raw = (now - t0) / 1000;
    const dt = Math.min(raw, 0.05);
    t0 = now;
    if (!reduce) shared.uTime.value += dt;
    const time = shared.uTime.value;
    // the jumps play clean: the name and the overlay text step aside until the camera lands
    hero.classList.toggle('is-moving', player.moving);

    const port = journey.place.lv !== 0 && !player.moving ? windows.port : null;
    const inSystem = !!port && journey.place.lv === 2;
    goal.fov = journey.place.lv === 2 ? FOV : GAL_FOV;
    if (port) aimThrough(port);
    moveCamera(port, dt, raw);

    // a trip may have landed, or set off, while the camera moved
    const { place, centred } = journey;
    const { moving } = player;
    const { pointer } = input;
    head.tick({
      port: inSystem ? null : port,
      dt,
      raw,
      pointer: windows.pointer,
      centred,
      resting: place.lv === 1 && !moving,
    });
    lights.tick(dt);
    universe.tick({ dt, time, th: rig.th, hover: names.hover, coreHot, lights });
    names.tick({
      dt,
      time,
      warp: shared.uWarp.value,
      live: place.lv === 0 && !moving && !input.turning,
      pointer,
      shown: trips.shown === 0,
    });
    showHomeView();
    if (place.lv !== 0 && galaxies.group.visible) {
      const { uTime, uReveal } = place.galaxy.stars.material.uniforms;
      uTime.value = galaxies.time;
      if (place.lv === 1 && player.forward) galaxies.follow(place.galaxy);
      tags.tick({
        dt,
        galaxy: place.galaxy,
        arm: place.arm,
        time: galaxies.time,
        reveal: uReveal.value,
        aside: trips.aside,
        head: head.mix,
        covered: place.lv === 1 && windows.isOpen,
        moving,
        pointer: place.lv === 1 && !moving && !input.dragging ? pointer : null,
      });
    }
    hush();
    if (system.group.visible) {
      const k = inSystem ? port.k : 0;
      system.tick({ dt, k, th: rig.th, point: () => pointedPlanet(port) });
      dialog.classList.toggle('aimed', !!system.hot);
      tags.tickPlanets(system);
    }
    const onStar = names.hover > -1 || tags.picked.sys || tags.picked.cat;
    canvas.style.cursor = input.dragging ? 'grabbing' : onStar ? 'pointer' : 'grab';

    const r = rig.r.toFixed(0);
    if (root.dataset.r !== r) root.dataset.r = r;
    // Expose the links only after their first projection, so early clicks hit the right target.
    if (!hero.hasAttribute('data-ready')) hero.dataset.ready = 'true';
    renderer.render(scene, camera);
    if (running()) raf = requestAnimationFrame(frame);
  }

  new ResizeObserver(resize).observe(hero);
  resize();
  rig.oy = goal.oy;
  trips.show(0);
  wake();
  run();
  window.addEventListener('hashchange', windows.fromHash);
  windows.fromHash();
  return { run };
}
