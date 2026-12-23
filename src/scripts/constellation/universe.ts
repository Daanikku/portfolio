// The universe (level 0): a galaxy per section round the name, the binary ring, the filaments that
// join them and what surrounds them (space.ts); and the far sky behind every level.
import * as THREE from 'three';
import type { SectionId } from '../../components/types';
import type { Config } from './config';
import { fitAt, GAL_R, type Home, type Size, standAt } from './home';
import { geo, glyphOf, type Kit, QUIET_N } from './kit';
import { filament, GLYPHS, ROUND, rng, type Vec } from './layout';
import type { createLights } from './lights';
import { TAU } from './math';
import { GAL_LENS, GAL_PH } from './port';
import { createSpace } from './space';
import { createStars } from './stars';

/** How each small galaxy leans on its own (radians, on screen and towards the camera), so five
 * discs on one plane do not look stamped. */
const ROLL = [0.1, -0.14, 0.12, -0.08, 0.07];
const LIFT = [0, 0.05, -0.08, 0.04, -0.03];
/** The pieces of a filament, and of a chord between two galaxies. */
const SEG = 48;
const CHORD_SEG = 24;
const UP = new THREE.Vector3(0, 1, 0);

/** Warp streaks: each tail is pushed down the view axis, so it projects as a ray. */
const STREAK_VS = `
  attribute float aEnd; uniform float uWarp; varying float vA, vEnd;
  void main(){
    vec4 mv = modelViewMatrix * vec4(position, 1.);
    mv.z -= aEnd * uWarp * uWarp * 260.;
    vA = uWarp * (1. - aEnd * .9); vEnd = aEnd;
    gl_Position = projectionMatrix * mv;
  }`;
const STREAK_FS = `
  uniform vec3 uCold, uSig; varying float vA, vEnd;
  void main(){ gl_FragColor = vec4(mix(uSig, uCold, vEnd), vA * .75); }`;

/** Filaments from the name to each galaxy (dashed, a packet of light per run) and chords. They end
 * at a galaxy's core, so they dim behind its name like the stars do. */
const FIL_VS = `
  attribute float aT, aG;
  uniform float uPk[6], uLit[6], uCore;
  uniform vec2 uRes;
  uniform vec4 uQuiet[${QUIET_N}];
  varying float vA, vHot, vT, vDash;
  void main(){
    vT = aT;
    if (aG > 5.5) { vA = .1; vHot = 0.; vDash = 70.; }
    else {
      int g = int(aG + .5);
      float pk = uPk[g];
      float glow = pk < 0. ? 0. : smoothstep(.09, 0., abs(aT - pk)) * step(aT, pk + .01);
      vA = (.1 + .2 * uLit[g] + .25 * uCore) + .9 * glow;
      vHot = glow; vDash = 40.;
    }
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    vec2 px = (gl_Position.xy / gl_Position.w * .5 + .5) * uRes;
    for (int i = 0; i < ${QUIET_N}; i++) {
      if (uQuiet[i].z <= 0.) break;
      vA *= mix(.1, 1., smoothstep(.8, 1.2, length((px - uQuiet[i].xy) / uQuiet[i].zw)));
    }
  }`;
const FIL_FS = `
  uniform vec3 uCold, uSig; varying float vA, vHot, vT, vDash;
  void main(){
    float on = step(.42, fract(vT * vDash));
    gl_FragColor = vec4(mix(uCold * .75, uSig, vHot), vA * max(on, vHot));
  }`;

/** The stars all round, on every level, and the streaks they turn into during a jump. */
function farSky({ small, sprite, mat }: Kit) {
  const rnd = rng(3);
  const n = small ? 550 : 1100;
  const p: number[] = [];
  const glyph: number[] = [];
  const size: number[] = [];
  const code: number[] = [];
  const streak: number[] = [];
  const end: number[] = [];
  for (let i = 0; i < n; i++) {
    const u = rnd() * 2 - 1;
    const t = rnd() * TAU;
    const s = Math.sqrt(1 - u * u);
    const r = 120 + rnd() * 580;
    const v = [r * s * Math.cos(t), r * u, r * s * Math.sin(t)];
    const c = rnd() < 0.5;
    p.push(...v);
    glyph.push(Math.floor(rnd() * GLYPHS.length));
    size.push(c ? 6 + rnd() * 5 : 1.4 + rnd() * 1.6);
    code.push(c ? 1 : 0);
    if (i % 2 === 0) {
      streak.push(...v, ...v);
      end.push(0, 1);
    }
  }
  const none = glyph.map(() => 0);
  const field = sprite(p, glyph, size, code, none, { far: 900, alpha: 0.42 });
  const streaks = new THREE.LineSegments(
    geo({ position: [streak, 3], aEnd: [end, 1] }),
    mat(STREAK_VS, STREAK_FS, {}),
  );
  return { field, streaks };
}

/** The binary ring around the name. */
function binaryRing({ small, sprite }: Kit) {
  const rnd = rng(5);
  const p: number[] = [];
  const glyph: number[] = [];
  const size: number[] = [];
  const col: number[] = [];
  for (let j = 0; j < (small ? 110 : 200); j++) {
    const t = rnd() * TAU;
    const r = 5.5 + rnd() * 3 + rnd() ** 3 * 4;
    p.push(Math.cos(t) * r, (rnd() - 0.5) * 0.5, Math.sin(t) * r);
    glyph.push(glyphOf(rnd() < 0.5 ? '0' : '1'));
    size.push(3.4 + rnd() * 2);
    col.push(rnd() < 0.35 ? 2 : 0);
  }
  const all = glyph.map(() => 1);
  const ring = sprite(p, glyph, size, all, col, { alpha: 0.75 });
  ring.rotation.set(0.55, 0, 0.25);
  return ring;
}

export type Universe = ReturnType<typeof createUniverse>;

/** `home`: how its galaxies stand on this screen (`settle` changes it). */
export function createUniverse(
  { sections: ids, galaxies: arms }: Pick<Config, 'sections' | 'galaxies'>,
  kit: Kit,
  scene: THREE.Scene,
  home: Home,
  reduce: boolean,
) {
  const { small } = kit;
  const { field, streaks } = farSky(kit);
  scene.add(field, streaks);
  const group = new THREE.Group();
  scene.add(group);
  const SMALL = { thick: 0.05, near: 7, far: 1e4 };
  group.add(
    createSpace({
      small,
      sprite: kit.sprite,
      galaxy: (o) =>
        createStars(kit, {
          ...o,
          ...SMALL,
          pulse: false,
          codeRate: 0,
          codeSize: [0, 0],
          min: 0.9,
          show: 0.85,
        }),
    }),
  );
  // each is the one that opens, made small: the same arms, turn and height it is seen from, so
  // opening it shows what the visitor picked
  const galaxies = ids.map((id, i) => {
    const count = Math.max(1, (arms[id] ?? []).length);
    const stars = createStars(kit, {
      seed: 40 + i,
      n: 330 * count + 300,
      arms: count,
      R: GAL_R,
      ...SMALL,
      pulse: true,
      codeRate: 0.34,
      codeSize: [1.7, 2.4],
      min: small ? 1.8 : 1.3,
      core: 0.25,
      lit: reduce ? 1 : 0.2,
    });
    const holder = new THREE.Group();
    holder.add(stars);
    group.add(holder);
    return { holder, own: stars.material.uniforms, k: 1, show: 1 };
  });
  const ring = binaryRing(kit);
  group.add(ring);

  // filaments from the name to each galaxy, then the chords between neighbours
  const chords = ROUND.map((id, i) => [id, ROUND[(i + 1) % ROUND.length] as SectionId])
    .map((pair) => pair.map((id) => ids.indexOf(id as SectionId)) as [number, number])
    .filter(([a, b]) => a > -1 && b > -1);
  const along: number[] = [];
  const owner: number[] = [];
  const pieces = (n: number, g: number) => {
    for (let j = 0; j < n; j++) {
      along.push(j / n, (j + 1) / n);
      owner.push(g, g);
    }
  };
  ids.forEach((_, i) => {
    pieces(SEG, i);
  });
  for (const _ of chords) pieces(CHORD_SEG, 6);
  const linePts = new THREE.Float32BufferAttribute(new Float32Array(along.length * 3), 3);
  const filaments = new THREE.LineSegments(
    geo({ aT: [along, 1], aG: [owner, 1] }),
    kit.mat(FIL_VS, FIL_FS, {
      uPk: { value: ids.map(() => -1) as readonly number[] },
      uLit: { value: ids.map(() => (reduce ? 1 : 0.2)) as readonly number[] },
      uCore: { value: 0 },
    }),
  );
  // its points move with the galaxies, and it is always in sight
  filaments.geometry.setAttribute('position', linePts);
  filaments.frustumCulled = false;
  group.add(filaments);

  const between = new THREE.Vector3();
  /** Draws the lines to where the galaxies are now. */
  function drawLines() {
    let n = 0;
    for (const { holder } of galaxies) {
      const pts = filament(holder.position.toArray(), SEG);
      for (let j = 0; j < SEG; j++)
        for (const q of [pts[j], pts[j + 1]] as Vec[]) linePts.setXYZ(n++, ...q);
    }
    for (const pair of chords) {
      const [a, b] = pair.map(
        (i) => (galaxies[i] as (typeof galaxies)[number]).holder.position,
      ) as [THREE.Vector3, THREE.Vector3];
      for (let j = 0; j < CHORD_SEG; j++)
        for (const q of [j / CHORD_SEG, (j + 1) / CHORD_SEG]) {
          between.lerpVectors(a, b, q);
          linePts.setXYZ(n++, between.x, between.y, between.z);
        }
    }
    linePts.needsUpdate = true;
  }

  /** Stands the galaxies where they are with the camera at `th` (`standAt`). */
  function place(th: number) {
    standAt(home, th).forEach((at, i) => {
      galaxies[i]?.holder.position.set(...at);
    });
    drawLines();
  }

  const face = { x: new THREE.Vector3(), y: new THREE.Vector3(), z: new THREE.Vector3() };
  const faceM = new THREE.Matrix4();
  const faceQ = new THREE.Quaternion();
  const eye = new THREE.Vector3();
  const at = new THREE.Vector3();

  return {
    place,
    get home() {
      return home;
    },
    /** Galaxy `i`: its centre, how large it is and the end of each of `n` arms, were they `n`. */
    centre: (i: number) => (galaxies[i] as (typeof galaxies)[number]).holder.position,
    scale: (i: number) => galaxies[i]?.k ?? 1,
    holder: (i: number) => (galaxies[i] as (typeof galaxies)[number]).holder,
    /** How far the home's camera stands: enough for every name to stay in the free sky. */
    distance: (th: number, ph: number, labels: readonly Size[]) =>
      home.view.r * fitAt(home, th, ph, labels),
    /** On its own level it is drawn; elsewhere only the far sky is. */
    show(on: boolean) {
      group.visible = on;
      // the home's camera stands further back, so its sky is as much larger
      field.scale.setScalar(on ? GAL_LENS : 1);
    },
    /** Turns each disc on the plane they share, seen from the height an open one is (`GAL_PH`).
     * From there on they are things that turn with the rest; `place` says where they are. */
    settle(next: Home) {
      home = next;
      const { th, ph } = home.cam;
      const { r } = home.view;
      eye.set(Math.cos(th), 0, Math.sin(th)).multiplyScalar(r * Math.sin(ph));
      eye.y = r * Math.cos(ph);
      galaxies.forEach((g, i) => {
        const spot = home.spots[i] as Home['spots'][number];
        g.k = spot.k;
        g.holder.scale.setScalar(spot.k);
        const { x, y, z } = face;
        z.copy(eye)
          .sub(at.set(...spot.at))
          .normalize();
        x.crossVectors(UP, z).normalize();
        y.crossVectors(z, x);
        g.holder.quaternion
          .setFromRotationMatrix(faceM.makeBasis(x, y, z))
          .multiply(faceQ.setFromAxisAngle(z.set(0, 0, 1), ROLL[i] ?? 0))
          .multiply(faceQ.setFromAxisAngle(x.set(1, 0, 0), Math.PI / 2 - GAL_PH + (LIFT[i] ?? 0)))
          .multiply(faceQ.setFromAxisAngle(UP, th - Math.PI / 2));
      });
    },
    /** `hover`: the galaxy pointed at, or -1; `coreHot`: whether the name is; `th`: the camera's. */
    tick(o: {
      dt: number;
      time: number;
      th: number;
      hover: number;
      coreHot: boolean;
      lights: ReturnType<typeof createLights>;
    }) {
      const { dt, time, hover, lights } = o;
      ring.rotation.y = time * 0.35;
      if (group.visible) {
        for (const { own } of galaxies) own.uTime.value = time;
        // inside a jump the camera's angle is the home's
        if (home.oval) place(o.th);
      }
      const lines = filaments.material.uniforms;
      lines.uPk.value = lights.along;
      lines.uLit.value = lights.lit;
      lines.uCore.value += (Number(o.coreHot) - lines.uCore.value) * Math.min(1, dt * 8);
      galaxies.forEach((g, i) => {
        // while one is pointed at, the others step back
        const show = hover > -1 && hover !== i ? 0.78 : 1.25;
        g.show += (show - g.show) * (reduce ? 1 : Math.min(1, dt * 6));
        g.own.uShow.value = g.show;
        g.own.uLit.value = lights.lit[i] as number;
        g.own.uHi.value += (Number(hover === i) - g.own.uHi.value) * Math.min(1, dt * 8);
      });
    },
  };
}
