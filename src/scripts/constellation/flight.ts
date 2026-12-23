// How a flight between two topics of the about window looks: out of one system, over the galaxy
// and into the other, or between one and the whole galaxy (dive.ts, `flightPose`;
// docs/mockups/cc-about-travel.html, C).
import * as THREE from 'three';
import type { View } from './camera';
import {
  courseAt,
  type Dive,
  diveTo,
  FLIGHT,
  FLIGHT_SHORT,
  type Flight,
  flightPose,
  PASSED,
  passedAt,
  SYSTEM_K,
} from './dive';
import type { Galaxies, Galaxy, System } from './galaxy';
import { discard, type Kit } from './kit';
import { clamp, ease, lerp, smooth as sm, tanOf } from './math';
import { FOV, GAL_FOV, GAL_PH, PORT_PH } from './port';
import type { HeroScreen } from './screen';
import { type StarSystem, SUN_R } from './system';
import { TRAIL } from './trails';
import type { Trips } from './trips';

const ORIGIN = new THREE.Vector3();
const STEPS = 90;
/** Half of what a camera `r` away sees across, as a logarithm: the way a flight measures it. */
const across = (r: number, fov: number) => Math.log(r * tanOf(fov));

/** The dive that leads from over the galaxy to a system: its window's camera, seen from afar. */
export const diveInto = (star: THREE.Vector3, from: Dive['from'], rest: number): Dive =>
  diveTo(star.toArray(), from, { ph: PORT_PH, r: rest * SYSTEM_K });

/** Sets off from `from` to `to` (null: over the whole galaxy), and builds what it needs. */
export function createFlight(
  kit: Kit,
  o: {
    scene: THREE.Scene;
    screen: HeroScreen;
    view: View;
    galaxies: Galaxies;
    system: StarSystem;
    trips: Trips;
  },
  { galaxy, from, to }: { galaxy: Galaxy; from: System | null; to: System | null },
) {
  const { screen, view, system, trips } = o;
  const { rig, goal, camera } = view;
  const A = from ? from.pos.clone() : ORIGIN;
  const B = to ? to.pos.clone() : ORIGIN;
  const high = view.rest(1);
  // leaving the window climbs out of the new system the way a dive would have come in
  const over = { th: rig.th + (from ? 0.12 : 0), ph: GAL_PH, r: high };
  const trip = to ? diveInto(B, over, view.rest(2)) : null;
  const th = trip ? trip.to.th : rig.th - 0.4;
  const flight: Flight = {
    a: A.toArray(),
    b: B.toArray(),
    out: !!from,
    into: !!to,
    // from where the porthole left the camera
    start: {
      size: across(rig.r * (from ? SYSTEM_K : 1), camera.fov),
      fov: camera.fov,
      th: rig.th,
      ph: rig.ph,
    },
    over: {
      size: across(high * (screen.mobile() ? 1 : 0.8), GAL_FOV),
      fov: GAL_FOV,
      th,
      ph: GAL_PH,
    },
    end: trip
      ? { size: across(trip.to.r, FOV), fov: FOV, th, ph: PORT_PH }
      : { size: across(high, GAL_FOV), fov: GAL_FOV, th, ph: GAL_PH },
  };
  const secs = from && to ? FLIGHT : FLIGHT_SHORT;
  const start = { ox: rig.ox, oy: rig.oy };

  // the system left behind stays in sight while the next one is built
  const left = from ? system.leave() : null;
  if (left) o.scene.add(left.group);
  if (to) system.build(galaxy, to, th);
  system.group.visible = false;
  // the course, drawn on the galaxy ahead of the camera
  const course = new THREE.Group();
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(
      Array.from(
        { length: STEPS + 1 },
        (_, n) => new THREE.Vector3(...courseAt(flight, n / STEPS)),
      ),
    ),
    kit.lineMat(0.9),
  );
  line.frustumCulled = false;
  line.visible = !!from && !!to;
  course.add(line);
  o.galaxies.group.add(course);
  trips.prepare(galaxy);

  let names: { el: HTMLElement; sys: System; w: number; on: number }[] = [];
  const tmp = new THREE.Vector3();

  return {
    /** Its length (s). */
    secs,
    /** The way back out of the system it lands on. */
    trip,
    /** Names the stars it passes; out to the galaxy, its own chips name them. */
    name(layer: HTMLElement) {
      names = (to ? galaxy.systems : []).map((sys) => {
        const el = document.createElement('div');
        el.className = 'passed';
        el.classList.toggle('to', sys === to);
        el.textContent = sys.label;
        layer.append(el);
        return { el, sys, w: el.offsetWidth / 2 + 12, on: sys === to ? 1 : 0.7 };
      });
    },
    step(p: number) {
      const at = flightPose(flight, p);
      const { depth, leaving } = at;
      const F = leaving ? A : B;
      const was = flightPose(flight, p - TRAIL / secs);
      const arm = (leaving ? from : to)?.a ?? 0;
      const grow = trips.goThrough(galaxy, F, { at, was, depth, arm });
      camera.fov = at.fov;
      const slide = ease(sm(0, 0.5, p));
      rig.ox = lerp(start.ox, goal.ox, slide);
      rig.oy = lerp(start.oy, goal.oy, slide);
      // where a place of the galaxy is, now that it has grown round the star
      const placed = (v: THREE.Vector3) => tmp.copy(v).sub(F).multiplyScalar(grow).add(F);
      const near = passedAt(depth) * grow;
      const far = PASSED * grow;
      const sizes = new Map<System, number>();
      if (from && left) {
        const k = leaving ? near * (to ? 1 : sm(0, 0.2, depth)) : far * (1 - sm(0.6, 0.85, p));
        sizes.set(from, k);
        left.group.position.copy(placed(A));
        left.size(Math.max(0.001, k));
      }
      if (to) {
        const k = (leaving ? far : near) * sm(0.02, 0.25, p);
        sizes.set(to, k);
        system.group.position.copy(placed(B));
        system.size(Math.max(0.001, k));
        system.group.visible = p > 0.02;
      }
      if (from && to) kit.shared.uWarp.value = Math.sin(Math.PI * sm(0.2, 0.8, p)) * 0.42;
      line.geometry.setDrawRange(0, Math.round((STEPS + 1) * ease(sm(0.12, 0.72, p))));
      line.material.uniforms.uAlpha.value = 0.9 * (1 - sm(0.72, 0.92, p));
      view.place();
      const seen = sm(0.16, 0.3, p) * (1 - sm(0.66, 0.82, p));
      const unit = screen.h / (2 * rig.r * view.lens());
      for (const { el, sys, w, on } of names) {
        // under its sun, and whole: near an edge it slides in, and it goes with its star
        const { x, y, behind } = view.project(placed(sys.pos));
        const under = Math.max(16, (sizes.get(sys) ?? 0) * SUN_R * unit + 12);
        const aside = clamp(x, w, Math.max(w, screen.w - w));
        el.style.transform = `translate(${aside}px, ${y + under}px) translateX(-50%)`;
        const inside = behind ? 0 : sm(-12, 12, Math.min(x, screen.w - x));
        el.style.opacity = (seen * on * inside).toFixed(3);
      }
    },
    /** It has landed: only the galaxy and the new system stay. */
    end() {
      kit.shared.uWarp.value = 0;
      trips.end(galaxy);
      for (const group of [left?.group, course]) {
        if (!group) continue;
        discard(group);
        group.removeFromParent();
      }
      for (const { el } of names) el.remove();
    },
  };
}
