// How a trip between levels looks: the jump from the universe to a galaxy, and the dive from a
// galaxy to one of its systems (dive.ts), both ways. Where they lead is journey.ts's business.
import * as THREE from 'three';
import type { View } from './camera';
import {
  CLIMB,
  DIVE,
  type Dive,
  diveLook,
  divePose,
  growAt,
  type Orbiting,
  SYSTEM_K,
  waveAt,
} from './dive';
import type { Galaxies, Galaxy } from './galaxy';
import type { Kit } from './kit';
import type { Vec } from './layout';
import { ease, easeOut, lerp, smooth as sm, tanOf } from './math';
import type { Player } from './player';
import { FOV, GAL_FOV, GAL_LENS, GAL_PH } from './port';
import type { HeroScreen } from './screen';
import { type StarSystem, SUN_R } from './system';
import { createTrails, TRAIL, type Trails } from './trails';
import type { Universe } from './universe';

/** The universe, a galaxy or a system. */
type Level = 0 | 1 | 2;
/** A camera's place on a trip. */
type Pose = Orbiting & { look: Vec; roll: number };

const ORIGIN = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const ONE = new THREE.Vector3(1, 1, 1);
const AHEAD = new THREE.Vector3(0, 0, 1);
/** How near a galaxy's core a jump goes before it cuts to the open one, and how far it starts from
 * that one. */
const NEAR = 2.5;
const FAR = 260 * GAL_LENS;

export type Trips = ReturnType<typeof createTrips>;

export function createTrips(
  hero: HTMLElement,
  flash: HTMLElement,
  kit: Kit,
  o: {
    scene: THREE.Scene;
    screen: HeroScreen;
    view: View;
    player: Player;
    universe: Universe;
    galaxies: Galaxies;
    system: StarSystem;
  },
) {
  const { view, universe, galaxies, system } = o;
  const { rig, camera } = view;
  const { uWarp } = kit.shared;
  /** The level that is drawn: half way through a trip it is not yet the visitor's. */
  let shown: Level = 0;
  /** How far a galaxy's names have stepped aside for a dive. */
  let aside = 0;
  const made = new Map<Galaxy, Trails>();

  /** The star a dive goes to while it is only a point: its sun takes over once it is larger. */
  const beacon = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: kit.glow,
      color: kit.shared.uSig.value,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      sizeAttenuation: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  beacon.visible = false;
  o.scene.add(beacon);

  const eye = new THREE.Vector3();
  const eyeAt = new THREE.Vector3();
  const eyeM = new THREE.Matrix4();
  const eyeQ = new THREE.Quaternion();
  const eyeRoll = new THREE.Quaternion();
  const views = { now: new THREE.Matrix4(), was: new THREE.Matrix4() };
  /** The galaxy as the camera sees it from a trip's pose, in the galaxy's own units. */
  function viewFrom({ look, th, ph, r, roll }: Pose, out: THREE.Matrix4) {
    eyeAt.set(...look);
    const s = Math.sin(ph);
    eye.set(s * Math.cos(th), Math.cos(ph), s * Math.sin(th)).multiplyScalar(r);
    eye.add(eyeAt);
    eyeQ.setFromRotationMatrix(eyeM.lookAt(eye, eyeAt, UP));
    eyeQ.multiply(eyeRoll.setFromAxisAngle(AHEAD, roll));
    out.compose(eye, eyeQ, ONE).invert();
  }

  function show(lv: Level) {
    shown = lv;
    universe.show(lv === 0);
    galaxies.group.visible = lv >= 1;
    hero.dataset.lv = String(lv);
    hero.classList.toggle('is-open', lv > 0);
  }
  /** Gets a galaxy's trails ready for a trip through it (`goThrough` draws them). */
  function prepare(galaxy: Galaxy) {
    let trails = made.get(galaxy);
    if (!trails) {
      trails = createTrails(galaxy.stars, kit.mat);
      made.set(galaxy, trails);
    }
    galaxies.group.add(trails.lines);
  }

  /** Goes through `galaxy` towards the star at `F`, or from it: puts the camera at pose `at`,
   * `depth` into the dive (0 over the galaxy, 1 at the system), and the galaxy as it looks from
   * there. The world grows round the star and the camera steps back as much; returns by how much.
   * `was`: the pose a moment ago, for the trails; `arm`: the star's. */
  function goThrough(
    galaxy: Galaxy,
    F: THREE.Vector3,
    { at, was, depth, arm }: { at: Pose; was: Pose; depth: number; arm: number },
  ): number {
    const look = diveLook(depth);
    const grow = growAt(depth);
    rig.target
      .set(...at.look)
      .sub(F)
      .multiplyScalar(grow)
      .add(F);
    rig.r = at.r * grow;
    rig.th = at.th;
    rig.ph = at.ph;
    rig.roll = at.roll;
    galaxies.group.scale.setScalar(grow);
    galaxies.group.position.copy(F).multiplyScalar(1 - grow);
    const own = galaxy.stars.material.uniforms;
    own.uFocus.value.copy(F);
    own.uGrow.value = grow;
    own.uFade.value = look.galaxy;
    own.uTrip.value = look.trip;
    own.uLime.value = look.lime;
    own.uWave.value = waveAt(depth, at.r);
    galaxy.stars.visible = look.galaxy > 0;
    aside = look.names;
    viewFrom(at, views.now);
    viewFrom(was, views.was);
    made.get(galaxy)?.tick({ alpha: look.trail, time: galaxies.time, arm, ...views });
    return grow;
  }

  /** Galaxy ⇄ system: the galaxy holds still and the camera goes through it. `back`: on the way up
   * the trails point the other way. */
  function through(galaxy: Galaxy, arm: number, d: Dive, back: boolean) {
    prepare(galaxy);
    const F = new THREE.Vector3(...d.star);
    const ago = (back ? -1 : 1) * (TRAIL / (back ? CLIMB : DIVE));
    beacon.position.copy(F);
    return (p: number) => {
      const at = divePose(d, p);
      const grow = goThrough(galaxy, F, { at, was: divePose(d, p - ago), depth: p, arm });
      camera.fov = lerp(GAL_FOV, FOV, at.lens);
      const size = SYSTEM_K * grow;
      system.group.position.copy(F);
      system.size(size);
      system.group.visible = p > 0.02;
      const sunPx = (SUN_R * size * o.screen.h) / (rig.r * 2 * view.lens());
      const lit = aside * (1 - sm(9, 34, sunPx));
      beacon.visible = lit > 0;
      beacon.material.opacity = lit;
      beacon.scale.setScalar(0.03 * lerp(0.6, 1, lit) * (view.lens() / tanOf(FOV)));
      show(p > 0.6 ? 2 : 1);
    };
  }

  return {
    show,
    prepare,
    goThrough,
    get shown() {
      return shown;
    },
    get aside() {
      return aside;
    },
    /** Universe ⇄ galaxy, the warp jump; the cut between levels hides in the flash at p = .5.
     * `from`: where the camera is over the universe. */
    warp(galaxy: Galaxy, from: Orbiting) {
      const { uReveal } = galaxy.stars.material.uniforms;
      const centre = universe.centre(galaxy.i);
      return (p: number) => {
        if (p < 0.5) {
          const q = p / 0.5;
          show(0);
          rig.th = from.th;
          rig.ph = from.ph;
          rig.target.lerpVectors(ORIGIN, centre, ease(q));
          rig.r = from.r + (NEAR - from.r) * q ** 2.4;
          uWarp.value = q * q;
          uReveal.value = 0;
        } else {
          const q = (p - 0.5) / 0.5;
          show(1);
          if (o.player.forward) rig.ph = GAL_PH;
          rig.target.set(0, 0, 0);
          rig.r = FAR + (view.rest(1) - FAR) * easeOut(q);
          uWarp.value = 1 - sm(0, 0.7, q);
          uReveal.value = sm(0.05, 1, q);
        }
        // it opens the lens on the way in, so the galaxy rushes past
        camera.fov = p < 0.5 ? lerp(GAL_FOV, FOV, p / 0.5) : GAL_FOV;
        flash.style.opacity = String(Math.max(0, 1 - Math.abs(p - 0.5) / 0.07) * 0.85);
      };
    },
    dive: (galaxy: Galaxy, arm: number, d: Dive) => through(galaxy, arm, d, false),
    /** The dive undone, `p` from 1 to 0. The window's porthole saw the system through its own lens,
     * as small as a badge once read: the climb starts from that size, rather than cut to the
     * dive's. */
    climb(galaxy: Galaxy, arm: number, d: Dive) {
      const go = through(galaxy, arm, d, true);
      const seen = { fov: camera.fov, size: rig.r * view.lens() };
      return (p: number) => {
        go(p);
        const w = ease(sm(0.72, 1, p));
        if (!w) return;
        const size = Math.exp(lerp(Math.log(rig.r * view.lens()), Math.log(seen.size), w));
        camera.fov = lerp(camera.fov, seen.fov, w);
        rig.r = size / view.lens();
      };
    },
    /** A dive or a flight is over: the galaxy is as its own level expects it (hidden, if it led to
     * a system). */
    end(galaxy: Galaxy) {
      rig.roll = 0;
      beacon.visible = false;
      made.get(galaxy)?.lines.removeFromParent();
      galaxies.group.scale.setScalar(1);
      galaxies.group.position.set(0, 0, 0);
      const own = galaxy.stars.material.uniforms;
      own.uGrow.value = own.uFade.value = 1;
      own.uTrip.value = own.uLime.value = own.uWave.value = 0;
    },
  };
}
