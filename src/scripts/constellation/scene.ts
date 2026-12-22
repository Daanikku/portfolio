// The hero's universe (three.js), ported from docs/mockups/i-universe.html.
// Three levels: the universe (one galaxy per section around the name), a galaxy (its arms and
// star systems) and a star system (what orbits it). Universe → galaxy is a warp jump; galaxy →
// system is a dive through its stars (dive.ts). The orchestrator's run sends light along the filaments to
// every galaxy. The HTML labels are the navigation; the panels hold the content.
import * as THREE from 'three';
import type { SectionId } from '../../components/types';
import type { Arm } from '../../data/constellation';
import {
  CLIMB,
  courseAt,
  DIVE,
  type Dive,
  diveLook,
  divePose,
  diveTo,
  FLIGHT,
  FLIGHT_SHORT,
  type Flight,
  flightPose,
  growAt,
  type Orbiting,
  PASSED,
  passedAt,
  SYSTEM_K,
  waveAt,
} from './dive';
import { createGalaxyHead, type GalaxyHead } from './galaxy-head';
import {
  fitAt,
  GAL_R,
  HOME_LENS,
  type Home,
  labelScale,
  type Size,
  settleHome,
  standAt,
} from './home';
import {
  ARM_SPIN,
  ARM_WIND,
  armAt,
  type Box,
  buildGalaxy,
  categoriesOf,
  categoryOf,
  column,
  filament,
  type GalaxyCategory,
  type GalaxySystem,
  GLYPHS,
  grouped,
  HEAD_U,
  initials,
  type Orbit,
  type OrbitKind,
  orbitFor,
  perRow,
  ROUND,
  rng,
  separate,
  spiral,
  systemsOf,
  type Vec,
} from './layout';
import { createPreview } from './preview';
import {
  createReader,
  discAt,
  type Porthole,
  portHeight,
  type ReaderView,
  RIDE_DELAY,
  sunAt,
} from './reader';
import { pageFor, parseHash, type Route, routeOfLink, sameRoute, toHash } from './route';
import { planRun, type RunEvent, scheduleRun } from './run';
import { createSpace } from './space';
import { createTrails, TRAIL, type Trails } from './trails';

export type Config = {
  sections: SectionId[];
  /** Each section's bullet glyph, in `sections` order. */
  marks: string[];
  /** Each section's name, in `sections` order: the word at its galaxy's centre. */
  names: string[];
  /** What each section holds (`19 tools in 5 areas`): the kicker of its window's head. */
  heads: Record<SectionId, string>;
  /** The kicker of the about window's head, where there is room for it. */
  aboutRole: string;
  results: Record<SectionId, { tok: number; ms: number }>;
  galaxies: Record<SectionId, Arm[]>;
  /** The galaxies that always show their arms as categories, however few systems they hold. */
  categorised: SectionId[];
  /** Project id → the tool ids in its stack (the links between projects and tools). */
  uses: Record<string, string[]>;
  /** Tool id → its label. */
  tools: Record<string, string>;
  /** A system's or planet's label → its logo's URL (tools, and orgs of the experience). */
  icons: Record<string, string>;
  /** The initials of an org without a logo, by its role's label (others: `initials`). */
  orgs: Record<string, string>;
  /** An experience's label → its parts: its window's head says each on its own. */
  roles: Record<string, { role: string; org: string; years: string; kind: string }>;
  /** The labels in `icons` drawn as a silhouette in the accent (the skills); the rest
   * (the orgs) keep their own colours. */
  mono: string[];
  hrefs: Record<SectionId, string>;
  /** The locale's root (`/en/`) and the projects with a case study: the reader window's pages. */
  base: string;
  projects: string[];
  /** `cats`: the panel's back button while a category of a crowded galaxy is open. */
  copy: {
    /** The label of the link from a system's window to its section's. */
    go: Record<SectionId, string>;
    cats: string;
    kinds: Record<OrbitKind, string>;
  };
};

export type Constellation = {
  run(): void;
  fire(id: SectionId): void;
  destroy(): void;
};

const ATLAS_N = 8;
const ATLAS_CELL = 128;
/** How fast the universe turns on its own (radians a second): a lap in six minutes. */
const TURN = 0.018;
/** The most a flick turns it (radians a frame), and how near and how far the visitor can go. */
const FLICK = 0.05;
const ZOOM: [near: number, far: number] = [0.5, 1.45];
/** How each small galaxy leans on its own (radians, on screen and towards the camera), so five
 * discs on one plane do not look stamped. */
const ROLL = [0.1, -0.14, 0.12, -0.08, 0.07];
const LIFT = [0, 0.05, -0.08, 0.04, -0.03];
const DET_R = 45;
const SEG = 48;
const TAU = Math.PI * 2;

// ================================================================ shaders
const FRAG_COMMON = `
  uniform sampler2D uAtlas;
  float glyphA(float g, vec2 pc){
    float c = mod(g, 8.), r = floor(g / 8.);
    return texture2D(uAtlas, vec2((c + pc.x) / 8., 1. - (r + pc.y) / 8.)).a;
  }
  float dotA(vec2 pc){ float d = smoothstep(.5, 0., length(pc - .5)); return d * d; }`;

/** How many labels a galaxy keeps clear at once: its name, its chips and its arms' names. */
const QUIET_N = 24;
/** A spiral galaxy; `uGlyph` 1 draws code stars as glyphs from any distance. `uSpin` turns it as
 * one piece. Next to a label (`uQuiet`: centre and half size, in px) its stars dim, so none competes
 * with it. The small galaxies of the universe are the same ones: `uMin` keeps their stars at that
 * many px or more, and `uCore` dims the core, which is their name's.
 * A dive to a system (dive.ts) goes through it: `uTrip` keeps its dust fine up close and what is far
 * dim, `uGrow` undoes the size the world takes, and a wave (`uWave`: its front, from `uFocus`) lifts
 * and changes the glyphs it crosses and leaves them lime (`uLime`). */
const GALAXY_VS = `
  attribute float aArm, aU, aGlyph, aPhase, aSize, aCode;
  attribute vec3 aJit;
  uniform float uTime, uR, uArms, uThick, uReveal, uLit, uHi, uPx, uPulse, uNear, uFar, uGlyph;
  uniform float uArmSel, uArmDim, uWind, uSpin, uZoom, uShow, uMin, uCore;
  uniform float uGrow, uFade, uTrip, uWave, uLime;
  uniform vec2 uRes;
  uniform vec4 uQuiet[${QUIET_N}];
  uniform vec3 uFocus;
  varying float vA, vNear, vHot, vGlyph;
  void main(){
    float u = aU;
    float th = aArm * 6.28318 / uArms + u * uWind + uTime * uSpin;
    float r = uR * (.05 + .95 * u);
    vec3 p = vec3(cos(th) * r, 0., sin(th) * r);
    p += aJit * vec3(uR * (.03 + .13 * u), uR * uThick * (1. - .85 * u), uR * (.03 + .13 * u));
    float wave = 0., lime = 0.;
    if (uLime > 0.) {
      float d = length(p.xz - uFocus.xz), band = uWave * .13 + .15;
      wave = smoothstep(band, 0., abs(d - uWave)) * uLime;
      lime = smoothstep(uWave, uWave - band, d) * uLime;
      p.y += wave * uWave * .16;
    }
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    float dist = max(-mv.z / uGrow, .1) / uZoom;
    float rev = smoothstep(u - .06, u + .02, uReveal * 1.08);
    float tw = .72 + .28 * sin(uTime * 1.3 + aPhase);
    // an open category lights its arm and dims the others (uArmDim 0 → 1)
    float on = 1. - step(.5, abs(aArm - uArmSel));
    float pulse = uPulse * mix(1., on, uArmDim) * smoothstep(.035, 0., abs(fract(uTime * .2 + aArm * .37) - u));
    pulse *= 1. - .85 * uTrip;
    vNear = aCode * max(uGlyph, smoothstep(uNear * 2., uNear, dist));
    gl_PointSize = clamp(aSize * uPx * (300. / dist) * (1. + vNear * 2.4) * (1. + pulse * .8), uMin * uPx * (1. + vNear * 3.), mix(72., mix(9., 58., vNear), uTrip) * uPx);
    vA = uFade * uShow * mix(uCore, 1., smoothstep(0., .2, u)) * rev * tw * mix(.4, 1., uLit) * (1. + uHi * .5) * clamp(1.5 - dist / uFar, .08, 1.);
    vA *= mix(1., mix(.25, 1.5, on), uArmDim);
    vA *= mix(1., (mix(.6, 1.15, lime) + wave * 1.5) * mix(1., .62, smoothstep(10., 40., dist)), uTrip);
    vHot = max(pulse, max(wave, lime * .62));
    vGlyph = wave > .05 ? mod(aGlyph + floor(uWave * .45 + aPhase * 3.), ${GLYPHS.length}.) : aGlyph;
    gl_Position = projectionMatrix * mv;
    vec2 px = (gl_Position.xy / gl_Position.w * .5 + .5) * uRes;
    for (int i = 0; i < ${QUIET_N}; i++) {
      if (uQuiet[i].z <= 0.) break; // the labels come first in the list
      vA *= mix(.2, 1., smoothstep(.8, 1.2, length((px - uQuiet[i].xy) / uQuiet[i].zw)));
    }
  }`;
const GALAXY_FS = `
  ${FRAG_COMMON}
  uniform vec3 uCold, uAcc, uSig; uniform float uHi;
  varying float vA, vNear, vHot, vGlyph;
  void main(){
    float a = mix(dotA(gl_PointCoord), glyphA(vGlyph, gl_PointCoord) * .8, vNear) * vA;
    if (a < .01) discard;
    vec3 col = mix(uCold, uAcc, uHi);
    col = mix(col, uAcc, vNear * step(.8, fract(vGlyph * .37)) * .85);
    col = mix(col, uSig, vHot);
    gl_FragColor = vec4(col, a);
  }`;

/** Plain sprites: the background field, the binary ring, bullets, a system's belt and planets.
 * `uZoom`: how much the lens magnifies (a system's porthole narrows it), 1 at the usual one.
 * `uGrow`: its group's own size (a system is small inside its galaxy). */
const SPRITE_VS = `
  attribute float aGlyph, aSize, aCode, aPhase, aCol;
  uniform float uTime, uPx, uFar, uAlpha, uWarp, uZoom, uGrow;
  varying float vA, vNear, vGlyph, vCol;
  void main(){
    vec4 mv = modelViewMatrix * vec4(position, 1.);
    float dist = max(-mv.z, .1) / uZoom;
    vNear = aCode;
    gl_PointSize = min(aSize * uGrow * uPx * (300. / dist), 90. * uPx);
    vA = uAlpha * (.78 + .22 * sin(uTime * 1.1 + aPhase)) * clamp(1.5 - dist / uFar, .1, 1.) * (1. - uWarp * .6);
    vGlyph = aGlyph; vCol = aCol;
    gl_Position = projectionMatrix * mv;
  }`;
const SPRITE_FS = `
  ${FRAG_COMMON}
  uniform vec3 uCold, uAcc, uSig;
  varying float vA, vNear, vGlyph, vCol;
  void main(){
    float a = mix(dotA(gl_PointCoord), glyphA(vGlyph, gl_PointCoord), vNear) * vA;
    if (a < .01) discard;
    vec3 col = vCol < .5 ? uCold : vCol < 1.5 ? uAcc : uSig;
    gl_FragColor = vec4(col, a);
  }`;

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

const LINE_VS = `void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const LINE_FS = `uniform float uAlpha; uniform vec3 uCol; void main(){ gl_FragColor = vec4(uCol, uAlpha); }`;

// ================================================================ helpers
const sm = (a: number, b: number, t: number) => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const lerp = THREE.MathUtils.lerp;
/** The closed porthole's badge: its centre from the porthole's left edge, and its outer orbit's
 * radius (px). The porthole's title moves right to make room (global.css, .rport). */
const BADGE_X = 40;
const BADGE_R = 18;
/** A system's badge has its logo inside, so its orbits reach wider. */
const BADGE_SYS_R = 23;
/** The sun's radius, and a planet's logo with the dark patch it clears (world units, before the
 * system's own scale). */
const SUN_R = 3.7;
const LOGO_SIZE = 1.8;
/** The usual lens (degrees), and the long one a system's porthole looks through: it flattens the
 * perspective, so the near side of an orbit does not balloon. */
const FOV = 50;
/** The lens the home and a galaxy are seen through: longer too, so the arm in front is not blown up out of the
 * screen. `GAL_LENS`: how much further the camera stands for the same size. */
const GAL_FOV = HOME_LENS;
const GAL_LENS = Math.tan((FOV * Math.PI) / 360) / Math.tan((GAL_FOV * Math.PI) / 360);
/** The sky (px) a galaxy needs to show its arms whole; with less, the camera steps back. */
const GAL_SKY = 960;
/** The camera's polar angle over a galaxy. */
const GAL_PH = 0.92;
const PORT_FOV = 20;
/** How the porthole sees a system: the camera's polar angle, and the orbits' lean on screen. */
const PORT_PH = 1.318;
const LEAN = 0.2;
/** How it sees a galaxy: the camera's polar angle, and the lens (degrees) over the porthole's own
 * height, wide enough for the near arm to come forward. It leans like a system does. */
const HEAD_PH = 1.24;
const HEAD_FOV = 30;

function glyphAtlas(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = ATLAS_N * ATLAS_CELL;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  GLYPHS.forEach((g, i) => {
    ctx.font = `500 ${g.length > 2 ? 40 : 58}px "JetBrains Mono", monospace`;
    ctx.fillText(
      g,
      (i % ATLAS_N) * ATLAS_CELL + ATLAS_CELL / 2,
      Math.floor(i / ATLAS_N) * ATLAS_CELL + ATLAS_CELL / 2 + 2,
    );
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 4;
  return tex;
}

/** Puts a label's logo (config.icons) before its text, decorative: the text names it. A `mono`
 * one is a silhouette in the accent (a CSS mask), like the hero's preview row. */
function iconEl(src: string, mono: boolean): HTMLElement {
  if (mono) {
    const mark = document.createElement('span');
    mark.className = 'ic ic-mono';
    mark.style.setProperty('--i', `url(${src})`);
    mark.setAttribute('aria-hidden', 'true');
    return mark;
  }
  const img = document.createElement('img');
  img.className = 'ic';
  img.src = src;
  img.alt = '';
  img.decoding = 'async';
  return img;
}

const css = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

function geo(attrs: Record<string, [ArrayLike<number>, number]>): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  for (const [k, [arr, n]] of Object.entries(attrs))
    g.setAttribute(k, new THREE.Float32BufferAttribute(Array.from(arr), n));
  return g;
}

type Detail = {
  pts: THREE.Points;
  systems: (GalaxySystem & { pos: THREE.Vector3 })[];
  arms: Arm[];
  /** A crowded galaxy shows its arms as categories first (`grouped` in layout.ts). */
  grouped: boolean;
  /** It always does (`categorised` in the config): its chips are also laid out by `columnOf`. */
  always: boolean;
  cats: (GalaxyCategory & { pos: THREE.Vector3 })[];
  /** Its stars' trails, once a dive has gone through it. */
  trails?: Trails;
  /** The galaxy of its window's head, once it has opened. */
  head?: GalaxyHead;
};

export function startConstellation(root: HTMLElement, config: Config): Constellation {
  const hero = (root.closest('.hero') as HTMLElement | null) ?? root;
  const canvas = root.querySelector('canvas') as HTMLCanvasElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ids = config.sections;
  const $ = <T extends Element>(sel: string) => root.querySelector(sel) as T;
  const mobile = () => hero.clientWidth < 768;
  const mono = new Set(config.mono);
  const withIcon = (node: HTMLElement, label: string, cls?: string) => {
    const src = config.icons[label];
    if (!src) return;
    node.prepend(iconEl(src, mono.has(label)));
    if (cls) node.classList.add(cls);
  };

  // ---------------------------------------------------------------- renderer
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(new THREE.Color(css('--bg') || '#07080b'), 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 3000);
  const atlas = glyphAtlas();
  const small = mobile();

  const shared = {
    uTime: { value: 0 },
    uPx: { value: renderer.getPixelRatio() },
    uAtlas: { value: atlas },
    uWarp: { value: 0 },
    uZoom: { value: 1 },
    uUnit: { value: 1 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uQuiet: { value: Array.from({ length: QUIET_N }, () => new THREE.Vector4()) },
    uCold: { value: new THREE.Color('#d6dfeb') },
    uAcc: { value: new THREE.Color(css('--accent') || '#c8f051') },
    uSig: { value: new THREE.Color(css('--signal') || '#e6ff2e') },
  };
  const materials: THREE.Material[] = [];
  const mat = (
    vertexShader: string,
    fragmentShader: string,
    uniforms: Record<string, THREE.IUniform>,
  ) => {
    const m = new THREE.ShaderMaterial({
      uniforms: { ...shared, ...uniforms },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    materials.push(m);
    return m;
  };
  const lineMat = (alpha: number) =>
    mat(LINE_VS, LINE_FS, { uAlpha: { value: alpha }, uCol: { value: shared.uAcc.value } });
  const sprite = (
    pts: number[],
    glyph: number[],
    size: number[],
    code: number[],
    col: number[],
    uniforms: { far?: number; alpha?: number } = {},
  ) =>
    new THREE.Points(
      geo({
        position: [pts, 3],
        aGlyph: [glyph, 1],
        aSize: [size, 1],
        aCode: [code, 1],
        aPhase: [glyph.map((_, i) => i * 1.7), 1],
        aCol: [col, 1],
      }),
      mat(SPRITE_VS, SPRITE_FS, {
        uFar: { value: uniforms.far ?? 1e4 },
        uAlpha: { value: uniforms.alpha ?? 1 },
        uGrow: { value: 1 },
      }),
    );
  const glyphOf = (g: string) => Math.max(0, GLYPHS.indexOf(g));

  function galaxyPoints(o: {
    seed: number;
    n: number;
    arms: number;
    R: number;
    thick: number;
    near: number;
    far: number;
    pulse: boolean;
    codeRate: number;
    codeSize: [number, number];
    /** A small galaxy's: the fewest px of a star, and how bright its core is. */
    min?: number;
    core?: number;
  }) {
    const f = buildGalaxy(o);
    const g = geo({
      position: [new Float32Array(o.n * 3), 3],
      aArm: [f.arm, 1],
      aU: [f.u, 1],
      aJit: [f.jitter, 3],
      aGlyph: [f.glyph, 1],
      aPhase: [f.phase, 1],
      aSize: [f.size, 1],
      aCode: [f.code, 1],
    });
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), o.R * 2);
    return new THREE.Points(
      g,
      mat(GALAXY_VS, GALAXY_FS, {
        uTime: { value: 0 },
        uR: { value: o.R },
        uArms: { value: o.arms },
        uThick: { value: o.thick },
        uWind: { value: ARM_WIND },
        uSpin: { value: ARM_SPIN },
        uMin: { value: o.min ?? 0 },
        uCore: { value: o.core ?? 1 },
        uReveal: { value: 1 },
        uFocus: { value: new THREE.Vector3() },
        uGrow: { value: 1 },
        uFade: { value: 1 },
        uTrip: { value: 0 },
        uWave: { value: 0 },
        uLime: { value: 0 },
        uShow: { value: 1 },
        uLit: { value: 1 },
        uHi: { value: 0 },
        uPulse: { value: o.pulse ? 1 : 0 },
        uNear: { value: o.near },
        uFar: { value: o.far },
        uGlyph: { value: 1 },
        uArmSel: { value: -1 },
        uArmDim: { value: 0 },
      }),
    );
  }
  type U = Record<string, THREE.IUniform>;
  const uni = (o: THREE.Points | THREE.LineSegments) =>
    (o.material as THREE.ShaderMaterial).uniforms as U;
  const set = (o: THREE.Points | THREE.LineSegments, k: string, v: unknown) => {
    (uni(o)[k] as THREE.IUniform).value = v;
  };
  const get = (o: THREE.Points | THREE.LineSegments, k: string) =>
    (uni(o)[k] as THREE.IUniform).value as number;

  // ---------------------------------------------------------------- background (every level)
  let field: THREE.Points;
  {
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
    field = sprite(
      p,
      glyph,
      size,
      code,
      glyph.map(() => 0),
      { far: 900, alpha: 0.42 },
    );
    scene.add(field);
    scene.add(
      new THREE.LineSegments(
        geo({ position: [streak, 3], aEnd: [end, 1] }),
        mat(STREAK_VS, STREAK_FS, {}),
      ),
    );
  }

  // ---------------------------------------------------------------- level 0 · universe
  const universe = new THREE.Group();
  scene.add(universe);
  const GALAXY = { thick: 0.05, near: 7, far: 1e4 };
  universe.add(
    createSpace({
      small,
      sprite,
      galaxy: (o) => {
        const pts = galaxyPoints({
          ...o,
          ...GALAXY,
          pulse: false,
          codeRate: 0,
          codeSize: [0, 0],
          min: 0.9,
        });
        set(pts, 'uShow', 0.85);
        return pts;
      },
    }),
  );
  /** Where each galaxy is: `settlePlaces` puts them round the name for the screen's shape. */
  const centers = ids.map(() => new THREE.Vector3());
  // each is the one that opens, made small: the same arms, turn and height it is seen from, so
  // opening it shows what the visitor picked
  const galaxies = ids.map((id, i) => {
    const g = new THREE.Group();
    const arms = Math.max(1, (config.galaxies[id] ?? []).length);
    const pts = galaxyPoints({
      seed: 40 + i,
      n: 330 * arms + 300,
      arms,
      R: GAL_R,
      ...GALAXY,
      pulse: true,
      codeRate: 0.34,
      codeSize: [1.7, 2.4],
      min: small ? 1.8 : 1.3,
      core: 0.25,
    });
    set(pts, 'uLit', reduce ? 1 : 0.2);
    g.add(pts);
    universe.add(g);
    return { id, i, group: g, pts, show: 1, k: 1 };
  });

  // the binary ring around the name
  const ring = (() => {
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
    const o = sprite(
      p,
      glyph,
      size,
      glyph.map(() => 1),
      col,
      { alpha: 0.75 },
    );
    o.rotation.set(0.55, 0, 0.25);
    return o;
  })();
  universe.add(ring);

  // filaments from the name to each galaxy, then the chords between neighbours
  const chords = ROUND.map((id, i) => [id, ROUND[(i + 1) % ROUND.length] as SectionId])
    .map((pair) => pair.map((id) => ids.indexOf(id as SectionId)) as [number, number])
    .filter(([a, b]) => a > -1 && b > -1);
  const fil = { t: [] as number[], g: [] as number[] };
  const pieces = (n: number, g: number) => {
    for (let j = 0; j < n; j++) {
      fil.t.push(j / n, (j + 1) / n);
      fil.g.push(g, g);
    }
  };
  ids.forEach((_, i) => {
    pieces(SEG, i);
  });
  for (const _ of chords) pieces(24, 6);
  const linePts = new THREE.Float32BufferAttribute(new Float32Array(fil.t.length * 3), 3);
  /** Draws the lines to where the galaxies are now. */
  function drawLines() {
    let n = 0;
    for (const c of centers) {
      const pts = filament([c.x, c.y, c.z], SEG);
      for (let j = 0; j < SEG; j++)
        for (const q of [pts[j], pts[j + 1]] as Vec[]) linePts.setXYZ(n++, ...q);
    }
    for (const [a, b] of chords) {
      const A = centers[a] as THREE.Vector3;
      const B = centers[b] as THREE.Vector3;
      for (let j = 0; j < 24; j++)
        for (const q of [j / 24, (j + 1) / 24])
          linePts.setXYZ(n++, lerp(A.x, B.x, q), lerp(A.y, B.y, q), lerp(A.z, B.z, q));
    }
    linePts.needsUpdate = true;
  }
  const filaments = new THREE.LineSegments(
    geo({ aT: [fil.t, 1], aG: [fil.g, 1] }),
    mat(FIL_VS, FIL_FS, {
      uPk: { value: ids.map(() => -1) },
      uLit: { value: ids.map(() => (reduce ? 1 : 0.2)) },
      uCore: { value: 0 },
    }),
  );
  // its points move with the galaxies, and it is always in sight
  filaments.geometry.setAttribute('position', linePts);
  filaments.frustumCulled = false;
  universe.add(filaments);

  // ---------------------------------------------------------------- level 1 · galaxy (lazy)
  const galaxyGroup = new THREE.Group();
  galaxyGroup.visible = false;
  scene.add(galaxyGroup);
  const details = new Map<number, Detail>();
  let galTime = 0;
  function detail(i: number): Detail {
    const have = details.get(i);
    if (have) return have;
    const id = ids[i] as SectionId;
    const arms = config.galaxies[id] ?? [];
    const always = config.categorised.includes(id);
    const count = Math.max(1, arms.length);
    const pts = galaxyPoints({
      seed: 40 + i,
      // per arm: a galaxy of five is as dense as one of two
      n: (small ? 350 : 850) * count,
      arms: count,
      R: DET_R,
      thick: 0.07,
      near: 42,
      // far enough to stay lit in the reader window's porthole, seen from well back
      far: 380,
      pulse: true,
      codeRate: 0.58,
      codeSize: [1.35, 2.2],
    });
    const systems = systemsOf(arms).map((s) => ({ ...s, pos: new THREE.Vector3() }));
    const cats = categoriesOf(arms, always ? 1 : undefined).map((c) => ({
      ...c,
      pos: new THREE.Vector3(),
    }));
    const d = {
      pts,
      systems,
      arms,
      grouped: always ? grouped(arms, 0, 1) : grouped(arms),
      always,
      cats,
    };
    details.set(i, d);
    return d;
  }
  /** The category a system unfolds from in a crowded galaxy; none for a system on its own. */
  const catFor = (D: Detail, s: { a: number }) => (D.grouped ? categoryOf(D.cats, s.a) : undefined);
  /** The only system of arm `a`'s category: there is nothing to unfold, so it opens directly. */
  const onlyOf = (D: Detail, a: number) =>
    catFor(D, { a })?.count === 1 ? D.systems.find((s) => s.a === a) : undefined;
  function headOf(i: number): GalaxyHead {
    const D = detail(i);
    D.head ??= createGalaxyHead({
      arms: Math.max(1, D.arms.length),
      R: DET_R,
      seed: 90 + i,
      small,
      glyph: FRAG_COMMON,
      quiet: QUIET_N,
      colors: { accent: css('--accent') || '#c8f051', signal: css('--signal') || '#e6ff2e' },
      mat,
    });
    return D.head;
  }
  const place3 = (s: { a: number; u: number }, out: THREE.Vector3, D: Detail) =>
    out.set(...spiral(s.a, Math.max(1, D.arms.length), s.u, DET_R, galTime));

  // ---------------------------------------------------------------- level 2 · star system
  const systemGroup = new THREE.Group();
  systemGroup.visible = false;
  scene.add(systemGroup);
  type Planet = Orbit & {
    r: number;
    tilt: THREE.Euler;
    phase: number;
    pos: THREE.Vector3;
    logo: THREE.Sprite;
    loop: THREE.LineLoop;
    /** The holder of its wake, turned to follow it. */
    wake: THREE.Line;
  };
  /** A planet's logo, drawn once into a square canvas over a dark patch that keeps the orbits off
   * it. Sized by area, so a wide logo is not a tiny one; without a logo, the label's initials. */
  const logoMaps = new Map<string, THREE.CanvasTexture>();
  function logoMap(label: string): THREE.CanvasTexture {
    const src = config.icons[label];
    const letters = config.orgs[label] ?? initials(label);
    const key = src ?? `#${letters}`;
    const known = logoMaps.get(key);
    if (known) return known;
    const N = 256;
    const BOX = N * 0.72;
    const square = () => {
      const c = document.createElement('canvas');
      c.width = c.height = N;
      return c;
    };
    const canvas = square();
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    logoMaps.set(key, tex);
    const paint = (mark: HTMLCanvasElement) => {
      const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
      const bg = css('--bg') || '#07080b';
      const patch = ctx.createRadialGradient(N / 2, N / 2, N * 0.34, N / 2, N / 2, N / 2);
      patch.addColorStop(0, bg);
      patch.addColorStop(1, `${bg}00`);
      ctx.fillStyle = patch;
      ctx.fillRect(0, 0, N, N);
      ctx.drawImage(mark, 0, 0);
      tex.needsUpdate = true;
    };
    const mark = square();
    const ctx = mark.getContext('2d') as CanvasRenderingContext2D;
    if (src) {
      const img = new Image();
      img.onload = () => {
        const iw = img.naturalWidth || 1;
        const ih = img.naturalHeight || 1;
        const k = Math.min((BOX * 0.76) / Math.sqrt(iw * ih), BOX / Math.max(iw, ih));
        ctx.drawImage(img, (N - iw * k) / 2, (N - ih * k) / 2, iw * k, ih * k);
        if (mono.has(label)) {
          ctx.globalCompositeOperation = 'source-in';
          ctx.fillStyle = css('--accent') || '#c8f051';
          ctx.fillRect(0, 0, N, N);
        }
        paint(mark);
      };
      img.src = src;
    } else {
      const font = '600 104px "JetBrains Mono"';
      const write = () => {
        ctx.font = `${font}, monospace`;
        ctx.fillStyle = css('--fg') || '#e9edf2';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(letters, N / 2, N / 2 + 6);
        paint(mark);
      };
      void document.fonts.load(font).then(write, write);
    }
    return tex;
  }
  const glow = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d') as CanvasRenderingContext2D;
    const g = ctx.createRadialGradient(64, 64, 22, 64, 64, 64);
    g.addColorStop(0, '#fff');
    g.addColorStop(1, '#fff0');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();

  let planets: Planet[] = [];
  let planetPts: THREE.Points | null = null;
  /** The sun, its glow and its belt: what the closed porthole's badge has no room for. */
  let sun = new THREE.Group();
  let belt: THREE.Points | null = null;
  /** The camera's azimuth the system was built to face; the porthole looks from there. */
  let sysTh = 0;
  /** The system's own clock: it holds still while a planet is pointed at. */
  let sysTime = 0;
  function clear(group: THREE.Group) {
    group.traverse((o) => {
      if (o instanceof THREE.Sprite) o.material.dispose();
      else if (o instanceof THREE.Points || o instanceof THREE.Line || o instanceof THREE.Mesh) {
        o.geometry.dispose();
        const m = o.material as THREE.Material;
        m.dispose();
        const at = materials.indexOf(m);
        if (at >= 0) materials.splice(at, 1);
      }
    });
    group.clear();
  }
  function buildSun(rnd: () => number) {
    sun = new THREE.Group();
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
        map: glow,
        color: shared.uAcc.value,
        opacity: 0.16,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    halo.scale.setScalar(SUN_R * 4);
    sun.add(ball, halo, skin);
  }
  /** `th`: the azimuth the dive arrives from, which the system faces. */
  function buildSystem(i: number, sys: GalaxySystem, th: number) {
    clear(systemGroup);
    const D = detail(i);
    const orbit = orbitFor(
      ids[i] as string,
      sys,
      D.systems,
      config.uses,
      (t) => config.tools[t] ?? t,
    );
    const rnd = rng(sys.label.length * 31 + i);
    // the orbits lean on screen as the porthole sees them: a turn about the line of sight
    sysTh = th;
    systemGroup.quaternion.setFromAxisAngle(
      new THREE.Vector3(Math.cos(sysTh), 0, Math.sin(sysTh)),
      -LEAN,
    );
    buildSun(rnd);
    const b = { p: [] as number[], g: [] as number[], s: [] as number[], c: [] as number[] };
    for (let j = 0; j < 170; j++) {
      const t = rnd() * TAU;
      const r = SUN_R * (1.26 + rnd() * 0.26);
      b.p.push(Math.cos(t) * r, (rnd() - 0.5) * 0.36, Math.sin(t) * r);
      b.g.push(Math.floor(rnd() * GLYPHS.length));
      b.s.push(rnd() < 0.55 ? 1.6 + rnd() * 0.8 : 0.5 + rnd() * 0.7);
      b.c.push(rnd() < 0.3 ? 1 : 0);
    }
    belt = sprite(
      b.p,
      b.g,
      b.s,
      b.g.map(() => 1),
      b.c,
      { far: 400, alpha: 0.6 },
    );
    systemGroup.add(sun, belt);
    const phase = rnd() * TAU;
    planets = orbit.map((o, j) => {
      const r = 6.4 + j * 2.1;
      const tilt = new THREE.Euler((rnd() - 0.5) * 0.09, 0, (rnd() - 0.5) * 0.09);
      const holder = new THREE.Group();
      holder.rotation.copy(tilt);
      const ring = new THREE.EllipseCurve(0, 0, r, r)
        .getPoints(128)
        .map((p) => new THREE.Vector3(p.x, 0, p.y));
      const loop = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(ring),
        lineMat(0.24),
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
          map: logoMap(o.label),
          transparent: true,
          depthWrite: false,
        }),
      );
      logo.renderOrder = 10; // over the orbits and the belt, so its patch keeps them off it
      systemGroup.add(holder, logo);
      return {
        ...o,
        r,
        tilt,
        // one speed for all, evenly apart: no two logos ever end up on top of each other
        phase: phase + (j * TAU) / orbit.length + (j % 2 ? 0.35 : 0),
        pos: new THREE.Vector3(),
        logo,
        loop,
        wake,
      };
    });
    planetPts = sprite(
      planets.flatMap(() => [0, 0, 0]),
      planets.map(() => 0),
      planets.map(() => 10),
      planets.map(() => 0),
      planets.map(() => 0),
    );
    planetPts.frustumCulled = false;
    systemGroup.add(planetPts);
  }
  /** Moves the planets, and folds the system into the badge as the porthole closes (`k`): the
   * sun gives way to the window's logo (or stays, small, without one) and the logos to dots. */
  function tickSystem(k: number, hot: Planet | null) {
    if (!planetPts || !belt) return;
    const a = planetPts.geometry.attributes.position as THREE.BufferAttribute;
    const has = !!config.icons[state.sys?.label ?? ''];
    sun.scale.setScalar(Math.max(0.001, has ? 1 - k : 1 + k * 0.7));
    set(belt, 'uAlpha', 0.6 * (1 - k));
    set(planetPts, 'uAlpha', k);
    planets.forEach((p, j) => {
      const ang = p.phase + sysTime * 0.12;
      p.pos.set(Math.cos(ang) * p.r, 0, Math.sin(ang) * p.r).applyEuler(p.tilt);
      a.setXYZ(j, p.pos.x, p.pos.y, p.pos.z);
      p.wake.rotation.y = -ang;
      p.logo.position.copy(p.pos);
      p.pos.applyQuaternion(systemGroup.quaternion);
      const on = p === hot;
      // 0 on the far side of its orbit, 1 on the near one
      const near = (p.pos.x * Math.cos(rig.th) + p.pos.z * Math.sin(rig.th)) / p.r / 2 + 0.5;
      p.logo.scale.setScalar(Math.max(0.001, LOGO_SIZE * (on ? 1.18 : 1) * (1 - k)));
      p.logo.material.opacity = on ? 1 : lerp(0.55, 1, near);
      // pointed at by its link, it shows even behind the sun
      p.logo.material.depthTest = !on;
      const line = uni(p.loop as unknown as THREE.LineSegments);
      (line.uAlpha as THREE.IUniform).value = on ? 0.75 : lerp(0.24, 0.6, k);
      (line.uCol as THREE.IUniform).value = on ? shared.uAcc.value : ORBIT_COL;
    });
    a.needsUpdate = true;
  }
  const ORBIT_COL = new THREE.Color('#9aa3b0');

  // ---------------------------------------------------------------- camera rig
  let W = 0;
  let H = 0;
  const sky = { top: 0, bottom: 0 };
  /** The home on this screen (`settlePlaces`): where its galaxies are and how its camera moves. */
  let home: Home = settleHome(ids, { w: 1440, h: 900 }, { top: 66, bottom: 827 }, 0);
  /** The home's camera beyond where it points: how near the visitor went, whether it is on its way
   * back to the opening view, and its own slow turn (how much of it, and which way). */
  const orbit = { zoom: 1, back: false, turn: 0, dir: 1 };
  const rig = {
    target: new THREE.Vector3(),
    r: 0,
    th: home.cam.th,
    ph: home.cam.ph,
    vt: 0,
    vp: 0,
    ox: 0,
    oy: 0,
    /** Its bank (radians), only during a dive. */
    roll: 0,
  };
  const goal = { r: 0, ox: 0, oy: 0, fov: GAL_FOV };
  const galView = () =>
    (mobile() ? 190 : 95 * Math.max(1, GAL_SKY / Math.max(1, stage.w))) * GAL_LENS;
  const sysView = () => (mobile() ? 60 : 36);
  /** How far the home's camera stands: enough for every name to stay in the free sky. */
  const homeR = () => home.view.r * fitAt(home, rig.th, rig.ph, sizes.labels) * orbit.zoom;
  const R_LIMITS = (lv: 1 | 2): [number, number] =>
    lv === 1 ? [galView() * 0.55, galView() * 1.8] : [sysView() * 0.5, sysView() * 2];
  const dock = () =>
    Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dock-h')) || 0;
  const homeOffset = (): [number, number] => [
    0,
    // upright, or taller than the window (a phone on its side): the middle of the free sky
    W < H || H > innerHeight ? (H - sky.top - sky.bottom) / 2 + (W < 600 ? 24 : 0) : dock() / 2,
  ];
  /** Where the camera rests: on the centre of the sky the panel leaves free (it sits on the right;
   * a sheet at the bottom on a phone). */
  function aim() {
    // beside its panel, or on the screen's centre for the reader window
    hero.dataset.land = state.lv > 0 && centred ? 'centre' : 'panel';
    if (state.lv === 0) {
      [goal.ox, goal.oy] = homeOffset();
      if (!anim) goal.r = homeR();
    } else if (centred) {
      // the screen's centre, where the window's line is drawn
      const h = hero.getBoundingClientRect();
      goal.ox = W / 2 - (innerWidth / 2 - h.left);
      goal.oy = H / 2 - (innerHeight / 2 - h.top);
      if (!anim) goal.r = state.lv === 1 ? galView() : sysView();
    } else {
      goal.ox = mobile() ? 0 : Math.min(440, W) / 2;
      goal.oy = mobile() ? H * 0.22 : dock() / 2;
      if (!anim) goal.r = state.lv === 1 ? galView() : sysView();
    }
  }
  /** Puts the galaxies round the name, in the sky the header and the dock leave free, and each
   * disc on the plane they share, seen from the height an open one is (`GAL_PH`). From there on
   * they are things that turn with the rest. */
  function settlePlaces() {
    const { shape } = home;
    home = settleHome(ids, { w: W, h: H }, { ...sky }, homeOffset()[1]);
    const { th, ph } = home.cam;
    const { r } = home.view;
    const eye = tmpEye.set(Math.cos(th), 0, Math.sin(th)).multiplyScalar(r * Math.sin(ph));
    eye.y = r * Math.cos(ph);
    for (const g of galaxies) {
      const spot = home.spots[g.i] as Home['spots'][number];
      g.k = spot.k;
      g.group.scale.setScalar(spot.k);
      const { x, y, z } = face;
      z.copy(eye)
        .sub(tmpAt.set(...spot.at))
        .normalize();
      x.crossVectors(UP, z).normalize();
      y.crossVectors(z, x);
      g.group.quaternion
        .setFromRotationMatrix(faceM.makeBasis(x, y, z))
        .multiply(faceQ.setFromAxisAngle(face.z.set(0, 0, 1), ROLL[g.i] ?? 0))
        .multiply(
          faceQ.setFromAxisAngle(face.x.set(1, 0, 0), Math.PI / 2 - GAL_PH + (LIFT[g.i] ?? 0)),
        )
        .multiply(faceQ.setFromAxisAngle(UP, th - Math.PI / 2));
    }
    // another composition (a phone turned on its side) starts from its own resting view
    if (home.shape !== shape || !rig.r) {
      orbit.zoom = 1;
      stash = { th, ph, r };
      if (state.lv === 0 && !anim) Object.assign(rig, { th, ph, vt: 0, vp: 0 });
    }
    placeGalaxies(state.lv === 0 ? rig.th : stash.th);
    drawLines();
    preview.resize();
  }
  /** Stands the galaxies where they are with the camera at `th` (`standAt`). */
  function placeGalaxies(th: number) {
    standAt(home, th).forEach((at, i) => {
      (centers[i] as THREE.Vector3).set(...at);
      galaxies[i]?.group.position.set(...at);
    });
  }
  const face = { x: new THREE.Vector3(), y: new THREE.Vector3(), z: new THREE.Vector3() };
  const faceM = new THREE.Matrix4();
  const faceQ = new THREE.Quaternion();
  const tmpEye = new THREE.Vector3();
  const tmpAt = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  function resize() {
    W = hero.clientWidth;
    H = hero.clientHeight;
    renderer.setSize(W, H, false);
    renderer.getDrawingBufferSize(shared.uRes.value);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    measure();
    measureStage();
    settlePlaces();
    aim();
    // the opening comes in from far away
    if (!rig.r) rig.r = goal.r * (reduce ? 1 : 2.5);
    // where the page has nothing to scroll, a finger turns the universe up and down too
    const touch = H > innerHeight ? '' : 'none';
    for (const el of [canvas, ...labels]) el.style.touchAction = touch;
  }
  const lensTan = () => Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const TAN = lensTan();
  camera.fov = GAL_FOV;
  function placeCamera() {
    const t = rig.target;
    const s = Math.sin(rig.ph);
    camera.position.set(
      t.x + rig.r * s * Math.cos(rig.th),
      t.y + rig.r * Math.cos(rig.ph),
      t.z + rig.r * s * Math.sin(rig.th),
    );
    camera.lookAt(t);
    if (rig.roll) camera.rotateZ(rig.roll);
    const tan = lensTan();
    shared.uZoom.value = TAN / tan;
    shared.uUnit.value = (H * shared.uPx.value) / (2 * tan);
    camera.setViewOffset(W, H, rig.ox, rig.oy, W, H);
    // `project` runs before the render: with the last frame's matrices the labels trail the scene
    camera.updateMatrixWorld();
  }

  // ---------------------------------------------------------------- DOM
  const labels = ids.map((id) => $<HTMLAnchorElement>(`a.lbl[data-c="${id}"]`));
  const items = labels.map((l) => l.parentElement as HTMLElement);
  const preview = createPreview(items, reduce);
  /** Back to the opening view; it stands in for the hint while the view is another. */
  const homeView = $<HTMLButtonElement>('[data-home-view]');
  const panels = ids.map((id) => document.getElementById(`p-${id}`) as HTMLElement);
  const core = $<HTMLButtonElement>('[data-core]');
  const coreBox = $<HTMLElement>('[data-core-box]');
  const dockEl = document.querySelector<HTMLElement>('.dock');
  const layer = $<HTMLElement>('[data-layer]');
  const flash = $<HTMLElement>('[data-flash]');
  const bar = document.querySelector<HTMLElement>('header.bar');
  const sizes = { core: [0, 0], labels: [] as Size[] };
  const measure = () => {
    sky.top = (bar?.offsetHeight ?? 0) + 8;
    // the dock is fixed over the hero; until its script shows it, the hero's own floor
    sky.bottom = (dockEl?.offsetHeight ? dockEl.offsetTop : H) - 8;
    sizes.core = [coreBox.offsetWidth, coreBox.offsetHeight];
    sizes.labels = labels.map((l): Size => [l.offsetWidth, l.offsetHeight]);
  };
  const sizeRo = new ResizeObserver(() => {
    measure();
    settlePlaces();
    if (state.lv === 0) [goal.ox, goal.oy] = homeOffset();
  });
  for (const el of [coreBox, bar, ...labels, dockEl]) {
    if (el) sizeRo.observe(el);
  }

  const ac = new AbortController();
  const on = <E extends Event>(el: EventTarget, type: string, fn: (e: E) => void) =>
    el.addEventListener(type, fn as EventListener, { signal: ac.signal });
  const touched = () => {
    hero.dataset.touched = 'true';
  };

  // ---------------------------------------------------------------- state machine {lv, sec, sys}
  /** `arm`: the open category of a crowded galaxy, -1 while its categories show. */
  type State = {
    lv: 0 | 1 | 2;
    sec: number;
    sys: (GalaxySystem & { pos: THREE.Vector3 }) | null;
    arm: number;
  };
  let state: State = { lv: 0, sec: -1, sys: null, arm: -1 };
  /** 0: a crowded galaxy shows its categories; 1: the open one's systems along its arm. */
  let catMix = 0;
  type Anim = {
    f: (p: number) => void;
    dur: number;
    from: number;
    to: number;
    t: number;
    done?: () => void;
  };
  let anim: Anim | null = null;
  let shown: 0 | 1 | 2 = 0;
  let stash = { th: rig.th, ph: rig.ph, r: home.view.r };
  /** The trip that led to the open system; leaving it goes back the same way. */
  let dive: Dive | null = null;
  /** How far a galaxy's names have stepped aside for a dive. */
  let diveNames = 0;
  /** What the reader window opens on is at the screen's centre: a system always, a galaxy while
   * its window is open (otherwise it is beside its panel). */
  let centred = false;
  const ORIGIN = new THREE.Vector3();

  function play(f: (p: number) => void, dur: number, from: number, to: number, done?: () => void) {
    if (reduce) {
      f(to);
      done?.();
      return;
    }
    anim = { f, dur, from, to, t: 0, done };
  }
  function show(lv: 0 | 1 | 2) {
    shown = lv;
    universe.visible = lv === 0;
    // the home's camera stands further back, so its sky is as much larger
    field.scale.setScalar(lv === 0 ? GAL_LENS : 1);
    galaxyGroup.visible = lv >= 1;
    hero.dataset.lv = String(lv);
    hero.classList.toggle('is-open', lv > 0);
  }

  /** Universe ⇄ galaxy, the warp jump; the cut between levels hides in the flash at p = .5. */
  const warpF = (i: number, s: typeof stash) => (p: number) => {
    const D = detail(i);
    const c = centers[i] as THREE.Vector3;
    if (p < 0.5) {
      const q = p / 0.5;
      show(0);
      rig.th = s.th;
      rig.ph = s.ph;
      rig.target.lerpVectors(ORIGIN, c, ease(q));
      rig.r = s.r + (2.5 - s.r) * q ** 2.4;
      shared.uWarp.value = q * q;
      set(D.pts, 'uReveal', 0);
    } else {
      const q = (p - 0.5) / 0.5;
      show(1);
      if (!anim || anim.to === 1) rig.ph = GAL_PH;
      rig.target.set(0, 0, 0);
      const far = 260 * GAL_LENS;
      rig.r = far + (galView() - far) * easeOut(q);
      shared.uWarp.value = 1 - sm(0, 0.7, q);
      set(D.pts, 'uReveal', sm(0.05, 1, q));
    }
    // it opens the lens on the way in, so the galaxy rushes past
    camera.fov = p < 0.5 ? lerp(GAL_FOV, FOV, p / 0.5) : GAL_FOV;
    flash.style.opacity = String(Math.max(0, 1 - Math.abs(p - 0.5) / 0.07) * 0.85);
  };
  /** The star a dive goes to while it is only a point: its sun takes over once it is larger. */
  const beacon = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glow,
      color: shared.uSig.value,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      sizeAttenuation: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  beacon.visible = false;
  scene.add(beacon);
  const eye = new THREE.Vector3();
  const eyeAt = new THREE.Vector3();
  const eyeM = new THREE.Matrix4();
  const eyeQ = new THREE.Quaternion();
  const eyeRoll = new THREE.Quaternion();
  const views = { now: new THREE.Matrix4(), was: new THREE.Matrix4() };
  /** The galaxy as the camera sees it from a trip's pose, in the galaxy's own units. */
  function viewFrom(at: Orbiting & { look: Vec; roll: number }, out: THREE.Matrix4) {
    const { look, th, ph, r, roll } = at;
    eyeAt.set(...look);
    const s = Math.sin(ph);
    eye.set(s * Math.cos(th), Math.cos(ph), s * Math.sin(th)).multiplyScalar(r);
    eye.add(eyeAt);
    eyeQ.setFromRotationMatrix(eyeM.lookAt(eye, eyeAt, UP));
    eyeQ.multiply(eyeRoll.setFromAxisAngle(face.z.set(0, 0, 1), roll));
    out.compose(eye, eyeQ, face.x.set(1, 1, 1)).invert();
  }
  function trailsOf(D: Detail) {
    D.trails ??= createTrails(D.pts, mat);
    galaxyGroup.add(D.trails.lines);
    return D.trails;
  }
  /** Puts the camera at a pose of a trip and the galaxy as it looks from there, `depth` into the
   * dive to the star at `F` (0 over the galaxy, 1 at its system). The world grows round the star and
   * the camera steps back as much; returns by how much. */
  function goThrough(
    D: Detail,
    F: THREE.Vector3,
    at: Orbiting & { look: Vec; roll: number },
    depth: number,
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
    galaxyGroup.scale.setScalar(grow);
    galaxyGroup.position.copy(F).multiplyScalar(1 - grow);
    (uni(D.pts).uFocus as THREE.IUniform).value.copy(F);
    set(D.pts, 'uGrow', grow);
    set(D.pts, 'uFade', look.galaxy);
    set(D.pts, 'uTrip', look.trip);
    set(D.pts, 'uLime', look.lime);
    set(D.pts, 'uWave', waveAt(depth, at.r));
    D.pts.visible = look.galaxy > 0;
    diveNames = look.names;
    return grow;
  }
  /** Galaxy ⇄ system, the dive (dive.ts): the galaxy holds still and the camera goes through it.
   * `back`: `p` runs down to 0, so the trails point the other way. */
  const diveF = (i: number, arm: number, d: Dive, back = false) => {
    const D = detail(i);
    const { tick } = trailsOf(D);
    const F = new THREE.Vector3(...d.star);
    const ago = (back ? -1 : 1) * (TRAIL / (back ? CLIMB : DIVE));
    beacon.position.copy(F);
    return (p: number) => {
      const at = divePose(d, p);
      const look = diveLook(p);
      const grow = goThrough(D, F, at, p);
      camera.fov = lerp(GAL_FOV, FOV, at.lens);
      viewFrom(at, views.now);
      viewFrom(divePose(d, p - ago), views.was);
      tick({ alpha: look.trail, time: galTime, arm, ...views });
      const size = SYSTEM_K * grow;
      systemGroup.position.copy(F);
      systemGroup.scale.setScalar(size);
      systemGroup.visible = p > 0.02;
      if (belt) set(belt, 'uGrow', size);
      const sunPx = (SUN_R * size * H) / (rig.r * 2 * lensTan());
      const lit = look.names * (1 - sm(9, 34, sunPx));
      beacon.visible = lit > 0;
      beacon.material.opacity = lit;
      beacon.scale.setScalar(0.03 * lerp(0.6, 1, lit) * (lensTan() / TAN));
      show(p > 0.6 ? 2 : 1);
    };
  };
  /** A dive is over: the galaxy is as its own level expects it (hidden, if it led to a system). */
  function endDive(i: number) {
    const D = detail(i);
    rig.roll = 0;
    beacon.visible = false;
    D.trails?.lines.removeFromParent();
    galaxyGroup.scale.setScalar(1);
    galaxyGroup.position.set(0, 0, 0);
    for (const k of ['uGrow', 'uFade']) set(D.pts, k, 1);
    for (const k of ['uTrip', 'uLime', 'uWave']) set(D.pts, k, 0);
  }

  function openPanel(el: HTMLElement) {
    el.hidden = false;
    requestAnimationFrame(() => el.classList.add('open'));
    el.querySelector<HTMLElement>('[data-back]')?.focus({ preventScroll: true });
  }
  function closePanel(el: HTMLElement, now = false) {
    el.classList.remove('open');
    if (now) el.hidden = true;
  }

  /** `then` runs once the galaxy's panel is open: the reader window, on a route's way in. */
  function enterGalaxy(i: number, then?: () => void) {
    if (anim || i < 0) return;
    if (state.lv === 2) return;
    if (state.lv === 1) {
      if (state.sec === i) return;
      // another galaxy from inside one: go home first, then jump
      back(() => enterGalaxy(i, then));
      return;
    }
    const page = pageFor({ sec: ids[i] as SectionId }, config.hrefs, config.base, config.projects);
    if (page) reader.prefetch(page.url);
    touched();
    over = focused = -1;
    orbit.back = false;
    stash = { th: rig.th, ph: rig.ph, r: rig.r };
    // it goes on turning from where the small one is
    galTime = shared.uTime.value;
    const D = detail(i);
    clearHead();
    galaxyGroup.clear();
    galaxyGroup.add(D.pts);
    D.pts.visible = true;
    for (const s of D.systems) place3(s, s.pos, D);
    state = { lv: 1, sec: i, sys: null, arm: -1 };
    // the window is not open yet; the camera settles where the galaxy rests during the jump
    centred = false;
    aim();
    catMix = 0;
    set(D.pts, 'uArmDim', 0);
    set(D.pts, 'uArmSel', -1);
    for (const c of D.cats) place3(c, c.pos, D);
    buildLayer(1);
    play(warpF(i, stash), 1.5, 0, 1, () => {
      shared.uWarp.value = 0;
      aim();
      openPanel(panels[i] as HTMLElement);
      then?.();
    });
  }
  /** Picked by the visitor, a system opens straight into the reader window once it lands. It has
   * no other view: leaving the window climbs back to its galaxy (`climb`). */
  function enterSystem(sys: GalaxySystem & { pos: THREE.Vector3 }, then?: () => void) {
    if (anim || state.lv !== 1) return;
    const i = state.sec;
    const route: Route = { sec: ids[i] as SectionId, sys: sys.label };
    const page = pageFor(route, config.hrefs, config.base, config.projects);
    if (page) reader.prefetch(page.url);
    const done = then ?? (() => read(route, 'push'));
    closePanel(panels[i] as HTMLElement);
    // from its window's head: back to the galaxy's own lens, and as far away as keeps its size
    if (camera.fov !== GAL_FOV) {
      rig.r *= lensTan() / Math.tan((GAL_FOV * Math.PI) / 360);
      camera.fov = GAL_FOV;
      // the dive goes through the level's own galaxy: two at once would halve its frames
      head.mix = 0;
    }
    const trip = diveTo(
      sys.pos.toArray(),
      { th: rig.th, ph: rig.ph, r: rig.r },
      { ph: PORT_PH, r: sysView() * SYSTEM_K },
    );
    dive = trip;
    buildSystem(i, sys, trip.to.th);
    state = { lv: 2, sec: i, sys, arm: state.arm };
    centred = true;
    aim();
    buildLayer(2);
    // The window opens just before the system comes to rest: its line is drawn through the
    // system as it lands, and the system then rides up into the porthole (framePort).
    let opened = false;
    const open = () => {
      if (opened) return;
      opened = true;
      done();
    };
    const go = diveF(i, sys.a, trip);
    play(
      (p) => {
        go(p);
        if (p >= 1 - RIDE_DELAY / 1000 / DIVE) open();
      },
      DIVE,
      0,
      1,
      () => {
        endDive(i);
        (panels[i] as HTMLElement).hidden = true;
        aim();
        open();
      },
    );
  }
  /** A category ⇄ its systems, inside the galaxy: no camera move, only the arms and chips. */
  const catF = (i: number) => (p: number) => {
    catMix = p;
    set(detail(i).pts, 'uArmDim', ease(p));
  };
  /** Focuses a chip that is only now showing: until the next frame it is still hidden, and a
   * hidden button takes no focus (with reduced motion there is no frame in between). */
  function focusChip(t: Tag | undefined) {
    if (!t) return;
    t.el.style.visibility = '';
    t.el.focus({ preventScroll: true });
  }
  function enterCategory(a: number, then?: () => void) {
    if (anim || state.lv !== 1 || state.arm === a) return;
    const i = state.sec;
    const D = detail(i);
    if (!catFor(D, { a })) return;
    touched();
    const only = onlyOf(D, a);
    if (only) {
      enterSystem(only, then);
      return;
    }
    state = { ...state, arm: a };
    set(D.pts, 'uArmSel', a);
    syncArm();
    play(catF(i), 0.7, 0, 1, () => {
      focusChip(tags.find((t) => t.kind === 'sys' && t.s?.a === a));
      then?.();
    });
  }
  function leaveCategory(then?: () => void) {
    const { sec: i, arm: a } = state;
    play(catF(i), 0.5, 1, 0, () => {
      state = { ...state, arm: -1 };
      syncArm();
      focusChip(tags.find((t) => t.kind === 'cat' && t.c?.a === a));
      then?.();
    });
  }
  function back(then?: () => void) {
    if (anim) return;
    if (state.lv === 2 && dive) {
      const { sec: i, sys } = state;
      centred = false;
      state = { lv: 1, sec: i, sys: null, arm: state.arm };
      aim();
      buildLayer(1);
      const go = diveF(i, sys?.a ?? 0, dive, true);
      // the window's porthole saw the system through its own lens, as small as a badge once read:
      // the climb starts from that size, rather than cut to the dive's
      const seen = { fov: camera.fov, size: rig.r * lensTan() };
      play(
        (p) => {
          go(p);
          const w = ease(sm(0.72, 1, p));
          if (!w) return;
          const size = Math.exp(lerp(Math.log(rig.r * lensTan()), Math.log(seen.size), w));
          camera.fov = lerp(camera.fov, seen.fov, w);
          rig.r = size / lensTan();
        },
        CLIMB,
        1,
        0,
        () => {
          endDive(i);
          systemGroup.visible = false;
          aim();
          openPanel(panels[i] as HTMLElement);
          // a category's only system was entered from its category's chip
          if (sys && onlyOf(detail(i), sys.a))
            focusChip(tags.find((t) => t.kind === 'cat' && t.c?.a === sys.a));
          else focusChip(tags.find((t) => t.kind === 'sys' && t.s?.label === sys?.label));
          then?.();
        },
      );
    } else if (state.lv === 1 && state.arm >= 0) {
      leaveCategory(then);
    } else if (state.lv === 1) {
      const i = state.sec;
      closePanel(panels[i] as HTMLElement);
      state = { lv: 0, sec: -1, sys: null, arm: -1 };
      buildLayer(0);
      play(warpF(i, stash), 1.3, 1, 0, () => {
        shared.uWarp.value = 0;
        aim();
        labels[i]?.focus({ preventScroll: true });
        (panels[i] as HTMLElement).hidden = true;
        then?.();
      });
    }
  }

  // the systems layer: system buttons and arm names in a galaxy, planet names in a system
  type Tag = {
    el: HTMLElement;
    kind: 'arm' | 'sys' | 'cat' | 'gcore' | 'planet';
    a?: number;
    s?: Detail['systems'][number];
    /** a system's place on its arm (`k` of `n`): the order it appears in from its category */
    k?: number;
    /** its chip's size (px) and its current nudge up or down, off its neighbours */
    w?: number;
    h?: number;
    dy?: number;
    /** in a column: its top on screen and the widest it may be */
    y?: number;
    max?: number;
    /** whether it shows, and where `unstack` or `columnOf` put it */
    lit?: boolean;
    box?: Box;
    n?: number;
    c?: Detail['cats'][number];
    p?: Planet;
  };
  let tags: Tag[] = [];
  let crumb: HTMLElement | null = null;
  function buildLayer(lv: 0 | 1 | 2) {
    layer.replaceChildren();
    tags = [];
    if (lv === 0 || state.sec < 0) return;
    const D = detail(state.sec);
    if (lv === 1) {
      measureStage();
      const gc = document.createElement('div');
      gc.className = 'gcore';
      gc.textContent = config.names[state.sec] ?? ids[state.sec] ?? '';
      crumb = document.createElement('small');
      gc.append(crumb);
      layer.append(gc);
      tags.push({ el: gc, kind: 'gcore' });
      // a crowded galaxy names its arms on category chips; the others name them at the tips
      if (D.grouped)
        for (const c of D.cats) {
          const el = document.createElement('button');
          el.type = 'button';
          el.className = 'sys cat';
          el.dataset.cat = c.name;
          el.textContent = c.name;
          const n = document.createElement('small');
          n.textContent = String(c.count);
          el.append(n);
          on(el, 'click', () => enterCategory(c.a));
          on(el, 'mouseenter', () => (catHover = c.name));
          on(el, 'mouseleave', () => (catHover = ''));
          on(el, 'focus', () => (catHover = c.name));
          on(el, 'blur', () => (catHover = ''));
          layer.append(el);
          tags.push({ el, kind: 'cat', c });
        }
      else if (ids[state.sec] !== 'about')
        D.arms.forEach((arm, a) => {
          const el = document.createElement('div');
          el.className = 'arm';
          el.textContent = `// ${arm.name}`;
          layer.append(el);
          tags.push({ el, kind: 'arm', a });
        });
      for (const s of D.systems) {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'sys';
        el.dataset.sys = s.label;
        const name = document.createElement('span');
        name.className = 'nm';
        name.textContent = s.label;
        el.append(name);
        withIcon(el, s.label, 'has-ic');
        on(el, 'click', () => enterSystem(s));
        on(el, 'mouseenter', () => (sysHover = s.label));
        on(el, 'mouseleave', () => (sysHover = ''));
        on(el, 'focus', () => (sysHover = s.label));
        on(el, 'blur', () => (sysHover = ''));
        layer.append(el);
        const mates = D.systems.filter((x) => x.a === s.a);
        tags.push({ el, kind: 'sys', s, k: mates.indexOf(s), n: mates.length });
      }
      syncArm();
    } else {
      for (const p of planets) {
        const el = document.createElement('div');
        el.className = 'planet';
        el.textContent = p.label;
        layer.append(el);
        tags.push({ el, kind: 'planet', p });
      }
    }
  }
  /** The open category, everywhere but the scene: the hero's data-arm, the core's crumb, the
   * panel's back button and its row for that category, and which chips take focus. */
  function syncArm() {
    const D = state.sec > -1 ? detail(state.sec) : null;
    const open = D && state.arm >= 0 ? (D.arms[state.arm]?.name ?? '') : '';
    hero.dataset.arm = open;
    if (crumb) crumb.textContent = open ? `/ ${open}` : '';
    const panel = panels[state.sec];
    if (panel) {
      for (const b of panel.querySelectorAll<HTMLElement>('[data-back]')) {
        b.dataset.label ??= b.textContent?.trim() ?? '';
        b.textContent = open ? config.copy.cats : (b.dataset.label as string);
      }
      for (const el of panel.querySelectorAll<HTMLElement>('[data-arm]'))
        el.classList.toggle('on', el.dataset.arm === open);
    }
    for (const t of tags) {
      if (t.kind === 'cat' && t.c) {
        t.el.inert = state.arm >= 0;
        // a category of one system opens a window: it has nothing to expand
        if (D && !onlyOf(D, t.c.a)) t.el.setAttribute('aria-expanded', String(t.c.a === state.arm));
      } else if (t.kind === 'sys' && t.s && D?.grouped)
        // a system on its own steps aside, like the other chips, while a category is open
        t.el.inert = catFor(D, t.s) ? t.s.a !== state.arm : state.arm >= 0;
    }
  }
  // ---------------------------------------------------------------- reader window
  const dialog = root.querySelector('[data-reader]') as HTMLDialogElement;
  /** The planet pointed at: on the scene, in the porthole, or through its link in the window. */
  let hotPlanet: Planet | null = null;
  let linked = '';
  const AWAY = { x: -1e4, y: -1e4 };
  let portPointer = AWAY;
  /** Where a link inside the window leads in the universe, if it does. */
  function routeOf(url: URL): Route | null {
    // a tool chip (`/projects/?tool=llms`) is that tool's system in the stack galaxy
    const tool = config.tools[url.searchParams.get('tool') ?? ''];
    return tool
      ? { sec: 'stack', sys: tool }
      : routeOfLink(url.pathname, url.hash, config.base, config.projects);
  }
  const orbitRoute = (sec: SectionId, o: Orbit): Route => ({
    sec: o.kind === 'project' ? 'projects' : o.kind === 'tool' ? 'stack' : sec,
    sys: o.label,
  });
  /** The route the window shows (its hash is in the URL while it is open). */
  let reading: Route | null = null;
  const reader = createReader(dialog, {
    onPoint(url) {
      linked = (url && routeOf(url)?.sys) || '';
    },
    onAim(e) {
      portPointer = e ? local(e) : AWAY;
    },
    onPick() {
      if (!hotPlanet) return;
      goTo(orbitRoute(ids[state.sec] as SectionId, hotPlanet));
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
      if (!anim || gliding) {
        centred = false;
        aim();
      }
      setRunning();
      if (quiet) return;
      // the visitor left: the URL forgets the route, and they end up in the galaxy
      // (never Back: an earlier entry may be another route, and would travel there)
      if (sameRoute(parseHash(location.hash), r))
        history.replaceState(null, '', location.pathname + location.search);
      // the climb from a system hands the focus to its chip
      if (r?.sys) return;
      panels[state.sec]?.querySelector<HTMLElement>('.go')?.focus({ preventScroll: true });
    },
    onLeave: () => climb(),
  });
  /** A system is only seen through its window: once that closes, up to its galaxy. The window opens
   * just before the system lands, so the climb may have to wait for it. */
  let climbing = false;
  function climb() {
    climbing = true;
    const go = () => {
      // already up, or another window opened meanwhile
      if (!climbing || state.lv !== 2) return;
      if (anim) {
        setTimeout(go, 60);
        return;
      }
      climbing = false;
      back();
    };
    go();
  }

  /** The about window's text, one element for all its routes so that its columns shrink and grow
   * in place: with a topic open they are the way to the others, and its own leads back. */
  let aboutEl: HTMLElement | null = null;
  function aboutView(topic?: string): HTMLElement | null {
    const template = root.querySelector<HTMLTemplateElement>('[data-about-reader]');
    aboutEl ??= (template?.content.firstElementChild?.cloneNode(true) as HTMLElement) ?? null;
    if (!aboutEl) return null;
    aboutEl.classList.toggle('all', !topic);
    for (const a of aboutEl.querySelectorAll<HTMLAnchorElement>('[data-about-topic]')) {
      const label = a.dataset.aboutTopic ?? '';
      const open = label === topic;
      a.href = toHash(open ? { sec: 'about' } : { sec: 'about', sys: label });
      if (open) {
        a.setAttribute('aria-current', 'page');
        a.setAttribute('aria-label', `${label}, ${aboutEl.dataset.overview}`);
      } else {
        a.removeAttribute('aria-current');
        a.removeAttribute('aria-label');
      }
    }
    for (const section of aboutEl.querySelectorAll<HTMLElement>('[data-topic]'))
      section.hidden = section.dataset.topic !== topic;
    return aboutEl;
  }

  function viewFor(r: Route): ReaderView {
    const i = ids.indexOf(r.sec);
    const name = config.names[i] ?? r.sec;
    const page = pageFor(r, config.hrefs, config.base, config.projects);
    const role = r.sec === 'experience' && r.sys ? config.roles[r.sys] : undefined;
    const crumb = [
      reader.copy.universe,
      name.toLowerCase(),
      ...(r.sys ? [role?.role ?? r.sys] : []),
    ];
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
          logo: config.icons[r.sys] ? iconEl(config.icons[r.sys] as string, mono.has(r.sys)) : null,
        }
      : { kicker: config.heads[r.sec], mark: config.marks[i] };
    const view: ReaderView = { crumb, title, port };
    if (r.sec === 'about') {
      const summary = aboutView(r.sys);
      // the summaries are in the text: the head says what the site's owner does, where it fits
      if (!r.sys && !mobile()) view.port = { ...port, kicker: config.aboutRole };
      if (summary) return { ...view, nodes: [summary] };
    }
    if (page) return { ...view, page };
    const box = document.createElement('div');
    box.className = 'rsys';
    const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text: string, cls?: string) => {
      const n = document.createElement(tag);
      n.textContent = text;
      if (cls) n.className = cls;
      return n;
    };
    if (!r.sys) {
      // contact: the panel's own content, without its navigation
      for (const n of (panels[i] as HTMLElement).children) {
        if (n.matches('[data-back], p.sys')) continue;
        const c = n.cloneNode(true) as HTMLElement;
        c.removeAttribute('id');
        box.append(c);
      }
      box.prepend(el('p', name, 'k'));
      return { ...view, nodes: [box] };
    }
    const D = detail(i);
    const sys = D.systems.find((x) => x.label === r.sys);
    // the head is hidden from screen readers: they get its words here
    const kicker = [port.kicker, role?.years].filter(Boolean).join(' · ');
    box.append(el('p', kicker, 'k'), el('h2', r.sys));
    if (sys) {
      const orbit = orbitFor(r.sec, sys, D.systems, config.uses, (t) => config.tools[t] ?? t);
      if (orbit.length) {
        box.append(el('p', reader.copy.orbit, 'k'));
        const ul = document.createElement('ul');
        ul.className = 'rows';
        for (const o of orbit) {
          const li = document.createElement('li');
          const a = el('a', o.label);
          withIcon(a, o.label);
          a.href = toHash(orbitRoute(r.sec, o));
          li.append(a, el('span', config.copy.kinds[o.kind]));
          ul.append(li);
        }
        box.append(ul);
      }
    }
    const go = el('a', config.copy.go[r.sec], 'go');
    go.href = toHash({ sec: r.sec });
    box.append(go);
    return { ...view, nodes: [box] };
  }

  function openWindow(r: Route) {
    reading = r;
    climbing = false;
    reader.open(viewFor(r));
    setRunning();
  }
  /** Open the window on `r`, where the scene already is. `push`: a new history entry (Back
   * closes it); `replace`: the window moved on from a route that already had one. */
  function read(r: Route, mode: 'push' | 'replace' | 'none') {
    if (reader.isOpen && sameRoute(r, reading)) return;
    // a section's window glides in: it waits for whatever moves now (a category folding, an
    // earlier glide) rather than cut it short
    const glide = !r.sys && state.lv === 1;
    if (glide && anim) {
      setTimeout(() => read(r, mode), 120);
      return;
    }
    if (mode !== 'none' && !sameRoute(parseHash(location.hash), r)) {
      if (mode === 'push') history.pushState(null, '', toHash(r));
      else history.replaceState(null, '', toHash(r));
    }
    // built before the glide, so it costs no frame of it
    if (glide) buildHead(state.sec);
    if (!glide || centred) {
      openWindow(r);
      return;
    }
    glideIn(() => {
      // the URL moved on while the galaxy glided (Back, another link): no window, back beside
      // its panel
      if (sameRoute(parseHash(location.hash), r)) openWindow(r);
      else {
        centred = false;
        aim();
      }
    });
  }

  // the head of a section's window: its galaxy, with a star and a name on each arm
  const portArms = dialog.querySelector('[data-port-arms]') as HTMLElement;
  const portTitle = dialog.querySelector('[data-port-title]') as HTMLElement;
  type HeadArm = { a: number; el: HTMLElement; name: HTMLElement; w: number; h: number; box?: Box };
  /** `mix`: 0 the level's own galaxy, 1 the head's. `hot`: how lit the arm pointed at is. */
  const head = {
    sec: -1,
    mix: 0,
    arms: [] as HeadArm[],
    arm: -1,
    hot: 0,
    /** the section's name: its right edge and its top, in the porthole */
    title: { w: 0, right: 0, top: 0 },
  };
  function clearHead() {
    if (head.sec > -1) {
      const D = detail(head.sec);
      set(D.pts, 'uShow', 1);
      D.head?.group.removeFromParent();
    }
    Object.assign(head, { sec: -1, mix: 0, arms: [], arm: -1, hot: 0 });
    galaxyGroup.quaternion.identity();
    portArms.replaceChildren();
  }
  function buildHead(i: number) {
    if (head.sec === i) return;
    clearHead();
    const D = detail(i);
    const { group } = headOf(i);
    group.visible = false;
    galaxyGroup.add(group);
    head.sec = i;
    head.title.w = 0;
    head.arms = D.arms.map((arm, a) => {
      const el = document.createElement('div');
      el.className = 'parm';
      const name = document.createElement('span');
      name.textContent = arm.name;
      // an arm of the projects is one project: there is nothing to count
      if (arm.items.length > 1 && ids[i] !== 'projects') {
        const n = document.createElement('small');
        n.textContent = String(arm.items.length);
        name.append(n);
      }
      el.append(document.createElement('i'), name);
      return { a, el, name, w: 0, h: 0 };
    });
    portArms.replaceChildren(...head.arms.map((x) => x.el));
  }

  /** A section's window opens in one move, like a system's: its galaxy glides from beside its
   * panel to the screen's centre, and the window opens through it just before it lands. */
  const GLIDE = 0.45;
  let gliding = false;
  function glideIn(then: () => void) {
    gliding = true;
    centred = true;
    aim();
    const [fx, fy, tx, ty] = [rig.ox, rig.oy, goal.ox, goal.oy];
    if (Math.hypot(tx - fx, ty - fy) < 2) {
      gliding = false;
      then();
      return;
    }
    let opened = false;
    const open = () => {
      if (opened) return;
      opened = true;
      then();
    };
    const land = () => {
      gliding = false;
      open();
    };
    play(
      (p) => {
        const e = ease(p);
        rig.ox = fx + (tx - fx) * e;
        rig.oy = fy + (ty - fy) * e;
        if (p >= 1 - RIDE_DELAY / 1000 / GLIDE) open();
      },
      GLIDE,
      0,
      1,
      land,
    );
  }

  /** Travel from wherever the scene is to `r`'s galaxy (and system), the way a visitor would. */
  function travel(r: Route, then: () => void) {
    if (anim) {
      setTimeout(() => travel(r, then), 120);
      return;
    }
    const i = ids.indexOf(r.sec);
    const page = pageFor(r, config.hrefs, config.base, config.projects);
    if (page) reader.prefetch(page.url);
    const again = () => travel(r, then);
    if (state.lv === 0) {
      enterGalaxy(i, again);
      return;
    }
    if (state.sec !== i) {
      back(again);
      return;
    }
    const D = detail(i);
    const sys = r.sys ? D.systems.find((x) => x.label === r.sys) : undefined;
    if (state.lv === 2) {
      if (sys && state.sys?.label === sys.label) then();
      else back(again);
      return;
    }
    if (!sys) {
      then();
      return;
    }
    // a crowded galaxy: through the system's category, as a visitor would (a system on its own
    // or the only one of its category needs every category closed)
    const want = catFor(D, sys) && !onlyOf(D, sys.a) ? sys.a : -1;
    if (state.arm !== want) {
      if (state.arm >= 0) back(again);
      else enterCategory(sys.a, again);
      return;
    }
    enterSystem(sys, then);
  }

  /** Between the topics of the about window: it folds, the camera flies over the galaxy straight
   * to the other system (or out to the whole galaxy), without a stop on the way, and the window
   * unfolds as it lands (dive.ts, `flightPose`; docs/mockups/cc-about-travel.html, C). */
  function fly(r: Route) {
    // the window opens just before its system lands; folding, it is on its way already
    if (!reader.isOpen || climbing) return;
    if (anim) {
      setTimeout(() => fly(r), 60);
      return;
    }
    // nothing moves: the window stays, and its text and its head change
    if (reduce) {
      travel(r, () => read(r, 'replace'));
      return;
    }
    const i = state.sec;
    const D = detail(i);
    const from = state.sys;
    const to = D.systems.find((x) => x.label === r.sys) ?? null;
    const A = from ? from.pos.clone() : ORIGIN;
    const B = to ? to.pos.clone() : ORIGIN;
    const size = (r: number, fov: number) =>
      Math.log(r * Math.tan(THREE.MathUtils.degToRad(fov / 2)));
    // leaving the window climbs out of the new system the way a dive would have come in
    const trip = to
      ? diveTo(
          B.toArray(),
          { th: rig.th + (from ? 0.12 : 0), ph: GAL_PH, r: galView() },
          { ph: PORT_PH, r: sysView() * SYSTEM_K },
        )
      : null;
    const th = trip ? trip.to.th : rig.th - 0.4;
    const flight: Flight = {
      a: A.toArray(),
      b: B.toArray(),
      out: !!from,
      into: !!to,
      // from where the porthole left the camera
      start: {
        size: size(rig.r * (from ? SYSTEM_K : 1), camera.fov),
        fov: camera.fov,
        th: rig.th,
        ph: rig.ph,
      },
      over: { size: size(galView() * (mobile() ? 1 : 0.8), GAL_FOV), fov: GAL_FOV, th, ph: GAL_PH },
      end: trip
        ? { size: size(trip.to.r, FOV), fov: FOV, th, ph: PORT_PH }
        : { size: size(galView(), GAL_FOV), fov: GAL_FOV, th, ph: GAL_PH },
    };

    // the system left behind stays in sight while the next one is built
    const left = new THREE.Group();
    const leftBelt = belt;
    if (from) {
      left.quaternion.copy(systemGroup.quaternion);
      left.add(...systemGroup.children);
      scene.add(left);
    }
    if (to) buildSystem(i, to, th);
    systemGroup.visible = false;
    // the course, drawn on the galaxy ahead of the camera
    const STEPS = 90;
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(
        Array.from(
          { length: STEPS + 1 },
          (_, n) => new THREE.Vector3(...courseAt(flight, n / STEPS)),
        ),
      ),
      lineMat(0.9),
    );
    line.frustumCulled = false;
    line.visible = !!from && !!to;
    const course = new THREE.Group();
    course.add(line);
    galaxyGroup.add(course);
    const lineAlpha = line.material.uniforms.uAlpha as THREE.IUniform;

    if (!to) buildHead(i);
    dive = trip;
    state = { lv: to ? 2 : 1, sec: i, sys: to, arm: -1 };
    centred = true;
    closePanel(panels[i] as HTMLElement);
    const [ox, oy] = [rig.ox, rig.oy];
    aim();
    buildLayer(state.lv as 1 | 2);
    show(state.lv);
    // the stars it passes; out to the galaxy, its own chips name them
    const names = (to ? D.systems : []).map((sys) => {
      const el = document.createElement('div');
      el.className = 'passed';
      el.classList.toggle('to', sys === to);
      el.textContent = sys.label;
      layer.append(el);
      return { el, sys, w: el.offsetWidth / 2 + 12, on: sys === to ? 1 : 0.7 };
    });
    history.replaceState(null, '', toHash(r));
    reader.depart();

    const secs = from && to ? FLIGHT : FLIGHT_SHORT;
    const { tick } = trailsOf(D);
    let opened = false;
    const open = () => {
      if (opened) return;
      opened = true;
      // the URL moved on during the flight (Back, another link): no window here
      if (sameRoute(parseHash(location.hash), r)) openWindow(r);
    };
    play(
      (p) => {
        const at = flightPose(flight, p);
        const { depth, leaving } = at;
        const F = leaving ? A : B;
        const grow = goThrough(D, F, at, depth);
        camera.fov = at.fov;
        const slide = ease(sm(0, 0.5, p));
        rig.ox = lerp(ox, goal.ox, slide);
        rig.oy = lerp(oy, goal.oy, slide);
        viewFrom(at, views.now);
        viewFrom(flightPose(flight, p - TRAIL / secs), views.was);
        const arm = (leaving ? from : to)?.a ?? 0;
        tick({ alpha: diveLook(depth).trail, time: galTime, arm, ...views });
        // where a place of the galaxy is, now that it has grown round the star
        const placed = (v: THREE.Vector3) => tmp.copy(v).sub(F).multiplyScalar(grow).add(F);
        const near = passedAt(depth) * grow;
        const far = PASSED * grow;
        const scales = new Map<GalaxySystem, number>();
        if (from) {
          const k = leaving ? near * (to ? 1 : sm(0, 0.2, depth)) : far * (1 - sm(0.6, 0.85, p));
          scales.set(from, k);
          left.position.copy(placed(A));
          left.scale.setScalar(Math.max(0.001, k));
          if (leftBelt) set(leftBelt, 'uGrow', Math.max(0.001, k));
        }
        if (to) {
          const k = (leaving ? far : near) * sm(0.02, 0.25, p);
          scales.set(to, k);
          systemGroup.position.copy(placed(B));
          systemGroup.scale.setScalar(Math.max(0.001, k));
          systemGroup.visible = p > 0.02;
          if (belt) set(belt, 'uGrow', Math.max(0.001, k));
        }
        if (from && to) shared.uWarp.value = Math.sin(Math.PI * sm(0.2, 0.8, p)) * 0.42;
        line.geometry.setDrawRange(0, Math.round((STEPS + 1) * ease(sm(0.12, 0.72, p))));
        lineAlpha.value = 0.9 * (1 - sm(0.72, 0.92, p));
        placeCamera();
        const seen = sm(0.16, 0.3, p) * (1 - sm(0.66, 0.82, p));
        const unit = H / (2 * rig.r * lensTan());
        for (const { el, sys, w, on } of names) {
          // under its sun, and whole: near an edge it slides in, and it goes with its star
          const { x, y, behind } = project(placed(sys.pos));
          const under = Math.max(16, (scales.get(sys) ?? 0) * SUN_R * unit + 12);
          const at = THREE.MathUtils.clamp(x, w, Math.max(w, W - w));
          el.style.transform = `translate(${at}px, ${y + under}px) translateX(-50%)`;
          const inside = behind ? 0 : sm(-12, 12, Math.min(x, W - x));
          el.style.opacity = (seen * on * inside).toFixed(3);
        }
        if (p >= 1 - RIDE_DELAY / 1000 / secs) open();
      },
      secs,
      0,
      1,
      () => {
        shared.uWarp.value = 0;
        endDive(i);
        for (const group of [left, course]) {
          clear(group);
          group.removeFromParent();
        }
        for (const { el } of names) el.remove();
        open();
        if (!to) openPanel(panels[i] as HTMLElement);
        else (panels[i] as HTMLElement).hidden = true;
        if (reader.isOpen) return;
        centred = false;
        aim();
        // left for nowhere else: a system never rests without its window
        if (to && !parseHash(location.hash)) climb();
      },
    );
  }

  /** A link inside the window: travel on; the window's history entry now points there. */
  function goTo(r: Route) {
    if (r.sec === 'about' && reading?.sec === 'about') {
      fly(r);
      return;
    }
    reader.close(true);
    travel(r, () => read(r, 'replace'));
  }

  for (const a of root.querySelectorAll<HTMLAnchorElement>('.cpanel .go[data-read]'))
    on(a, 'click', (e: MouseEvent) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      read({ sec: a.dataset.read as SectionId }, 'push');
    });

  // ---------------------------------------------------------------- labels, panels, keys
  /** The galaxy whose name the pointer is on, whose name has the focus, and the one a tool lights. */
  let over = -1;
  let focused = -1;
  let toolHover = -1;
  let sysHover = '';
  let canvasSys = '';
  let catHover = '';
  let canvasCat = '';
  // A tool chip in the stack panel lights its system (inside the galaxy) or the projects galaxy.
  const projectsAt = ids.indexOf('projects');
  on(document, 'tool:hover', (e: CustomEvent<string | null>) => {
    if (state.lv === 1) {
      const D = detail(state.sec);
      const s = D.systems.find((x) => x.id && x.id === e.detail);
      // a tool of a closed category lights its category's chip
      const c = s && catFor(D, s);
      const closed = !!c && s.a !== state.arm;
      sysHover = s && !closed ? s.label : '';
      catHover = closed ? c.name : '';
    } else
      toolHover =
        e.detail && Object.values(config.uses).some((u) => u.includes(e.detail as string))
          ? projectsAt
          : -1;
  });
  for (const b of root.querySelectorAll('[data-back]')) on(b, 'click', () => back());
  /** The home's camera back to the opening view, the short way round. */
  function goHome() {
    orbit.back = true;
    orbit.zoom = 1;
    rig.vt = rig.vp = 0;
  }
  on(homeView, 'click', goHome);
  const ARROWS: Record<string, [number, number]> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  };
  /** The home's keys: the arrows turn it and Esc undoes it, unless the visitor is typing. */
  function homeKey(e: KeyboardEvent) {
    const typing = (e.target as Element | null)?.closest?.('input, textarea, select, .dock');
    if (typing || anim || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape') {
      goHome();
      return;
    }
    const turn = ARROWS[e.key];
    // up and down belong to a page that scrolls (a phone on its side)
    if (!turn || (turn[1] && H > innerHeight)) return;
    e.preventDefault();
    touched();
    orbit.back = false;
    if (reduce) {
      rig.th += turn[0] * 0.13;
      rig.ph = THREE.MathUtils.clamp(rig.ph + turn[1] * 0.08, home.cam.lo, home.cam.hi);
    } else {
      rig.vt += turn[0] * 0.022;
      rig.vp += turn[1] * 0.014;
      if (turn[0]) orbit.dir = turn[0];
    }
  }
  on(document, 'keydown', (e: KeyboardEvent) => {
    if (reader.isOpen) return;
    if (state.lv === 0) {
      homeKey(e);
      return;
    }
    // with the reader window open, Esc belongs to it (the dialog closes itself)
    if (e.key !== 'Escape') return;
    if (gliding) {
      // a window on its way in: it never opens (the URL forgets it, as a visitor's close does)
      // and the galaxy goes back beside its panel
      if (parseHash(location.hash))
        history.replaceState(null, '', location.pathname + location.search);
      centred = false;
      aim();
      return;
    }
    back();
  });

  // ---------------------------------------------------------------- pointer
  let dragging = false;
  let moved = 0;
  let last: [number, number] = [0, 0];
  let pointer = { x: -1e4, y: -1e4 };
  let hover = -1;
  const local = (e: PointerEvent) => {
    const r = hero.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  /** Fingers on the home, by pointer: two of them bring it nearer or further. */
  const fingers = new Map<number, { x: number; y: number }>();
  let pinch = 0;
  let lastMove = 0;
  const spread = () => {
    const [a, b] = [...fingers.values()] as [{ x: number; y: number }, { x: number; y: number }];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const setZoom = (z: number) => {
    orbit.zoom = THREE.MathUtils.clamp(z, ...ZOOM);
    orbit.back = false;
  };
  /** Each small galaxy's disc on screen, this frame. */
  let discs: { x: number; y: number; rad: number; behind: boolean }[] = [];
  /** The galaxy under a point of the screen, or -1. */
  function galaxyAt(at: { x: number; y: number }): number {
    let best = -1;
    let bd = Number.POSITIVE_INFINITY;
    discs.forEach((p, i) => {
      // a disc seen from above: wider than it is tall
      const d = Math.hypot(p.x - at.x, (p.y - at.y) * 1.4);
      if (!p.behind && d < p.rad && d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  }
  const press = (e: PointerEvent) => {
    if (e.button > 0) return;
    touched();
    dragging = true;
    moved = 0;
    last = [e.clientX, e.clientY];
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    if (state.lv !== 0) return;
    orbit.back = false;
    rig.vt = rig.vp = 0;
    fingers.set(e.pointerId, local(e));
    if (fingers.size === 2) {
      pinch = spread();
      dragging = false;
    }
  };
  /** Turns the home with a drag: past where it tilts, or turns, it pulls back. */
  function turnBy(dx: number, dy: number) {
    const { th, lo, hi, give, yaw } = home.cam;
    rig.vt = dx * 0.0046;
    rig.vp = -dy * 0.0042;
    if (rig.vp > 0) rig.vp *= Math.max(0, 1 - Math.max(0, rig.ph - hi) / give) ** 2;
    if (yaw) {
      const off = rig.th - th;
      if (off * rig.vt > 0) rig.vt *= Math.max(0, 1 - Math.max(0, Math.abs(off) - yaw) / give) ** 2;
    }
    rig.th += rig.vt;
    rig.ph = THREE.MathUtils.clamp(rig.ph + rig.vp, lo, hi + give);
    lastMove = performance.now();
  }
  const move = (e: PointerEvent) => {
    // a finger points at nothing: on the home it only turns
    if (state.lv !== 0 || e.pointerType !== 'touch') pointer = local(e);
    if (state.lv === 0 && e.pointerType === 'mouse') focused = -1;
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, local(e));
    if (fingers.size === 2 && state.lv === 0) {
      const d = spread();
      if (d > 0) setZoom((orbit.zoom * pinch) / d);
      pinch = d;
      return;
    }
    if (!dragging) return;
    const dx = e.clientX - last[0];
    const dy = e.clientY - last[1];
    moved += Math.abs(dx) + Math.abs(dy);
    if (anim) return;
    last = [e.clientX, e.clientY];
    if (state.lv === 0) {
      turnBy(dx, dy);
      return;
    }
    rig.vt = dx * 0.0042;
    rig.vp = -dy * 0.0042;
    rig.th += rig.vt;
    rig.ph = THREE.MathUtils.clamp(rig.ph + rig.vp, 0.35, 2.75);
  };
  const release = (e: PointerEvent) => {
    fingers.delete(e.pointerId);
    if (!dragging) return;
    dragging = false;
    if (state.lv === 0) {
      // a flick keeps going, up to half a lap or so; letting go after a pause stops there
      const kept = !reduce && performance.now() - lastMove < 90 ? 1 : 0;
      rig.vt = THREE.MathUtils.clamp(rig.vt, -FLICK, FLICK) * kept;
      rig.vp = THREE.MathUtils.clamp(rig.vp, -FLICK / 3, FLICK / 3) * kept;
      if (Math.abs(rig.vt) > 2e-3) orbit.dir = Math.sign(rig.vt);
    }
    // a press on a name is a click on its link
    if (e.type === 'pointercancel' || moved >= 6 || anim || e.currentTarget !== canvas) return;
    if (state.lv === 0) enterGalaxy(galaxyAt(local(e)));
    else if (state.lv === 1 && canvasCat) {
      const c = detail(state.sec).cats.find((x) => x.name === canvasCat);
      if (c) enterCategory(c.a);
    } else if (state.lv === 1 && canvasSys) {
      const s = detail(state.sec).systems.find((x) => x.label === canvasSys);
      if (s) enterSystem(s);
    }
  };
  const wheel = (e: WheelEvent) => {
    if (anim) return;
    e.preventDefault();
    if (state.lv === 0) {
      touched();
      // a notch of a wheel is 8 %; a trackpad's pinch (ctrlKey) sends many small steps
      const px = e.deltaY * (e.deltaMode === 1 ? 33 : 1) * (e.ctrlKey ? 10 : 1);
      setZoom(orbit.zoom * Math.exp(THREE.MathUtils.clamp(px, -100, 100) * 0.0008));
      return;
    }
    const [lo, hi] = R_LIMITS(state.lv);
    goal.r = THREE.MathUtils.clamp(goal.r * (1 + Math.sign(e.deltaY) * 0.08), lo, hi);
  };
  // a name is part of its galaxy: a drag that starts on it turns the universe too
  for (const el of [canvas, ...labels]) {
    on(el, 'pointerdown', press);
    on(el, 'pointermove', move);
    on(el, 'pointerup', release);
    on(el, 'pointercancel', release);
    on(el, 'wheel', wheel);
  }
  on(canvas, 'pointerleave', () => (pointer = { x: -1e4, y: -1e4 }));
  on(canvas, 'dblclick', (e: MouseEvent) => {
    const h = hero.getBoundingClientRect();
    const at = { x: e.clientX - h.left, y: e.clientY - h.top };
    if (state.lv === 0 && !anim && galaxyAt(at) < 0) goHome();
  });
  labels.forEach((l, i) => {
    l.draggable = false;
    on(l, 'pointerenter', (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      over = i;
      touched();
    });
    on(l, 'pointerleave', () => {
      over = -1;
      // it may leave straight to the header: over the sky again, the canvas says where
      pointer = { x: -1e4, y: -1e4 };
    });
    on(l, 'focus', () => (focused = l.matches(':focus-visible') ? i : -1));
    on(l, 'blur', () => (focused = -1));
    on(l, 'click', (e: MouseEvent) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      // the end of a drag is not a click (a key press, `detail` 0, always is)
      if (e.detail === 0 || moved < 6) enterGalaxy(i);
    });
  });

  // ---------------------------------------------------------------- the run
  const lit = ids.map((): number => (reduce ? 1 : 0.2));
  const litGoal = [...lit];
  type Job = { i: number; start: number; dur: number; done: boolean };
  const jobs: Job[] = [];
  let clock = 0;
  let cancel = () => {};
  function handle(e: RunEvent) {
    if (e.kind === 'plan') return;
    const i = e.kind === 'done' ? -1 : ids.indexOf(e.id);
    if (e.kind === 'dispatch') {
      if (!reduce) jobs.push({ i, start: clock, dur: config.results[e.id].ms / 1000, done: false });
    } else if (e.kind === 'return') {
      litGoal[i] = 1;
      labels[i]?.setAttribute('data-done', '');
      const job = jobs.find((j) => j.i === i && !j.done);
      if (job) job.done = true;
      document.dispatchEvent(new CustomEvent('agent:tokens', { detail: e.tok }));
    } else root.dataset.state = 'done';
  }
  function run() {
    cancel();
    jobs.length = 0;
    root.dataset.state = 'running';
    for (const l of labels) l.removeAttribute('data-done');
    litGoal.fill(0.3);
    cancel = scheduleRun(planRun(ids), handle, { instant: reduce });
  }
  let coreHot = 0;
  on(core, 'mouseenter', () => {
    coreHot = 1;
    touched();
  });
  on(core, 'mouseleave', () => (coreHot = 0));
  on(core, 'focus', () => (coreHot = 1));
  on(core, 'blur', () => (coreHot = 0));
  on(core, 'click', () => run());
  /** One packet to a galaxy, lighting it (section steps elsewhere on the page). */
  function fire(id: SectionId) {
    const i = ids.indexOf(id);
    if (i < 0) return;
    if (reduce) litGoal[i] = 1;
    else jobs.push({ i, start: clock, dur: 0.8, done: false });
  }
  function tickRun(dt: number) {
    clock += dt;
    const pk = get(filaments, 'uPk') as unknown as number[];
    pk.fill(-1);
    for (const j of jobs) {
      const p = (clock - j.start) / j.dur;
      if (p >= 1) {
        if (!j.done) {
          j.done = true;
          litGoal[j.i] = Math.max(litGoal[j.i] as number, 1);
        }
        continue;
      }
      pk[j.i] = Math.max(pk[j.i] as number, ease(Math.max(0, p)));
    }
    for (let k = jobs.length - 1; k >= 0; k--)
      if (jobs[k]?.done && clock - (jobs[k] as Job).start > 3) jobs.splice(k, 1);
    const k = Math.min(1, dt * (reduce ? 99 : 3));
    const litU = get(filaments, 'uLit') as unknown as number[];
    ids.forEach((_, i) => {
      // a lit galaxy settles back to a steady glow
      if ((litGoal[i] as number) >= 1 && (lit[i] as number) > 0.95) litGoal[i] = 0.65;
      lit[i] = (lit[i] as number) + ((litGoal[i] as number) - (lit[i] as number)) * k;
      litU[i] = lit[i] as number;
      const g = galaxies[i];
      if (g) {
        // while one is pointed at, the others step back
        const show = hover > -1 && hover !== i ? 0.78 : 1.25;
        g.show += (show - g.show) * (reduce ? 1 : Math.min(1, dt * 6));
        set(g.pts, 'uShow', g.show);
        set(g.pts, 'uLit', lit[i]);
        set(
          g.pts,
          'uHi',
          get(g.pts, 'uHi') + ((hover === i ? 1 : 0) - get(g.pts, 'uHi')) * Math.min(1, dt * 8),
        );
      }
    });
    set(
      filaments,
      'uCore',
      get(filaments, 'uCore') + (coreHot - get(filaments, 'uCore')) * Math.min(1, dt * 8),
    );
  }

  // ---------------------------------------------------------------- loop
  const v = new THREE.Vector3();
  const right = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const project = (p: THREE.Vector3) => {
    v.copy(p).project(camera);
    return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H, behind: v.z > 1 };
  };
  const put = (el: HTMLElement, p: THREE.Vector3, extra: string) => {
    const s = project(p);
    const out = s.behind || s.x < -80 || s.x > W + 80 || s.y < -40 || s.y > H + 40;
    el.style.visibility = out ? 'hidden' : '';
    el.style.transform = `translate(${s.x}px, ${s.y}px) ${extra}`;
  };
  /** The part of the hero that the header, the dock and an open panel leave free. */
  const stage = { x: 0, y: 0, w: 0, h: 0 };
  function measureStage() {
    const side = 8;
    const top = (bar?.offsetHeight ?? 0) + side;
    const right = mobile() ? W : W - Math.min(440, W);
    // on a phone the panel is a sheet, half the screen tall, on top of the dock
    const prompt = document.querySelector<HTMLElement>('.dock')?.offsetTop || H;
    const bottom = mobile() ? H - dock() - innerHeight / 2 : Math.min(H - dock(), prompt);
    Object.assign(stage, { x: side, y: top, w: right - 2 * side, h: bottom - side - top });
  }
  /** The galaxy's name on screen, without its padding, and the crumb under it. */
  function nameBox(): Box | undefined {
    const gc = tags.find((t) => t.kind === 'gcore')?.el;
    if (!gc) return undefined;
    const c = project(ORIGIN);
    const w = gc.offsetWidth - 56;
    const h = gc.offsetHeight - 36;
    return { x: c.x - w / 2, y: c.y - h / 2, w, h: h / 2 + gc.offsetHeight / 2 + 4 };
  }
  const settle = (dt: number) => (reduce ? 1 : 1 - 0.002 ** dt);
  /** Between a column's chips (px): tight, so five categories clear the name on a phone. */
  const GAP = 4;
  /** Lays chips out in a column inside the stage, in their order, however the galaxy turns. */
  function columnOf(chips: { t: Tag; x: number; y: number }[], dt: number) {
    const measure = () =>
      chips.map(({ t, x, y }) => {
        t.w ||= t.el.offsetWidth;
        t.h ||= t.el.offsetHeight;
        return { x: x - 15, y: y - t.h / 2, w: t.w, h: t.h };
      });
    let boxes = measure();
    // a name wider than its place ends in an ellipsis
    const max = Math.floor(perRow(boxes, stage, GAP) === 2 ? (stage.w - GAP) / 2 : stage.w);
    if (chips.some(({ t }) => t.max !== max)) {
      for (const { t } of chips) {
        t.max = max;
        t.el.style.maxWidth = `${max}px`;
        t.w = 0;
      }
      boxes = measure();
    }
    const k = settle(dt);
    column(boxes, stage, nameBox(), GAP).forEach((at, i) => {
      const { t } = chips[i] as (typeof chips)[number];
      // every chip eases from one clear column to the next, so none crosses another on the way
      t.y = t.y === undefined ? at.y : t.y + (at.y - t.y) * k;
      t.box = { x: at.x, y: t.y, w: t.w as number, h: t.h as number };
      t.el.style.transform = `translate(${at.x}px, ${t.y}px)`;
    });
  }
  /** How far (px) a label from `x` to `x + w` reaches out of the stage: past its left edge (< 0)
   * or under the panel (> 0). */
  const under = (x: number, w: number) =>
    Math.max(0, x + w - stage.x - stage.w) + Math.min(0, x - stage.x);
  /** Nudges labels up or down so none lies on another or on the name, and off the panel. */
  function unstack(chips: { t: Tag; x: number; y: number }[], dt: number) {
    const boxes = chips.map(({ t, x, y }) => {
      t.w ||= t.el.offsetWidth;
      t.h ||= t.el.offsetHeight;
      const w = t.w as number;
      return { x: x - 15 - under(x - 15, w), y: y - (t.h as number) / 2, w, h: t.h as number };
    });
    const name = nameBox();
    const dy = separate(boxes, name ? [name] : []);
    const k = settle(dt);
    chips.forEach(({ t, y }, i) => {
      const goal = dy[i] as number;
      t.dy = t.dy === undefined ? goal : t.dy + (goal - t.dy) * k;
      const box = boxes[i] as Box;
      t.box = { ...box, y: box.y + t.dy };
      t.el.style.transform = `translate(${box.x}px, ${y + t.dy}px) translate(0, -50%)`;
    });
  }
  /** Tells the galaxy which labels show and where, so the stars next to them dim. */
  function hush() {
    // the universe: the name and the galaxies' labels
    // (they have room round them already; on a phone, a disc has none to spare)
    if (shown === 0) return quieten(homeBoxes, W < 600 ? 0 : 9, W < 600 ? -4 : 7);
    const own =
      head.mix > 0.5 && reader.port ? head.arms.flatMap((x) => (x.w && x.box) || []) : null;
    const boxes =
      own ??
      tags.flatMap((t) => {
        const box = t.lit && (t.kind === 'gcore' ? nameBox() : t.box);
        return box ? [box] : [];
      });
    quieten(boxes);
  }
  /** What the universe's name and labels cover, this frame. */
  let homeBoxes: Box[] = [];
  function quieten(boxes: Box[], padX = 16, padY = 13) {
    const px = shared.uPx.value;
    shared.uQuiet.value.forEach((q, i) => {
      const b = boxes[i];
      if (b)
        q.set(
          (b.x + b.w / 2) * px,
          (H - b.y - b.h / 2) * px,
          (b.w / 2 + padX) * px,
          (b.h / 2 + padY) * px,
        );
      else q.set(0, 0, 0, 0);
    });
  }
  let visible = true;
  let onScreen = true;
  let raf = 0;
  let t0 = performance.now();
  // the reader window holds the universe still behind it (one dimmed frame, no GPU work), but
  // a system's window keeps its system alive in the porthole
  const running = () => visible && onScreen && (!reader.isOpen || !!reader.port);
  const setRunning = () => {
    hero.dataset.running = String(running());
    if (running() && !raf) {
      t0 = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };
  const io = new IntersectionObserver(([entry]) => {
    onScreen = !!entry?.isIntersecting;
    setRunning();
  });
  io.observe(hero);
  on(document, 'visibilitychange', () => {
    visible = document.visibilityState === 'visible';
    setRunning();
  });
  const ro = new ResizeObserver(resize);
  ro.observe(hero);
  resize();
  rig.oy = goal.oy;

  /** Frames what the reader's porthole looks onto: a galaxy centred in it and sized to it, a
   * system close up at its right end (`sunAt`). Reading closes either into a badge at its left. */
  function framePort({ rect, k, ride }: Porthole) {
    const h = hero.getBoundingClientRect();
    const gal = state.lv === 1;
    const tall = portHeight(rect.height, k);
    const at = gal ? discAt(rect.width, rect.height) : sunAt(rect.width, rect.height);
    // the porthole's rect rides up with the window as it opens, so the system follows it; what
    // landed on the screen's centre drifts sideways to its place on the way
    const go = centred ? ride : 1;
    const open = lerp(innerWidth / 2, rect.left + rect.width * at.x, go);
    const x = lerp(open, rect.left + BADGE_X, k) - h.left;
    const y = rect.top + rect.height * lerp(at.y, 0.5, k) - h.top;
    // R: what the size is measured by (world units): a galaxy's disc, whose near arm runs off the
    // frame, or a system's sun, whose orbits do.
    const R = gal ? DET_R : SUN_R;
    const badge = gal ? BADGE_R : (BADGE_SYS_R * SUN_R) / (planets.at(-1)?.r ?? 8);
    const lens = gal ? GAL_LENS : 1;
    const landed = (R * H * lens) / (2 * (gal ? galView() : sysView()) * TAN);
    const px = lerp(lerp(landed, at.r, go), badge, k);
    // a system is seen through a long lens, from its own side
    // (a galaxy through one that is HEAD_FOV over the porthole, so its near arm comes forward)
    const wide = (Math.tan((HEAD_FOV * Math.PI) / 360) * H) / tall;
    const fov = gal ? Math.min(100, (Math.atan(wide) * 360) / Math.PI) : PORT_FOV;
    goal.fov = lerp(gal ? GAL_FOV : FOV, fov, go * (1 - k));
    const riding = centred && ride < 1;
    if (riding) camera.fov = goal.fov;
    goal.r = (R * H) / (2 * px * Math.tan(THREE.MathUtils.degToRad(goal.fov / 2)));
    goal.ox = W / 2 - x;
    goal.oy = H / 2 - y;
    // the ride is one move with the window's: the camera keeps to it, not after it
    if (riding) {
      rig.r = goal.r;
      rig.ox = goal.ox;
      rig.oy = goal.oy;
    }
  }
  const ray = new THREE.Raycaster();
  const discUp = new THREE.Plane();
  /** The arm of the head's galaxy under the pointer, or whose name is; -1 for none. */
  function pointedArm(port: Porthole): number {
    const { x, y } = portPointer;
    if (x < -1e3 || port.k > 0.1 || port.ride < 1) return -1;
    const near = head.arms.find(({ box: b }) => {
      return b && x > b.x - 8 && x < b.x + b.w + 8 && y > b.y - 8 && y < b.y + b.h + 8;
    });
    if (near) return near.a;
    ray.setFromCamera(new THREE.Vector2((x / W) * 2 - 1, 1 - (y / H) * 2), camera);
    discUp.normal.set(0, 1, 0).applyQuaternion(galaxyGroup.quaternion);
    if (!ray.ray.intersectPlane(discUp, tmp)) return -1;
    tmp.applyQuaternion(galaxyGroup.quaternion.clone().invert());
    const turn = galTime * ARM_SPIN;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    return armAt(tmp.x * c + tmp.z * s, tmp.z * c - tmp.x * s, head.arms.length, DET_R);
  }
  /** Fades the level's galaxy into the head's while a section's window is open, and back; puts
   * a star and its name on each arm. `port`: the porthole, if it is a section's. */
  function tickHead(port: Porthole | null, dt: number, raw: number) {
    if (head.sec < 0) return;
    const D = detail(head.sec);
    // on real time (`raw`), not on the capped `dt`: on a slow machine two galaxies cost the most
    if (port && centred) head.mix = port.ride;
    else head.mix += ((port ? 1 : 0) - head.mix) * (reduce ? 1 : 1 - 0.004 ** raw);
    if (Math.abs((port ? 1 : 0) - head.mix) < 0.004) head.mix = port ? 1 : 0;
    set(D.pts, 'uShow', 1 - head.mix);
    // covered, it is not drawn (in a system's window, the dive has put it away itself)
    if (head.mix > 0 || (state.lv === 1 && !anim)) D.pts.visible = head.mix < 1;
    galaxyGroup.quaternion.setFromAxisAngle(
      tmp.set(Math.cos(rig.th), 0, Math.sin(rig.th)),
      -LEAN * head.mix,
    );
    galaxyGroup.updateMatrixWorld();
    const arm = port ? pointedArm(port) : -1;
    if (arm > -1) head.arm = arm;
    head.hot += ((arm > -1 ? 1 : 0) - head.hot) * settle(dt);
    D.head?.tick(head.mix, port?.k ?? 0, galTime, head.arm, head.hot);
    if (!port) {
      // the next window may be a system's, whose head has no arms to name
      portArms.style.opacity = '0';
      return;
    }
    const { rect, k } = port;
    const h = hero.getBoundingClientRect();
    const [ox, oy] = [rect.left - h.left, rect.top - h.top];
    const dpr = shared.uPx.value;
    D.head?.frame(ox * dpr, (H - oy - rect.height) * dpr, (ox + rect.width) * dpr, (H - oy) * dpr);
    if (k === 0 && head.title.w !== rect.width) {
      const range = document.createRange();
      range.selectNodeContents(portTitle);
      const right = range.getBoundingClientRect().right - rect.left;
      head.title = { w: rect.width, right, top: portTitle.offsetTop - 34 };
      for (const x of head.arms) [x.w, x.h] = [x.name.offsetWidth, x.name.offsetHeight];
    }
    const seen = THREE.MathUtils.clamp((head.mix - 0.55) * 3, 0, 1) * Math.max(0, 1 - k * 2.5);
    portArms.style.opacity = seen.toFixed(3);
    for (const x of head.arms) {
      tmp.set(...spiral(x.a, head.arms.length, HEAD_U, DET_R, galTime));
      // -1 on the far side of the core, 1 on the near one
      const near = (tmp.x * Math.cos(rig.th) + tmp.z * Math.sin(rig.th)) / tmp.length();
      const p = project(tmp.applyQuaternion(galaxyGroup.quaternion));
      const [px, py] = [p.x - ox, p.y - oy];
      const top = THREE.MathUtils.clamp(py - 15 - x.h, 8, Math.max(8, rect.height - x.h - 8));
      let left = THREE.MathUtils.clamp(px - x.w / 2, 10, Math.max(10, rect.width - x.w - 12));
      // never on the section's name: beside it
      const low = THREE.MathUtils.clamp((top + x.h - head.title.top) / 16, 0, 1);
      left = lerp(left, Math.max(left, head.title.right + 14), low);
      x.box = { x: left + ox, y: top + oy, w: x.w, h: x.h };
      x.el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
      x.name.style.transform = `translate(${(left - px).toFixed(1)}px, ${(top - py).toFixed(1)}px)`;
      x.el.style.opacity = lerp(0.62, 1, near * 0.5 + 0.5).toFixed(3);
      x.el.classList.toggle('on', x.a === arm);
    }
  }
  /** The planet pointed at: by its link in the window, else the nearest one to the pointer. */
  function pointed(port: Porthole | null): Planet | null {
    if (state.lv !== 2 || anim || (port && port.k > 0.1)) return null;
    const named = port && linked && planets.find((p) => p.label === linked);
    if (named) return named;
    const at = port ? portPointer : dragging ? AWAY : pointer;
    const c = project(systemGroup.position);
    const e = project(tmp.copy(systemGroup.position).addScaledVector(right, SUN_R));
    const depth = camera.position.distanceTo(systemGroup.position);
    let near: Planet | null = null;
    let nd = 32;
    for (const p of planets) {
      tmp.copy(p.pos).add(systemGroup.position);
      const s = project(tmp);
      const d = Math.hypot(s.x - at.x, s.y - at.y);
      const behind =
        camera.position.distanceTo(tmp) > depth && Math.hypot(s.x - c.x, s.y - c.y) < e.x - c.x;
      if (d < nd && !behind) {
        nd = d;
        near = p;
      }
    }
    return near;
  }

  /** The home's camera on its own: on its way back to the opening view, or coasting after a flick
   * and turning slowly. A galaxy pointed at stops it, so a name is never a moving target. */
  function turnHome(dt: number) {
    const { th, ph, lo, hi, give, yaw } = home.cam;
    const soft = (b: number) => (reduce ? 1 : 1 - b ** dt);
    if (orbit.back) {
      const to = th + Math.round((rig.th - th) / TAU) * TAU;
      rig.th += (to - rig.th) * soft(0.025);
      rig.ph += (ph - rig.ph) * soft(0.025);
      if (Math.abs(to - rig.th) + Math.abs(ph - rig.ph) < 0.002) orbit.back = false;
      return;
    }
    if (reduce) return;
    orbit.turn += ((hover < 0 ? 1 : 0) - orbit.turn) * soft(0.12);
    rig.th += dt * (TURN * orbit.dir * orbit.turn + rig.vt * 60);
    rig.ph = THREE.MathUtils.clamp(rig.ph + rig.vp * dt * 60, lo, hi + give);
    rig.vt *= 0.32 ** dt;
    rig.vp *= 0.32 ** (2 * dt);
    if (rig.ph > hi) {
      rig.vp *= 0.8;
      rig.ph += (hi - 0.01 - rig.ph) * soft(0.01);
    }
    // where there is no room for a lap it swings from side to side
    const off = rig.th - th;
    if (yaw && Math.abs(off) > yaw) {
      rig.vt *= 0.8;
      rig.th += (Math.sign(off) * (yaw - 0.005) - off) * soft(0.01);
      orbit.dir = -Math.sign(off);
    }
  }
  /** Whether the visitor has left the opening view (without a turn of its own, sideways too). */
  function isAway() {
    if (state.lv !== 0 || anim || orbit.back) return false;
    const off = rig.th - home.cam.th;
    return (
      Math.abs(rig.ph - home.cam.ph) > 0.12 ||
      Math.abs(orbit.zoom - 1) > 0.1 ||
      (reduce && Math.abs(off - Math.round(off / TAU) * TAU) > 0.22)
    );
  }
  /** The names show once the opening has brought the universe near: from afar they are a heap. */
  let landed = false;

  function frame(now: number) {
    raf = 0;
    const raw = (now - t0) / 1000;
    const dt = Math.min(raw, 0.05);
    t0 = now;
    if (!reduce) shared.uTime.value += dt;
    const time = shared.uTime.value;
    // the jumps play clean: the name and the overlay text step aside until the camera lands
    hero.classList.toggle('is-moving', anim !== null);
    const port = state.lv >= 1 && !anim ? reader.port : null;
    goal.fov = state.lv === 2 ? FOV : GAL_FOV;
    if (port) framePort(port);
    const sysPort = !!port && state.lv === 2;
    const galPort = port && state.lv === 1 ? port : null;

    if (anim) {
      anim.t = Math.min(1, anim.t + Math.min(0.25, raw) / anim.dur);
      anim.f(anim.from + (anim.to - anim.from) * anim.t);
      if (anim.t >= 1) {
        const d = anim.done;
        anim = null;
        goal.r = rig.r;
        d?.();
        aim();
      }
    } else {
      if (state.lv === 0) {
        if (!dragging) turnHome(dt);
        else orbit.turn = 0;
        goal.r = homeR();
      } else if (!dragging) {
        rig.th += rig.vt;
        rig.ph = THREE.MathUtils.clamp(rig.ph + rig.vp, 0.35, 2.75);
        rig.vt *= 0.94;
        rig.vp *= 0.94;
        if (sysPort) {
          // back to the side the porthole sees the system from
          const e = reduce ? 1 : 1 - 0.01 ** dt;
          rig.th += Math.atan2(Math.sin(sysTh - rig.th), Math.cos(sysTh - rig.th)) * e;
          rig.ph += (PORT_PH - rig.ph) * e;
        } else if (galPort) {
          // the head's camera holds still: only the galaxy turns
          rig.vt = rig.vp = 0;
          rig.ph += (HEAD_PH - rig.ph) * (reduce ? 1 : 1 - 0.002 ** dt);
        } else if (head.mix > 0 && state.lv === 1) {
          rig.ph += (GAL_PH - rig.ph) * (reduce ? 1 : 1 - 0.01 ** dt);
        } else if (!reduce && Math.abs(rig.vt) < 0.0004)
          rig.th += dt * (state.lv === 1 ? 0.012 : 0.03);
      }
      // the porthole follows the reader's scroll, so the camera follows it closely
      const k = reduce ? 1 : 1 - (port ? 0.0004 : 0.025) ** dt;
      const far = rig.r > (state.lv === 0 ? home.view.r * 1.8 : 300) && !port;
      rig.r += (goal.r - rig.r) * k * (far ? 0.55 : 1);
      if (state.lv === 1 && !reduce) galTime += dt;
    }
    const k = reduce ? 1 : 1 - (port ? 0.0004 : 0.03) ** dt;
    // the jumps and the dive set their own lens
    if (!anim) camera.fov += (goal.fov - camera.fov) * k;
    rig.ox += (goal.ox - rig.ox) * k;
    rig.oy += (goal.oy - rig.oy) * k;
    placeCamera();
    tickHead(galPort, dt, raw);
    ring.rotation.y = time * 0.35;
    if (universe.visible) {
      for (const g of galaxies) set(g.pts, 'uTime', time);
      // inside a jump the camera's angle is the home's
      if (home.oval) {
        placeGalaxies(rig.th);
        drawLines();
      }
    }
    tickRun(dt);

    // ---- universe labels, hover and the name
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    discs = centers.map((c, i) => {
      const p = project(c);
      const edge = project(tmp.copy(c).addScaledVector(right, GAL_R * (galaxies[i]?.k ?? 1)));
      return { ...p, rad: Math.max(48, Math.hypot(edge.x - p.x, edge.y - p.y)) };
    });
    const pointedAt = [over, focused, toolHover].find((i) => i > -1) ?? galaxyAt(pointer);
    hover = state.lv !== 0 || anim || (dragging && moved >= 6) ? -1 : pointedAt;
    const pc = project(ORIGIN);
    const [cw, ch] = sizes.core as [number, number];
    const warp = shared.uWarp.value;
    const near = rig.r / Math.max(1, goal.r);
    landed ||= near < 1.15;
    const arrived = landed ? 1 : sm(1.6, 1.15, near);
    const coreAt = { x: pc.x - cw / 2, y: pc.y - ch / 2, w: cw, h: ch };
    const names = discs.map((p, i): Box => {
      const c = centers[i] as THREE.Vector3;
      const s = labelScale(W, camera.position.distanceTo(c), galaxies[i]?.k ?? 1);
      // every section reads the same: far ones are smaller, not dimmer
      const o = p.behind ? 0 : (1 - warp * 2) * arrived;
      const label = labels[i] as HTMLElement;
      const [w = 0, h = 0] = (sizes.labels[i] ?? []).map((x) => x * s);
      (items[i] as HTMLElement).style.transform = `translate(${p.x}px, ${p.y}px)`;
      label.style.setProperty('--s', s.toFixed(3));
      label.style.setProperty('--o', Math.max(0, o).toFixed(3));
      label.classList.toggle('hot', hover === i);
      return { x: p.x - w / 2, y: p.y - h / 2, w, h };
    });
    homeBoxes = [coreAt, ...names];
    if (shown === 0)
      preview.tick({
        dt,
        on: hover,
        names,
        // the name's own letters: its halo gives way
        core: { x: coreAt.x + 28, y: coreAt.y + 18, w: cw - 56, h: ch - 36 },
        tips: (i, n) => {
          const { group } = galaxies[i] as (typeof galaxies)[number];
          group.updateMatrixWorld();
          const tips = Array.from({ length: n }, (_, a) =>
            project(group.localToWorld(tmp.set(...spiral(a, n, 1.14, GAL_R, time)))),
          );
          return { centre: discs[i] as (typeof discs)[number], tips };
        },
        screen: { w: W, h: H },
        sky,
      });
    const away = isAway();
    if (homeView.hidden === away) {
      if (!away && document.activeElement === homeView) core.focus({ preventScroll: true });
      homeView.hidden = !away;
    }
    coreBox.style.transform = `translate(${pc.x}px, ${pc.y}px) translate(-50%, -50%)`;

    // ---- galaxy: systems follow their arms; tags
    if (state.sec > -1 && galaxyGroup.visible) {
      const D = detail(state.sec);
      set(D.pts, 'uTime', galTime);
      const forward = !anim || (anim.to === 1 && state.lv === 1);
      if (forward && state.lv === 1) {
        for (const s of D.systems) place3(s, s.pos, D);
        for (const c of D.cats) place3(c, c.pos, D);
      }
      const reveal = get(D.pts, 'uReveal');
      const fade = 1 - diveNames;
      const spread: { t: Tag; x: number; y: number }[] = [];
      const heads: typeof spread = [];
      const loose: typeof spread = [];
      const listed: typeof spread = [];
      const shut = state.lv === 1 && reader.isOpen;
      for (const t of tags) {
        if (t.kind === 'planet') continue;
        // behind its window's head there is nothing to lay out
        if (shut && head.mix === 1) {
          t.el.style.visibility = 'hidden';
          t.lit = false;
          continue;
        }
        // a galaxy in its window's porthole shows no names: nothing behind the window is a link
        let o = shut ? 0 : fade * (1 - head.mix);
        if (t.kind === 'gcore') {
          put(t.el, ORIGIN, 'translate(-50%, -50%)');
          o *= sm(0.3, 0.8, reveal);
          if (crumb) crumb.style.opacity = catMix.toFixed(3);
        } else if (t.kind === 'cat' && t.c) {
          // the categories fold towards the core as the open one's systems unfold
          tmp.copy(t.c.pos).lerp(ORIGIN, ease(catMix) * 0.6);
          put(t.el, tmp, 'translate(-15px, -50%)');
          // beside its arm where there is room; a phone's sliver of sky takes a column
          if (mobile() && (D.always || D.cats.length === D.arms.length)) {
            t.el.style.visibility = '';
            heads.push({ t, ...project(tmp) });
          } else {
            t.y = undefined;
            loose.push({ t, ...project(tmp) });
          }
          o *= sm(t.c.u - 0.05, t.c.u + 0.05, reveal * 1.08) * (1 - sm(0, 0.6, catMix));
          t.el.classList.toggle('hot', (catHover || canvasCat) === t.c.name);
        } else if (t.s && catFor(D, t.s)) {
          // a system of a crowded galaxy leaves its category's chip, one after another
          const c = catFor(D, t.s);
          const f = (t.k ?? 0) / Math.max(1, (t.n ?? 1) - 1);
          const q = t.s.a === state.arm && c ? sm(0.25 + f * 0.3, 0.65 + f * 0.3, catMix) : 0;
          if (c) tmp.lerpVectors(c.pos, t.s.pos, easeOut(q));
          put(t.el, tmp, 'translate(-15px, -50%)');
          o *= q;
          t.el.classList.toggle('hot', (sysHover || canvasSys) === t.s.label);
          if (D.always) {
            // the whole category from the start: a chip that joined later would push the others
            if (t.s.a === state.arm) {
              t.el.style.visibility = '';
              listed.push({ t, ...project(tmp) });
            } else t.y = undefined;
          } else if (q > 0) spread.push({ t, ...project(tmp) });
        } else if (t.kind === 'arm') {
          tmp.set(...spiral(t.a as number, Math.max(1, D.arms.length), 1.08, DET_R, galTime));
          put(t.el, tmp, 'translate(-50%, -50%)');
          t.w ||= t.el.offsetWidth;
          // an arm's name stays beside its tip and in sight, and gives way to the chips
          const at = project(tmp);
          const y = THREE.MathUtils.clamp(at.y, stage.y + 8, stage.y + stage.h - 8);
          loose.push({ t, x: at.x - t.w / 2 + 15, y });
          o *= sm(0.8, 1, reveal);
        } else if (t.s) {
          put(t.el, t.s.pos, 'translate(-15px, -50%)');
          loose.push({ t, ...project(t.s.pos) });
          o *= sm(t.s.u - 0.05, t.s.u + 0.05, reveal * 1.08);
          // on its own in a crowded galaxy: it fades with the chips while a category is open
          if (D.grouped) o *= 1 - sm(0, 0.6, catMix);
          t.el.classList.toggle('hot', (sysHover || canvasSys) === t.s.label);
        }
        t.el.style.opacity = o.toFixed(3);
        t.lit = o > 0.05;
        if (o < 0.001) t.el.style.visibility = 'hidden';
        t.el.style.pointerEvents = o > 0.5 && !anim ? '' : 'none';
      }
      if (spread.length) unstack(spread, dt);
      if (loose.length) unstack(loose, dt);
      if (heads.length) columnOf(heads, dt);
      if (listed.length) columnOf(listed, dt);
      // a system under the pointer on the canvas (its button has its own hover)
      canvasSys = '';
      canvasCat = '';
      if (state.lv === 1 && !anim && !dragging) {
        let sd = 26;
        if (D.grouped && state.arm < 0)
          for (const c of D.cats) {
            const sp = project(c.pos);
            const d = Math.hypot(sp.x - pointer.x, sp.y - pointer.y);
            if (d < sd) {
              sd = d;
              canvasCat = c.name;
            }
          }
        for (const s of D.systems) {
          // a crowded galaxy: the systems on their own while its categories show, else the
          // open category's
          if (D.grouped && (catFor(D, s) ? s.a !== state.arm : state.arm >= 0)) continue;
          const sp = project(s.pos);
          const d = Math.hypot(sp.x - pointer.x, sp.y - pointer.y);
          if (d < sd) {
            sd = d;
            canvasSys = s.label;
            canvasCat = '';
          }
        }
      }
    }
    hush();
    if (systemGroup.visible) {
      if (!reduce && !hotPlanet) sysTime += dt;
      hotPlanet = pointed(port);
      tickSystem(sysPort ? (port?.k ?? 0) : 0, hotPlanet);
      dialog.classList.toggle('aimed', !!hotPlanet);
      const s = systemGroup.scale.x;
      for (const t of tags) {
        if (t.kind !== 'planet' || !t.p) continue;
        tmp.copy(t.p.pos).multiplyScalar(s).add(systemGroup.position);
        put(t.el, tmp, 'translate(-50%, calc(-100% - 26px))');
        t.el.classList.toggle('on', t.p === hotPlanet);
      }
    }
    canvas.style.cursor = dragging
      ? 'grabbing'
      : hover > -1 || canvasSys || canvasCat
        ? 'pointer'
        : 'grab';

    const r = rig.r.toFixed(0);
    if (root.dataset.r !== r) root.dataset.r = r;
    // Expose the links only after their first projection, so early clicks hit the right target.
    if (!hero.hasAttribute('data-ready')) hero.dataset.ready = 'true';
    renderer.render(scene, camera);
    if (running()) raf = requestAnimationFrame(frame);
  }

  show(0);
  setRunning();
  run();

  // ---------------------------------------------------------------- routes (the URL hash)
  // `#about`, `#projects/agent-harness`: travel there as if by hand, then open the window. The
  // header links, shared URLs and links inside the window all come in this way.
  const fromHash = () => {
    const r = parseHash(location.hash);
    if (!r) {
      // the browser's Back leaves the window the way its own button does
      const open = reader.isOpen;
      reader.close(true);
      if (open) climb();
      return;
    }
    if (reader.isOpen && sameRoute(r, reading)) return;
    reader.close(true);
    travel(r, () => read(r, 'none'));
  };
  on(window, 'hashchange', fromHash);
  fromHash();

  return {
    run,
    fire,
    destroy() {
      cancel();
      ac.abort();
      io.disconnect();
      ro.disconnect();
      sizeRo.disconnect();
      cancelAnimationFrame(raf);
      for (const m of materials) m.dispose();
      for (const D of details.values()) D.head?.dispose();
      for (const t of logoMaps.values()) t.dispose();
      for (const D of details.values()) D.trails?.lines.geometry.dispose();
      beacon.material.dispose();
      glow.dispose();
      renderer.dispose();
      atlas.dispose();
    },
  };
}
