// A star system (level 2): its sun, the belt round it and what orbits it. One at a time, built
// again for each visit to face the camera that arrives.
import * as THREE from 'three';
import type { View } from './camera';
import type { Config } from './config';
import type { Galaxy, System } from './galaxy';
import type { Point } from './home';
import { discard, FRAG_COMMON, geo, type Kit, type Sprites } from './kit';
import { GLYPHS, type Orbit, orbitFor, rng } from './layout';
import type { Logos } from './logos';
import { lerp, TAU } from './math';
import { BADGE_SYS_R, LEAN } from './port';

/** The sun's radius, and a planet's logo with the dark patch it clears (world units, before the
 * system's own scale). */
export const SUN_R = 3.7;
const LOGO_SIZE = 1.8;
/** How far (px) a planet can be pointed at. */
const REACH = 32;
const ORBIT_COL = new THREE.Color('#9aa3b0');

/** A system's sun: glyphs on a ball that turns, lit from the upper left. `uUnit`: a world unit's
 * size on screen (px) one unit away; `uCell`: a glyph's cell (world units). */
const SUN_VS = `
  attribute float aGlyph, aSeed;
  uniform float uTime, uUnit, uCell;
  varying float vA, vL, vGlyph;
  void main(){
    float t = uTime * .16, c = cos(t), s = sin(t);
    vec3 p = vec3(position.x * c + position.z * s, position.y, position.z * c - position.x * s);
    vec3 n = normalize(normalMatrix * p);
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    float grain = sin(atan(position.z, position.x) * 3. + t * 2. + n.y * 5.) * sin(n.y * 7. + 1.3) * .2;
    vL = clamp(dot(n, vec3(-.52, .5, .72)) * .86 + .1 + grain + (aSeed - .5) * .22, .1, 1.);
    vA = min(1., vL * 1.1) * min(1., n.z * 3. + .25) * step(.04, n.z);
    vGlyph = aGlyph;
    gl_PointSize = uCell * length(modelMatrix[0].xyz) * uUnit / max(-mv.z, .1);
    gl_Position = projectionMatrix * mv;
  }`;
const SUN_FS = `
  ${FRAG_COMMON}
  uniform vec3 uCold, uAcc, uSig;
  varying float vA, vL, vGlyph;
  void main(){
    float a = glyphA(vGlyph, gl_PointCoord) * vA;
    if (a < .01) discard;
    gl_FragColor = vec4(vL > .9 ? uSig : vL > .28 ? uAcc : uCold * .6, a);
  }`;

/** The stretch of orbit a planet has just travelled, fading behind it. */
const WAKE_VS = `
  attribute float aK; varying float vK;
  void main(){ vK = aK; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const WAKE_FS = `
  uniform float uAlpha; uniform vec3 uAcc; varying float vK;
  void main(){ gl_FragColor = vec4(uAcc, pow(1. - vK, 1.6) * uAlpha); }`;

export type Planet = Orbit & {
  r: number;
  tilt: THREE.Euler;
  phase: number;
  pos: THREE.Vector3;
  logo: THREE.Sprite;
  loop: THREE.LineLoop<THREE.BufferGeometry, ReturnType<Kit['lineMat']>>;
  /** The holder of its wake, turned to follow it. */
  wake: THREE.Line;
};

export type StarSystem = ReturnType<typeof createSystem>;

export function createSystem(
  config: Pick<Config, 'uses' | 'tools'>,
  kit: Kit,
  logos: Logos,
  scene: THREE.Scene,
  reduce: boolean,
) {
  const { mat, shared, sprite } = kit;
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);
  let planets: Planet[] = [];
  /** The planets as dots: all the closed porthole's badge has room for. */
  let dots: Sprites | null = null;
  /** The sun, its glow and its belt, which it has none for. */
  let sun = new THREE.Group();
  let belt: Sprites | null = null;
  let hasLogo = false;
  /** The camera's azimuth the system was built to face; the porthole looks from there. */
  let facing = 0;
  /** The system's own clock: it holds still while a planet is pointed at. */
  let time = 0;
  /** The planet pointed at. */
  let hot: Planet | null = null;
  const tmp = new THREE.Vector3();

  function buildSun(rnd: () => number) {
    const made = new THREE.Group();
    // an unlit ball under the glyphs hides what passes behind it
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(SUN_R * 0.97, 48, 32),
      new THREE.MeshBasicMaterial({ color: '#090b0c' }),
    );
    const N = 760;
    const pts: number[] = [];
    for (let j = 0; j < N; j++) {
      const y = 1 - (2 * (j + 0.5)) / N;
      const q = Math.sqrt(1 - y * y) * SUN_R;
      const a = j * Math.PI * (3 - Math.sqrt(5));
      pts.push(Math.cos(a) * q, y * SUN_R, Math.sin(a) * q);
    }
    const skin = new THREE.Points(
      geo({
        position: [pts, 3],
        aGlyph: [Array.from({ length: N }, () => Math.floor(rnd() * GLYPHS.length)), 1],
        aSeed: [Array.from({ length: N }, () => rnd()), 1],
      }),
      mat(SUN_VS, SUN_FS, { uCell: { value: 0.8 } }),
    );
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: kit.glow,
        color: shared.uAcc.value,
        opacity: 0.16,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    halo.scale.setScalar(SUN_R * 4);
    made.add(ball, halo, skin);
    return made;
  }
  function buildBelt(rnd: () => number) {
    const p: number[] = [];
    const glyph: number[] = [];
    const size: number[] = [];
    const col: number[] = [];
    for (let j = 0; j < 170; j++) {
      const t = rnd() * TAU;
      const r = SUN_R * (1.26 + rnd() * 0.26);
      p.push(Math.cos(t) * r, (rnd() - 0.5) * 0.36, Math.sin(t) * r);
      glyph.push(Math.floor(rnd() * GLYPHS.length));
      size.push(rnd() < 0.55 ? 1.6 + rnd() * 0.8 : 0.5 + rnd() * 0.7);
      col.push(rnd() < 0.3 ? 1 : 0);
    }
    const all = glyph.map(() => 1);
    return sprite(p, glyph, size, all, col, { far: 400, alpha: 0.6 });
  }
  /** Planet `j`, `phase` into its lap, with its orbit and its wake. */
  function buildPlanet(o: Orbit, j: number, phase: number, rnd: () => number): Planet {
    const r = 6.4 + j * 2.1;
    const tilt = new THREE.Euler((rnd() - 0.5) * 0.09, 0, (rnd() - 0.5) * 0.09);
    const holder = new THREE.Group();
    holder.rotation.copy(tilt);
    const ring = new THREE.EllipseCurve(0, 0, r, r)
      .getPoints(128)
      .map((p) => new THREE.Vector3(p.x, 0, p.y));
    const loop = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(ring),
      kit.lineMat(0.24),
    );
    const arc = Array.from({ length: 33 }, (_, n) => n / 32);
    const wake = new THREE.Line(
      geo({
        position: [arc.flatMap((n) => [Math.cos(n * 1.1) * r, 0, -Math.sin(n * 1.1) * r]), 3],
        aK: [arc, 1],
      }),
      mat(WAKE_VS, WAKE_FS, { uAlpha: { value: 0.8 } }),
    );
    holder.add(loop, wake);
    const logo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: logos.texture(o.label),
        transparent: true,
        depthWrite: false,
      }),
    );
    logo.renderOrder = 10; // over the orbits and the belt, so its patch keeps them off it
    group.add(holder, logo);
    return { ...o, r, tilt, phase, pos: new THREE.Vector3(), logo, loop, wake };
  }

  /** What orbits a system of `galaxy`. */
  const orbitOf = (galaxy: Galaxy, sys: System) =>
    orbitFor(galaxy.id, sys, galaxy.systems, config.uses, (t) => config.tools[t] ?? t);

  return {
    group,
    orbitOf,
    get planets(): readonly Planet[] {
      return planets;
    },
    get facing() {
      return facing;
    },
    get hot() {
      return hot;
    },
    /** The badge's sun (px): its outer orbit reaches as far as the badge does. */
    get badge() {
      return (BADGE_SYS_R * SUN_R) / (planets.at(-1)?.r ?? 8);
    },
    /** Its size inside its galaxy: a small one is drawn with as much smaller glyphs. */
    size(k: number) {
      group.scale.setScalar(k);
      if (belt) belt.material.uniforms.uGrow.value = k;
    },
    /** `th`: the azimuth the dive arrives from, which the system faces. */
    build(galaxy: Galaxy, sys: System, th: number) {
      discard(group);
      const orbit = orbitOf(galaxy, sys);
      const rnd = rng(sys.label.length * 31 + galaxy.i);
      // the orbits lean on screen as the porthole sees them: a turn about the line of sight
      facing = th;
      group.quaternion.setFromAxisAngle(new THREE.Vector3(Math.cos(th), 0, Math.sin(th)), -LEAN);
      hasLogo = logos.has(sys.label);
      sun = buildSun(rnd);
      belt = buildBelt(rnd);
      group.add(sun, belt);
      const phase = rnd() * TAU;
      // one speed for all, evenly apart: no two logos ever end up on top of each other
      planets = orbit.map((o, j) =>
        buildPlanet(o, j, phase + (j * TAU) / orbit.length + (j % 2 ? 0.35 : 0), rnd),
      );
      const none = planets.map(() => 0);
      dots = sprite(
        planets.flatMap(() => [0, 0, 0]),
        none,
        planets.map(() => 10),
        none,
        none,
      );
      dots.frustumCulled = false;
      group.add(dots);
    },
    /** Hands over what it holds, as a group that stays where it is while another is built. */
    leave() {
      const left = new THREE.Group();
      left.quaternion.copy(group.quaternion);
      left.add(...group.children);
      const own = belt;
      return {
        group: left,
        size(k: number) {
          left.scale.setScalar(k);
          if (own) own.material.uniforms.uGrow.value = k;
        },
      };
    },
    /** The planet nearest to a point of the screen, within reach of it and not behind the sun. */
    planetAt(at: Point, { camera, right, project }: View): Planet | null {
      const sun = project(group.position);
      const edge = project(tmp.copy(group.position).addScaledVector(right, SUN_R));
      const depth = camera.position.distanceTo(group.position);
      let near: Planet | null = null;
      let nd = REACH;
      for (const p of planets) {
        tmp.copy(p.pos).add(group.position);
        const s = project(tmp);
        const d = Math.hypot(s.x - at.x, s.y - at.y);
        const behind =
          camera.position.distanceTo(tmp) > depth &&
          Math.hypot(s.x - sun.x, s.y - sun.y) < edge.x - sun.x;
        if (d < nd && !behind) {
          nd = d;
          near = p;
        }
      }
      return near;
    },
    /** Moves the planets, and folds the system into the badge as the porthole closes (`k`): the
     * sun gives way to the window's logo (or stays, small, without one) and the logos to dots.
     * `th`: the camera's azimuth; `point` says which planet is pointed at. */
    tick(o: { dt: number; k: number; th: number; point: () => Planet | null }) {
      const { k, th } = o;
      if (!reduce && !hot) time += o.dt;
      hot = o.point();
      if (!dots || !belt) return;
      const at = dots.geometry.attributes.position as THREE.BufferAttribute;
      sun.scale.setScalar(Math.max(0.001, hasLogo ? 1 - k : 1 + k * 0.7));
      belt.material.uniforms.uAlpha.value = 0.6 * (1 - k);
      dots.material.uniforms.uAlpha.value = k;
      planets.forEach((p, j) => {
        const ang = p.phase + time * 0.12;
        p.pos.set(Math.cos(ang) * p.r, 0, Math.sin(ang) * p.r).applyEuler(p.tilt);
        at.setXYZ(j, p.pos.x, p.pos.y, p.pos.z);
        p.wake.rotation.y = -ang;
        p.logo.position.copy(p.pos);
        p.pos.applyQuaternion(group.quaternion);
        const on = p === hot;
        // 0 on the far side of its orbit, 1 on the near one
        const near = (p.pos.x * Math.cos(th) + p.pos.z * Math.sin(th)) / p.r / 2 + 0.5;
        p.logo.scale.setScalar(Math.max(0.001, LOGO_SIZE * (on ? 1.18 : 1) * (1 - k)));
        p.logo.material.opacity = on ? 1 : lerp(0.55, 1, near);
        // pointed at by its link, it shows even behind the sun
        p.logo.material.depthTest = !on;
        const line = p.loop.material.uniforms;
        line.uAlpha.value = on ? 0.75 : lerp(0.24, 0.6, k);
        line.uCol.value = on ? shared.uAcc.value : ORBIT_COL;
      });
      at.needsUpdate = true;
    },
  };
}
