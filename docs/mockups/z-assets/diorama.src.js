// Sketch of the diorama (y-home-space.html, 1) with a free orbit. At rest it is today's home, point by
// point; the galaxies now lie near one plane, so from any side they stand apart. B and C add play.
import * as THREE from '../../../node_modules/three/build/three.module.js';
import { ARM_SPIN, ARM_WIND, buildGalaxy, filament, GLYPHS, labelY, PLACES, restingPlace, rng, ROUND, spiral } from '../../../src/scripts/constellation/layout.ts';

/* shaders */

/** C: a ripple crosses the plane (`uWave*`) and the stars give way to a moving cursor (`uCur`). */
const PLAY = `
  uniform vec3 uWaveO[3]; uniform float uWaveR[3], uWaveA[3], uCurK; uniform vec2 uCur;
  float waveAt(vec3 w){
    float a = 0.;
    for (int i = 0; i < 3; i++) a = max(a, uWaveA[i] * smoothstep(7., 0., abs(length(w.xz - uWaveO[i].xz) - uWaveR[i])));
    return a;
  }
  vec4 part(vec4 p, vec2 res){
    vec2 d = (p.xy / p.w * .5 + .5) * res - uCur; float l = length(d), r = 130. * res.y / 900.;
    p.xy += d / max(l, 1.) * uCurK * pow(smoothstep(r, 0., l), 1.4) * r * .5 / res * 2. * p.w;
    return p;
  }
`;
const WORLD = (p) => `vec3 wp = (modelMatrix * vec4(${p}, 1.)).xyz; float wv = waveAt(wp); wp.y += wv * 4.; vec4 mv = viewMatrix * vec4(wp, 1.);`;
const patch = (text, pairs) => pairs.reduce((t, [a, b]) => { if (!t.includes(a)) throw new Error(a); return t.replace(a, () => b); }, text);
const GALAXY_PLAY = PLAY + patch(GALAXY_VS, [
  ['vec4 mv = modelViewMatrix * vec4(p, 1.);', WORLD('p')],
  ['vHot = pulse;', 'vHot = max(pulse, wv); vA *= 1. + wv;'],
  ['gl_Position = projectionMatrix * mv;', 'gl_Position = part(projectionMatrix * mv, uRes);'],
]);
const SPRITE_PLAY = `uniform vec2 uRes;${PLAY}${patch(SPRITE_VS, [
  ['vec4 mv = modelViewMatrix * vec4(position, 1.);', WORLD('position')],
  ['vCol = aCol;', 'vCol = wv > .35 ? 2. : aCol; vA *= 1. + wv * 5.; gl_PointSize *= 1. + wv * .7;'],
  ['gl_Position = projectionMatrix * mv;', 'gl_Position = part(projectionMatrix * mv, uRes);'],
])}`;

// the site's own content: each section and its arms
// `ring`: what surrounds each galaxy when it is previewed, one per arm (contact has two arms, so its
// four ways in stand evenly round). Each: its symbol (public/icons) or, with none, its initials; its name.
const SEC = [
  { id: 'about', name: 'Sobre mí', arms: 3, ring: [['profile', 'mi perfil'], ['network', 'mi enfoque'], ['compass', 'objetivos profesionales']] },
  { id: 'experience', name: 'Experiencia', arms: 3, ring: [['=HP', 'experiencia laboral'], ['=UA', 'formación académica'], ['google-icon', 'certificaciones']] },
  { id: 'projects', name: 'Proyectos', arms: 5, ring: [['scikitlearn', 'crispness-model'], ['bot', 'agent-harness'], ['gamepad-2', 'snake-pixelart'], ['linux-tux', 'heim'], ['typescript-mono', 'portfolio']] },
  { id: 'stack', name: 'Habilidades', arms: 5, ring: [['sparkles', 'inteligencia artificial'], ['scikitlearn', 'machine learning'], ['nestjs', 'backend'], ['python', 'lenguajes'], ['git', 'herramientas']] },
  { id: 'contact', name: 'Contacto', arms: 2, ring: [['mail', 'correo'], ['=PDF', 'cv'], ['github', 'github'], ['linkedin', 'linkedin']] },
];
const NOTES = {
  1: 'El salto que ya tiene el sitio: estrellas en rayas, destello y la galaxia se forma.',
  2: 'El motor carga, salta, sostiene el túnel de luz y frena de golpe frente a la galaxia.',
  3: 'Un corredor de código, sin cortes: la galaxia espera al fondo y sus elementos pasan a los lados.',
};
const TAU = Math.PI * 2;
const HOME_R = 165, HOME_TH = 0.6, HOME_PH = 1.25, SWAY = 0.09, GAL_R = 25, DET_R = 45, GAL_PH = 0.92;
const ROLL = [0.16, -0.24, 0.2, -0.14, 0.12], LIFT = [0, 0.05, -0.08, 0.04, -0.03];
const FOV = 50, LONG = 30;
const tanOf = (deg) => Math.tan((deg * Math.PI) / 360);
const TAN = tanOf(FOV);
const { lerp, clamp } = THREE.MathUtils;
const sm = (a, b, t) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const $ = (s) => document.querySelector(s);
const hero = $('.hero'), canvas = $('#gl'), coreBox = $('.core'), bar = $('header.bar'), dock = $('.dockx');
const params = new URLSearchParams(location.search);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const still = reduce || params.has('still');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setClearColor(new THREE.Color('#07080b'), 1);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 3000);

// ------------------------------------------------------------ the site's materials
const atlasC = document.createElement('canvas');
atlasC.width = atlasC.height = 1024;
const atlas = new THREE.CanvasTexture(atlasC);
atlas.minFilter = THREE.LinearMipmapLinearFilter;
atlas.anisotropy = 4;
const paintAtlas = () => {
  const c = atlasC.getContext('2d');
  c.clearRect(0, 0, 1024, 1024);
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
  GLYPHS.forEach((g, i) => {
    c.font = `500 ${g.length > 2 ? 40 : 58}px "JetBrains Mono", monospace`;
    c.fillText(g, (i % 8) * 128 + 64, Math.floor(i / 8) * 128 + 66);
  });
  atlas.needsUpdate = true;
};
document.fonts.load('500 58px "JetBrains Mono"').then(paintAtlas, paintAtlas);
const color = (h) => ({ value: new THREE.Color(h) });
const shared = {
  uTime: { value: 0 }, uPx: { value: renderer.getPixelRatio() }, uAtlas: { value: atlas }, uWarp: { value: 0 }, uZoom: { value: 1 },
  uRes: { value: new THREE.Vector2(1, 1) }, uQuiet: { value: Array.from({ length: QUIET_N }, () => new THREE.Vector4()) },
  uWaveO: { value: [0, 1, 2].map(() => new THREE.Vector3()) }, uWaveR: { value: [0, 0, 0] }, uWaveA: { value: [0, 0, 0] },
  uCur: { value: new THREE.Vector2(-1e4, -1e4) }, uCurK: { value: 0 },
  uCold: color('#d6dfeb'), uAcc: color('#c8f051'), uSig: color('#e6ff2e'), uRed: color('#ff6b6b'),
};
const mat = (vertexShader, fragmentShader, uniforms) => new THREE.ShaderMaterial({
  uniforms: { ...shared, ...uniforms }, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
const geo = (attrs) => {
  const g = new THREE.BufferGeometry();
  for (const [k, [a, n]] of Object.entries(attrs)) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
  return g;
};
const sprite = (p, g, s, c, k, o = {}) => {
  const pts = new THREE.Points(
    geo({ position: [p, 3], aGlyph: [g, 1], aSize: [s, 1], aCode: [c, 1], aPhase: [g.map((_, i) => i * 1.7), 1], aCol: [k, 1] }),
    mat(SPRITE_PLAY, SPRITE_FS, { uFar: { value: o.far ?? 1e4 }, uAlpha: { value: o.alpha ?? 1 } }));
  pts.frustumCulled = false;
  return pts;
};
function galaxyPoints(o) {
  const f = buildGalaxy({ codeRate: 0.34, codeSize: [1.7, 2.4], ...o });
  const pts = new THREE.Points(geo({
    position: [new Float32Array(o.n * 3), 3], aArm: [f.arm, 1], aU: [f.u, 1], aJit: [f.jitter, 3], aGlyph: [f.glyph, 1], aPhase: [f.phase, 1], aSize: [f.size, 1], aCode: [f.code, 1],
  }), mat(GALAXY_PLAY, GALAXY_FS, {
    uTime: { value: 0 },
    uR: { value: o.R }, uArms: { value: o.arms }, uThick: { value: o.thick ?? 0.05 }, uWind: { value: ARM_WIND }, uSpin: { value: o.spin ?? ARM_SPIN },
    uMin: { value: o.min ?? 1.3 }, uCore: { value: o.core ?? 0.25 }, uReveal: { value: 1 }, uSwirl: { value: 0 }, uFocus: { value: new THREE.Vector3() },
    uShow: { value: o.show ?? 1 }, uLit: { value: 1 }, uHi: { value: 0 }, uPulse: { value: o.pulse ?? 1 }, uNear: { value: 7 }, uFar: { value: 1e4 }, uGlyph: { value: 1 },
    uArmSel: { value: -1 }, uArmDim: { value: 0 },
  }));
  pts.frustumCulled = false;
  return pts;
}
const U = (o) => o.material.uniforms;

// ------------------------------------------------------------ today's elements
let field;
{
  const rnd = rng(3), p = [], g = [], s = [], c = [];
  for (let i = 0; i < 1100; i++) {
    const u = rnd() * 2 - 1, t = rnd() * TAU, q = Math.sqrt(1 - u * u), r = 120 + rnd() * 580, code = rnd() < 0.5;
    p.push(r * q * Math.cos(t), r * u, r * q * Math.sin(t));
    g.push(Math.floor(rnd() * GLYPHS.length)); s.push(code ? 6 + rnd() * 5 : 1.4 + rnd() * 1.6); c.push(code ? 1 : 0);
  }
  field = sprite(p, g, s, c, g.map(() => 0), { far: 900, alpha: 0.42 });
  scene.add(field);
}
const galaxies = SEC.map((sec, i) => {
  const group = new THREE.Group(), n = sec.arms;
  const pts = galaxyPoints({ seed: 40 + i, n: 330 * n + 300, arms: n, R: GAL_R });
  group.add(pts); scene.add(group);
  return { sec, i, group, pts, show: 1, home: new THREE.Vector3(), c: new THREE.Vector3(), off: new THREE.Vector3(), vel: new THREE.Vector3(), t: 0, k: 1, rest: new THREE.Quaternion() };
});
const ring = (() => {
  const rnd = rng(5), p = [], g = [], s = [], k = [];
  for (let j = 0; j < 200; j++) {
    const t = rnd() * TAU, r = 5.5 + rnd() * 3 + rnd() ** 3 * 4;
    p.push(Math.cos(t) * r, (rnd() - 0.5) * 0.5, Math.sin(t) * r);
    g.push(GLYPHS.indexOf(rnd() < 0.5 ? '0' : '1')); s.push(3.4 + rnd() * 2); k.push(rnd() < 0.35 ? 2 : 0);
  }
  const o = sprite(p, g, s, g.map(() => 1), k, { alpha: 0.75 });
  o.rotation.set(0.55, 0, 0.25);
  scene.add(o);
  return o;
})();
const order = ROUND.map((id) => SEC.findIndex((s) => s.id === id));
const chords = order.map((a, i) => [a, order[(i + 1) % order.length]]);
const lines = new THREE.LineSegments(new THREE.BufferGeometry(), mat(FIL_VS, FIL_FS, { uPk: { value: Array(6).fill(-1) }, uLit: { value: Array(6).fill(1) }, uCore: { value: 0 } }));
lines.frustumCulled = false;
scene.add(lines);
/** Paths from the centre (`g` its section) and between neighbours (6), as the site's dashes. */
function drawLines(spokes, links) {
  const p = [], t = [], g = [];
  const add = (path, k) => { for (let j = 0; j < path.length - 1; j++) { p.push(...path[j], ...path[j + 1]); t.push(j / (path.length - 1), (j + 1) / (path.length - 1)); g.push(k, k); } };
  spokes.forEach((path, i) => { add(path, i); });
  for (const path of links) add(path, 6);
  lines.geometry.dispose();
  lines.geometry = geo({ position: [p, 3], aT: [t, 1], aG: [g, 1] });
}
const straight = (a, b, n = 24) => Array.from({ length: n + 1 }, (_, j) => a.clone().lerp(b, j / n).toArray());

// ------------------------------------------------------------ the space around, on every side
const space = new THREE.Group();
scene.add(space);
{
  const rnd = rng(17), gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  // a thin sheet of dust on the plane the galaxies share: it is what shows the turn
  let p = [], g = [], s = [], c = [], k = [];
  for (let i = 0; i < 2300; i++) {
    const r = 16 + 150 * Math.sqrt(rnd()), t = rnd() * TAU, code = rnd() < 0.2;
    p.push(Math.cos(t) * r, gauss() * 3.2, Math.sin(t) * r);
    g.push(Math.floor(rnd() * GLYPHS.length)); s.push(code ? 1.7 + rnd() * 1.1 : 0.7 + rnd() * 0.7); c.push(code ? 1 : 0); k.push(0);
  }
  space.add(sprite(p, g, s, c, k, { alpha: 0.6 }));
  // glyphs over and under it, near enough to slide past
  p = []; g = []; s = []; c = []; k = [];
  for (let i = 0; i < 130; i++) {
    const r = 40 + 130 * rnd(), t = rnd() * TAU, y = (rnd() < 0.5 ? -1 : 1) * (22 + rnd() * 70);
    p.push(Math.cos(t) * r, y, Math.sin(t) * r);
    g.push(Math.floor(rnd() * GLYPHS.length)); s.push(2.2 + rnd() * 2.2); c.push(1); k.push(rnd() < 0.12 ? 1 : 0);
  }
  space.add(sprite(p, g, s, c, k, { alpha: 0.42 }));
  // other galaxies, far off all round
  for (let i = 0; i < 26; i++) {
    const o = galaxyPoints({ seed: 200 + i, n: 170, arms: 2 + (i % 3), R: 22 + rnd() * 26, min: 0.9, show: 0.85, pulse: 0, core: 1, codeRate: 0 });
    const y = 0.35 - 1.3 * ((i + 0.5) / 26), q = Math.sqrt(1 - Math.min(1, y * y)), t = i * 2.39996, r = 380 + rnd() * 260;
    o.position.set(Math.cos(t) * q * r, y * r, Math.sin(t) * q * r);
    o.rotation.set(rnd() * 2 - 1, rnd() * TAU, rnd() * 2 - 1);
    space.add(o);
  }
}

// ------------------------------------------------------------ what the jumps show
/** Today's streaks (scene.ts): each tail is pushed down the view axis, so it projects as a ray. */
const streaks = (() => {
  const src = field.geometry.attributes.position.array, p = [], e = [];
  for (let i = 0; i < src.length; i += 6) { p.push(src[i], src[i + 1], src[i + 2], src[i], src[i + 1], src[i + 2]); e.push(0, 1); }
  const o = new THREE.LineSegments(geo({ position: [p, 3], aEnd: [e, 1] }), mat(STREAK_VS, STREAK_FS, {}));
  o.frustumCulled = false; scene.add(o);
  return o;
})();
/** The tunnel the two new jumps go through, in the camera's own space: `position.z` is how far
 * ahead each mark starts; it comes nearer as `uTravel` grows, and drags a tail `uLen` long. */
const TUNNEL = 420;
const tunnel = { uTravel: { value: 0 }, uLen: { value: 0 }, uGo: { value: 0 } };
const AHEAD = `
  uniform float uTravel, uLen, uGo;
  float ahead(){ return mod(position.z - uTravel, ${TUNNEL}.) + 1.; }
  float seen(float d){ return uGo * smoothstep(${TUNNEL}., ${TUNNEL * 0.55}, d) * smoothstep(1., 14., d); }`;
const beams = (() => {
  const rnd = rng(71), p = [], e = [], c = [];
  for (let i = 0; i < 1500; i++) {
    const t = rnd() * TAU, r = 7 + 70 * rnd() ** 1.5, x = Math.cos(t) * r, y = Math.sin(t) * r, z = rnd() * TUNNEL, k = rnd() < 0.16 ? 1 : 0;
    p.push(x, y, z, x, y, z); e.push(0, 1); c.push(k, k);
  }
  const o = new THREE.LineSegments(geo({ position: [p, 3], aEnd: [e, 1], aCol: [c, 1] }), mat(`${AHEAD}
    attribute float aEnd, aCol; uniform float uDim; varying float vA, vEnd, vCol;
    void main(){ float d = ahead(); vEnd = aEnd; vCol = aCol; vA = seen(d) * (1. - aEnd) * mix(smoothstep(230., 70., d), 1., step(.9, uDim)); gl_Position = projectionMatrix * vec4(position.xy, -d - aEnd * uLen, 1.); }`,
  'uniform vec3 uCold, uAcc, uSig; uniform float uDim; varying float vA, vEnd, vCol; void main(){ gl_FragColor = vec4(mix(mix(uCold, uAcc, vCol), uSig, vCol * (1. - vEnd) * .6), vA * .95 * uDim); }', { ...tunnel, uDim: { value: 1 } }));
  o.frustumCulled = false; scene.add(o);
  return o;
})();
/** The corridor's walls: code, wound in four arms like a galaxy's, each glyph with its echo behind. */
const walls3 = (() => {
  const rnd = rng(72), p = [], g = [], a = [], e = [], c = [];
  for (let i = 0; i < 1500; i++) {
    const z = rnd() * TUNNEL, t = (i % 4) * (TAU / 4) + (z / TUNNEL) * TAU + (rnd() - 0.5) * 0.95, r = 27 + (rnd() - 0.3) * 16, gl = Math.floor(rnd() * GLYPHS.length), k = rnd() < 0.24 ? 1 : 0;
    for (let j = 0; j < 4; j++) { p.push(Math.cos(t) * r, Math.sin(t) * r, z); g.push(gl); a.push(5 + (i % 5) * 0.9); e.push(j / 3); c.push(k); }
  }
  const o = new THREE.Points(geo({ position: [p, 3], aGlyph: [g, 1], aSize: [a, 1], aEnd: [e, 1], aCol: [c, 1] }), mat(`${AHEAD}
    attribute float aGlyph, aSize, aEnd, aCol; uniform float uPx, uZoom; varying float vA, vNear, vGlyph, vCol;
    void main(){ float d = ahead(), q = d + aEnd * uLen; vNear = 1.; vGlyph = aGlyph; vCol = aCol; vA = seen(d) * smoothstep(270., 90., d) * pow(1. - aEnd * .8, 1.6); gl_PointSize = clamp(aSize * uPx * 300. * uZoom / q, 3. * uPx, 80. * uPx); gl_Position = projectionMatrix * vec4(position.xy, -q, 1.); }`, SPRITE_FS, tunnel));
  o.frustumCulled = false; scene.add(o);
  return o;
})();
scene.add(camera);
/** The corridor's signs: what the galaxy ahead holds, passing by before the visitor lands. */
let signs = [];
function hangSigns(sec) {
  for (const w of signs) { camera.remove(w.o); w.o.material.map.dispose(); w.o.material.dispose(); }
  signs = sec.ring.map(([icon, name], n) => {
    const cv = document.createElement('canvas'), c = cv.getContext('2d'), F = '600 60px "JetBrains Mono", monospace';
    c.font = F; const w = c.measureText(name).width; cv.width = w + 150; cv.height = 110;
    const map = new THREE.CanvasTexture(cv);
    c.font = F; c.textBaseline = 'middle'; c.fillStyle = '#c8f051';
    if (icon[0] === '=') c.fillText(icon.slice(1), 0, 57, 100);
    else {
      const im = new Image(); im.onload = () => {
        const t = document.createElement('canvas'); t.width = t.height = 84; const x = t.getContext('2d'), f = 84 / Math.max(im.width, im.height);
        x.drawImage(im, 42 - (im.width * f) / 2, 42 - (im.height * f) / 2, im.width * f, im.height * f); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#c8f051'; x.fillRect(0, 0, 84, 84);
        c.drawImage(t, 4, 13); map.needsUpdate = true;
      };
      im.src = getComputedStyle(document.documentElement).getPropertyValue(`--${icon}`).trim().replace(/^url\((['"]?)(.*)\1\)$/, '$2');
    }
    c.fillStyle = '#e9edf2'; c.fillText(name, 118, 57);
    const o = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false, opacity: 0 }));
    const side = n % 2 ? 1 : -1, row = [0.42, -0.5, -0.62, 0.55, 0.3][n];
    // each reads outwards from the axis, so none crosses the galaxy ahead
    // (a phone is too narrow for that: there they pass over and under it)
    const tall = W < H, u = tall ? 1.7 : 2.7; o.center.set(tall ? 0.5 : side > 0 ? 0 : 1, 0.5);
    o.scale.set((cv.width / 110) * u, u, 1); o.visible = false; camera.add(o);
    return { o, x: tall ? 0 : side * 8, y: tall ? side * -(9 + 3 * (n % 3)) : row * 15, n };
  });
}

// ------------------------------------------------------------ places and cameras
let W = 0, H = 0, ver = -1;
const sky = { top: 0, bottom: 0 };
const sizes = { core: [0, 0], labels: [], cards: [] };
const TODAY = { fov: FOV, r: HOME_R, th: HOME_TH, ph: HOME_PH, lo: 0.35, hi: 2.75, give: 0 };
/** The free orbit. `lo`…`hi`: from almost overhead down to where the back ones would reach the name;
 * past them it still gives, `give` radians, and springs back. */
const FREE = { fov: LONG, r: 292, th: HOME_TH, ph: GAL_PH, lo: 0.1, hi: 1.2, give: 0.2 };
const FREE_TALL = { ...FREE, ph: 0.62, hi: 0.7 };
const M = () => (ver === 0 ? TODAY : W && W < H ? FREE_TALL : FREE);
const grabs = () => ver === 2 || ver === 4, answers = () => (ver === 3 || ver === 4) && !reduce;
/** How far each stands off the plane, so the set has some height when it turns. */
const HEIGHT = { about: 3, experience: -4, projects: 4, stack: -3, contact: 2 };
const offset = () => (W < H ? (H - sky.top - sky.bottom) / 2 : 38);
const baseR = () => M().r * Math.max(1, H / W);
const rig = { th: HOME_TH, ph: HOME_PH, vt: 0, vp: 0, fit: 1, zoom: 1, goalZoom: 1, back: false };
let at = -1, want = 0, mix = 0, trip = clamp(Number(params.get('trip') ?? 1), 1, 3), held = null, rush = false;

// ------------------------------------------------------------ the jumps
/** Seconds there and back. */
const TRIPS = { 1: [1.5, 1.3], 2: [2.4, 1.7], 3: [2.9, 1.9] };
const part = (p, a, b) => clamp((p - a) / (b - a), 0, 1), out3 = (t) => 1 - (1 - t) ** 3;
/** Every jump as a function of how far it is, `p`: 0 the home, 1 the open galaxy; the way back runs
 * it in reverse. `to`: how much the camera has turned to the galaxy; `r`, `fov`, `ph`: the camera;
 * `warp`: today's streaks; `go`, `speed`, `len`: the tunnel; `uni`: what is left of the home; `ui`:
 * its names; `reveal`: how much of the galaxy has formed. `r0`: the camera's distance at home,
 * `r1`: with the galaxy open. */
function jumpAt(p, r0, r1, fov0, ph0) {
  const J = { to: 1, r: r1, fov: LONG, ph: ver ? GAL_PH : ph0, warp: 0, go: 0, speed: 0, len: 0, uni: 0, ui: 0, reveal: 1, flash: 0 };
  if (p <= 0) return Object.assign(J, { to: 0, r: r0, fov: fov0, ph: ph0, uni: 1, ui: 1 });
  if (p >= 1) return J;
  if (trip === 1) {
    // the site's own (warpF in scene.ts): into the galaxy, a flash that hides the cut, out of the dark
    J.flash = Math.max(0, 1 - Math.abs(p - 0.5) / 0.07) * 0.85;
    if (p < 0.5) { const q = p / 0.5; return Object.assign(J, { to: ease(q), r: lerp(r0, 2.5, q ** 2.4), fov: lerp(fov0, FOV, q), ph: ph0, warp: q * q, uni: 1, ui: clamp(1 - 2 * q * q, 0, 1) }); }
    const q = (p - 0.5) / 0.5;
    return Object.assign(J, { r: lerp((r1 * 260) / 95, r1, out3(q)), warp: 1 - sm(0, 0.7, q), reveal: sm(0.05, 1, q) });
  }
  if (trip === 2) {
    // the engine charges, leaps, holds the tunnel and brakes hard in front of the galaxy
    const c = sm(0, 0.26, p), l = part(p, 0.24, 0.4), e = part(p, 0.68, 1);
    J.flash = Math.max(0, 1 - Math.abs(p - 0.4) / 0.05) * 0.4;
    J.go = p < 0.68 ? l * l : 1 - sm(0, 0.5, e);
    J.len = p < 0.68 ? 260 * l ** 3 : 260 * (1 - sm(0, 0.4, e));
    J.speed = p < 0.68 ? 1000 * l * l : 1000 * (1 - e) ** 4;
    if (p < 0.4) return Object.assign(J, { to: ease(part(p, 0, 0.3)), r: lerp(r0 * (1 + 0.09 * c), 6, l ** 3), fov: lerp(lerp(fov0, fov0 * 0.86, c), 96, l ** 2), ph: ph0, warp: Math.max(0.42 * c, l), uni: 1 - sm(0.55, 1, l), ui: 1 - sm(0, 0.2, p) });
    return Object.assign(J, { r: r1 * (1 + 15 * (1 - e) ** 5 - 0.07 * Math.sin(Math.PI * part(e, 0.3, 1))), fov: lerp(96, LONG, out3(e)), reveal: sm(0, 0.12, e), warp: 0.5 * (1 - sm(0, 0.3, e)) });
  }
  // the corridor: never a cut; the galaxy stays ahead, small, while its own elements go by
  const a = ease(part(p, 0, 0.26)), b = ease(part(p, 0.7, 1)), far = r1 * 1.7;
  return Object.assign(J, {
    to: a, r: lerp(lerp(r0, far, a), r1, b) * (1 - 0.12 * part(p, 0.26, 0.7) * (1 - b)), fov: lerp(lerp(fov0, 66, a), LONG, b), ph: lerp(ph0, J.ph, a),
    go: sm(0.1, 0.28, p) * (1 - sm(0.74, 0.93, p)), speed: 520 * sm(0.06, 0.3, p) * (1 - sm(0.7, 0.93, p)), len: 64 * sm(0.1, 0.32, p) * (1 - sm(0.68, 0.88, p)),
    uni: 1 - sm(0.08, 0.26, p), ui: 1 - sm(0, 0.13, p),
  });
}

function setCamera(th, ph, r) {
  const s = Math.sin(ph);
  camera.fov = M().fov; camera.aspect = W / H;
  camera.position.set(r * s * Math.cos(th), r * Math.cos(ph), r * s * Math.sin(th));
  camera.up.set(0, 1, 0); camera.lookAt(0, 0, 0);
  camera.setViewOffset(W, H, 0, offset(), W, H);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
function settle() {
  const m = M(), oy = offset(), places = PLACES[W < H ? 'tall' : 'wide'], phone = W < H ? 1.3 : 1;
  const view = { r: baseR(), th: m.th, ph: m.ph, tan: tanOf(m.fov), oy };
  Object.assign(rig, { th: m.th, ph: m.ph, vt: 0, vp: 0, fit: 1, zoom: 1, goalZoom: 1, back: false });
  setCamera(m.th, m.ph, view.r);
  const ahead = camera.position.clone().negate().normalize();
  for (const g of galaxies) {
    const pl = places[g.sec.id];
    if (ver === 0) { g.home.set(...restingPlace(pl, view, { w: W, h: H }, sky)); g.k = phone; }
    else {
      // where today's spot on screen meets the plane, and the scale that keeps today's size there
      const p = new THREE.Vector3(...restingPlace({ ...pl, far: 165 }, view, { w: W, h: H }, sky)), dir = p.sub(camera.position);
      g.home.copy(camera.position).addScaledVector(dir, (HEIGHT[g.sec.id] - camera.position.y) / dir.y);
      const far = g.home.clone().sub(camera.position).dot(ahead);
      g.k = (phone * far * tanOf(m.fov)) / (pl.far * Math.max(1, H / W) * TAN);
    }
    g.off.set(0, 0, 0); g.vel.set(0, 0, 0); g.c.copy(g.home); g.group.position.copy(g.c); g.group.scale.setScalar(g.k);
    face(g, m.ph); g.rest.copy(g.group.quaternion); g.y = undefined;
  }
  setSqueeze();
  field.scale.setScalar(ver ? TAN / tanOf(LONG) : 1);
  space.visible = ver > 0;
  drawAll();
}
/** Where each one stands with the camera at `th`. A phone's composition is far taller than wide, so
 * once turned they travel round an ellipse that fits its screen, evenly apart; at rest they are
 * where they are today. Elsewhere they stand still and only the camera moves. */
let squeeze = 1;
function standAt(th) {
  if (squeeze === 1) return;
  const s = Math.sin(th), c = Math.cos(th), d = th - M().th, w = sm(0.05, 0.75, Math.abs(d - Math.round(d / TAU) * TAU));
  for (const g of galaxies) {
    const a = lerp(g.a, g.even, w) - d, r = lerp(g.r, g.wide, w), x = (Math.cos(a) * r) / squeeze, z = Math.sin(a) * r;
    g.home.set(s * x + c * z, g.home.y, -c * x + s * z);
  }
}
function setSqueeze() {
  squeeze = 1;
  if (!ver || W >= H) return;
  const m = M(), s = Math.sin(m.th), c = Math.cos(m.th), u = (baseR() * tanOf(m.fov)) / (H / 2);
  const long = ((sky.bottom - sky.top) * 0.33 * u) / Math.cos(m.ph);
  squeeze = Math.max(1.01, long / ((W / 2 - 50) * u));
  for (const g of galaxies) {
    const x = (g.home.x * s - g.home.z * c) * squeeze, z = g.home.x * c + g.home.z * s;
    Object.assign(g, { a: Math.atan2(z, x), r: Math.hypot(x, z), wide: long });
  }
  const by = [...galaxies].sort((p, q) => p.a - q.a), base = by.reduce((n, g, k) => n + g.a - (k * TAU) / 5, 0) / 5;
  by.forEach((g, k) => { g.even = base + (k * TAU) / 5; });
}
const drawAll = () => { const cs = galaxies.map((g) => g.c); drawLines(cs.map((c) => filament(c.toArray(), 48)), chords.map(([a, b]) => straight(cs[a], cs[b]))); };

const v = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), B = new THREE.Matrix4(), Q = new THREE.Quaternion();
const ORIGIN = new THREE.Vector3(), target = new THREE.Vector3(), tmp = new THREE.Vector3();
const project = (p) => { v.copy(p).project(camera); return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H }; };
/** As scene.ts: a disc seen from the height an open one is. In the free orbit it is set once, at
 * rest: from there on the disc is an object that turns with the rest. */
function face(g, ph0) {
  Z.copy(camera.position).sub(g.group.position).normalize(); X.crossVectors(UP, Z).normalize(); Y.crossVectors(Z, X);
  const lean = clamp((ph0 - rig.ph) * 0.4, -0.2, 0.3);
  g.group.quaternion.setFromRotationMatrix(B.makeBasis(X, Y, Z))
    .multiply(Q.setFromAxisAngle(Z.set(0, 0, 1), ROLL[g.i] * (ver ? 0.6 : 1)))
    .multiply(Q.setFromAxisAngle(X.set(1, 0, 0), Math.PI / 2 - GAL_PH + LIFT[g.i] + lean))
    .multiply(Q.setFromAxisAngle(UP, rig.th - Math.PI / 2));
}
const labelScale = (g) => {
  const near = (camera.position.distanceTo(g.home) * tanOf(M().fov)) / TAN / (ver ? g.k : 1);
  return W < 768 ? 1 : clamp(190 / near, 0.95, 1.28);
};
/** How much further back the camera stands so that every name stays in the free sky. */
function fitAt(th, ph) {
  if (ver === 0) return 1;
  standAt(th);
  const m = W < 768 ? 14 : 14;
  for (let f = 1; f < 2.6; f += 0.02) {
    setCamera(th, ph, baseR() * f);
    if (galaxies.every((g) => {
      const p = project(g.home), s = labelScale(g), [lw, lh] = sizes.labels[g.i];
      // and most of its disc over the dock
      const disc = ((GAL_R * g.k * H) / 2 / (camera.position.distanceTo(g.home) * tanOf(M().fov))) * Math.max(0.6, Math.cos(ph));
      return p.x - (lw * s) / 2 > m - 10 && p.x + (lw * s) / 2 < W - m + 10 && p.y - (lh * s) / 2 > sky.top - 6 && p.y + (lh * s) / 2 < sky.bottom + 6 && p.y + disc * 0.86 < sky.bottom + 14 && p.y - disc * 0.8 > sky.top - 10;
    })) return f;
  }
  return 2.6;
}
function layout(e1) {
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), pc = project(ORIGIN), [cw, ch] = sizes.core;
  const occupied = [{ x: pc.x - cw / 2, y: pc.y - ch / 2, w: cw, h: ch }];
  const out = galaxies.map((g, i) => {
    const p = project(g.c), e = project(tmp.copy(g.c).addScaledVector(right, GAL_R * g.k)), rad = Math.max(48, Math.hypot(e.x - p.x, e.y - p.y));
    const depth = camera.position.distanceTo(g.c), s = labelScale(g), [lw, lh] = sizes.labels[i], w = lw * s, h = lh * s;
    let { x, y } = p;
    if (ver === 0) {
      x = clamp(p.x, w / 2 + 8, W - w / 2 - 8);
      const free = labelY(x, p.y, w, h, sky, occupied); y = e1 === 1 || g.y === undefined ? free : lerp(g.y, free, e1); if (e1 < 1 || g.y === undefined) g.y = y;
    }
    occupied.push({ x: x - w / 2, y: y - h / 2, w, h });
    return { p, rad, depth, s, x, y, w, h };
  });
  return { pc, out, occupied };
}

// ------------------------------------------------------------ DOM
const items = [...document.querySelectorAll('#systems li')], labels = items.map((l) => l.querySelector('.lbl'));
const flash = $('.flash'), layer = $('.layer'), gname = $('.gname'), hint = $('.hint'), REST = hint.textContent;
/** What surrounds a galaxy: a symbol and its name. `x`, `y` is where it is drawn, `q` how far it is out. */
const rings = galaxies.map((g) => g.sec.ring.map(([icon, name]) => {
  const el = document.createElement('span'), tile = document.createElement('i'), b = document.createElement('b');
  el.className = 'orb'; b.textContent = name;
  if (icon[0] === '=') tile.textContent = icon.slice(1); else { tile.className = 'ic'; tile.style.setProperty('--i', `var(--${icon})`); }
  el.append(tile, b); layer.append(el);
  return { el, tile, b, x: 0, y: 0, q: 0, seen: 0 };
}));
let over = -1, hover = -1, focus = -1, always = false, picked = 1;
/** The names' boxes: a phone shows them only once the galaxy is open. */
function measureRings() {
  for (const o of rings.flat()) { const b = o.b.offsetHeight; o.w = Math.max(TILE, o.b.offsetWidth); o.h = TILE + (b ? 3 + b : 0); }
}
function measure() {
  sky.top = bar.offsetHeight + 8; sky.bottom = dock.offsetTop - 8;
  sizes.core = [coreBox.offsetWidth, coreBox.offsetHeight];
  sizes.labels = labels.map((l) => [l.offsetWidth, l.offsetHeight]);
  sizes.cards = items.map((l) => l.querySelector('.lbl-x').offsetWidth);
  measureRings();
}
function resize() {
  W = hero.clientWidth; H = hero.clientHeight;
  renderer.setSize(W, H, false); renderer.getDrawingBufferSize(shared.uRes.value);
  measure(); settle();
}
let clock = 0, t0 = -9, last = 0, swayT = 0, time = Number(params.get('t') ?? 0);
const run = () => { t0 = clock; };
function pick(k) {
  close(true); ver = Math.min(k, 1); always = k === 2;
  document.documentElement.dataset.v = ver; picked = k;
  swayT = 0; waves.length = 0;
  if (W) { measure(); settle(); run(); }
}
function open(i) { if (want || mix > 0 || i < 0) return; at = i; want = 1; rush = false; hangSigns(SEC[i]); tunnel.uTravel.value = 0; gname.textContent = SEC[i].name; hero.classList.add('open'); measureRings(); }
function close(now) { want = 0; rush = false; hero.classList.remove('open'); measureRings(); if (now) { mix = 0; at = -1; } }
const goBack = () => { rig.back = true; rig.vt = rig.vp = 0; rig.goalZoom = 1; };
const waves = [];
/** A ripple from the point of the plane under (x, y). */
function wave(x, y) {
  const d = new THREE.Vector3((x / W) * 2 - 1, 1 - (y / H) * 2, 0.5).unproject(camera).sub(camera.position);
  if (d.y > -1e-3) return;
  waves.unshift({ o: camera.position.clone().addScaledVector(d, -camera.position.y / d.y), t: 0 }); waves.length = Math.min(3, waves.length);
}
// in a hurry: a press anywhere during a jump runs the rest of it four times as fast
hero.addEventListener('pointerdown', (e) => { if (mix > 0 && mix < 1 && !e.target.closest('.back')) rush = true; }, true);
$('.back').addEventListener('click', () => close());
$('.core-name').addEventListener('click', () => { run(); if (answers()) waves.unshift({ o: new THREE.Vector3(), t: 0 }); });
hint.addEventListener('click', goBack);
/** Picks a jump and shows it at once: into the next galaxy, or back out of the open one. */
let turnOf = 2;
const travel = () => { if (want) close(); else { open(order[turnOf % 5]); turnOf++; } };
const setTrip = (n) => { trip = n; for (const b of document.querySelectorAll('[data-trip]')) b.setAttribute('aria-pressed', String(Number(b.dataset.trip) === n)); $('[data-note]').textContent = NOTES[n]; };
for (const b of document.querySelectorAll('[data-trip]')) b.addEventListener('click', () => { if (mix > 0 && mix < 1) return; setTrip(Number(b.dataset.trip)); travel(); });
$('[data-go]').addEventListener('click', travel);
for (const a of document.querySelectorAll('header.bar a')) a.addEventListener('click', (e) => { e.preventDefault(); open(SEC.findIndex((s) => `#${s.id}` === a.hash)); });
/** The slow turn, in radians a second. 0.018 is what the universe did before (a lap in 6 min). It
 * eases to a stop (`turnK`) while a galaxy is pointed at, focused or open, so a name is never a
 * moving target, and goes on the way the visitor last threw it (`dir`). */
let spin = true, pace = Number(params.get('pace') ?? 0.018), dir = 1, turnK = 0;
const setSpin = (on) => { spin = on; $('[data-spin]').setAttribute('aria-pressed', String(!on)); };
const setPace = (n) => { pace = n; for (const b of document.querySelectorAll('[data-pace]')) b.setAttribute('aria-pressed', String(Number(b.dataset.pace) === n)); };
$('[data-spin]').addEventListener('click', () => setSpin(!spin));
for (const b of document.querySelectorAll('[data-pace]')) b.addEventListener('click', () => { setSpin(true); setPace(Number(b.dataset.pace)); });
addEventListener('keydown', (e) => {
  const turn = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (e.key === 'Escape') { if (want) close(); else goBack(); }
  else if (/^[1-3]$/.test(e.key)) $(`[data-trip="${e.key}"]`).click();
  else if (e.key.toLowerCase() === 'r') travel();
  else if (e.key.toLowerCase() === 'g') setSpin(!spin);
  else if (turn && !want) { e.preventDefault(); rig.back = false; rig.vt += turn[0] * 0.022; rig.vp += turn[1] * 0.014; }
});

// ------------------------------------------------------------ pointer: turn, zoom, grab
const pointer = { x: -1e4, y: -1e4 }, touches = new Map();
/** What the pointer holds: the space, or in B a galaxy (`i`). `on`: the galaxy it was pressed on. */
let lastMove = 0, drag = null, moved = 0, lastTap = 0, pinch = 0, stir = 0;
const local = (e) => { const b = hero.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
function press(e, on) {
  if (want || e.button > 0) return;
  touches.set(e.pointerId, local(e));
  canvas.setPointerCapture(e.pointerId);
  if (touches.size === 2) { const [a, b] = [...touches.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); release(); return; }
  Object.assign(pointer, local(e));
  drag = { ...local(e), on, i: grabs() ? on : -1, goal: new THREE.Vector3() }; moved = 0;
  if (drag.i > -1) drag.goal.copy(galaxies[drag.i].off);
  rig.back = false; rig.vt = rig.vp = 0;
}
const release = () => { drag = null; };
canvas.addEventListener('pointerdown', (e) => { const p = local(e); press(e, nearestTo(p)); });
labels.forEach((l, i) => {
  l.draggable = false;
  // a name is part of its galaxy: a drag that starts on it turns (or grabs) too
  l.addEventListener('pointerdown', (e) => { e.preventDefault(); press(e, i); });
  l.addEventListener('click', (e) => { e.preventDefault(); if (e.detail === 0) open(i); });
  l.addEventListener('mouseenter', () => { over = i; }); l.addEventListener('mouseleave', () => { over = -1; });
  l.addEventListener('focus', () => { if (l.matches(':focus-visible')) focus = i; }); l.addEventListener('blur', () => { focus = -1; });
});
canvas.addEventListener('pointermove', (e) => {
  const p = local(e), dx0 = p.x - pointer.x, dy0 = p.y - pointer.y;
  if (Math.abs(dx0) < 400) stir = Math.min(1, stir + Math.hypot(dx0, dy0) / 130);
  Object.assign(pointer, p);
  if (touches.has(e.pointerId)) touches.set(e.pointerId, p);
  if (touches.size === 2) { const [a, b] = [...touches.values()], d = Math.hypot(a.x - b.x, a.y - b.y); rig.goalZoom = clamp((rig.goalZoom * pinch) / d, 0.5, 1.45); pinch = d; return; }
  if (!drag || want) return;
  const dx = p.x - drag.x, dy = p.y - drag.y; drag.x = p.x; drag.y = p.y; moved += Math.abs(dx) + Math.abs(dy);
  if (drag.i > -1) {
    const g = galaxies[drag.i], u = (camera.position.distanceTo(g.c) * tanOf(M().fov)) / (H / 2);
    // it moves over the plane, as it lies, and pulls harder the further it is from its place
    X.setFromMatrixColumn(camera.matrixWorld, 0); Y.setFromMatrixColumn(camera.matrixWorld, 1);
    drag.goal.addScaledVector(X, dx * u).addScaledVector(Y, -dy * u);
    return;
  }
  const m = M();
  rig.vt = dx * 0.0046; rig.vp = -dy * 0.0042;
  const past = rig.ph > m.hi ? (rig.ph - m.hi) / (m.give || 1) : 0;
  if (m.give && past > 0 && rig.vp > 0) rig.vp *= Math.max(0, 1 - past) ** 2;
  rig.th += rig.vt; rig.ph = clamp(rig.ph + rig.vp, m.lo, m.hi + m.give); lastMove = performance.now();
});
const drop = (e) => {
  touches.delete(e.pointerId);
  const d = drag; release();
  // a flick keeps going, up to half a turn or so; letting go after a pause stops there
  const cap = ver ? 0.05 : 1, kept = performance.now() - lastMove < 90 ? 1 : 0;
  rig.vt = clamp(rig.vt, -cap, cap) * kept; rig.vp = clamp(rig.vp, -cap / 3, cap / 3) * kept;
  if (Math.abs(rig.vt) > 2e-3) dir = Math.sign(rig.vt);
  if (!d || want || e.type === 'pointercancel') return;
  if (moved >= 6) return;
  if (d.on > -1) { open(d.on); return; }
  if (ver === 0) return;
  const twice = clock - lastTap < 0.35; lastTap = clock;
  if (twice) goBack(); else if (answers()) wave(d.x, d.y);
};
canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
canvas.addEventListener('pointerleave', () => { if (!drag) pointer.x = pointer.y = -1e4; });
hero.addEventListener('wheel', (e) => { if (want) return; e.preventDefault(); rig.goalZoom = clamp(rig.goalZoom * (1 + Math.sign(e.deltaY) * 0.08), 0.5, 1.45); }, { passive: false });
let discs = [];
const nearestTo = (q) => { let best = -1, bd = 1e9; discs.forEach((o, i) => { const d = Math.hypot(o.p.x - q.x, (o.p.y - q.y) * 1.4); if (d < o.rad && d < bd) { bd = d; best = i; } }); return best; };

/** B: springs. A held galaxy trails the pointer; the others make room; all come home. */
function tickWeights(dt) {
  if (reduce) { for (const g of galaxies) g.off.set(0, 0, 0); return false; }
  let live = false;
  const steps = 3, h = dt / steps, held = drag?.i ?? -1, MAX = 50;
  for (let n = 0; n < steps; n++) for (const g of galaxies) {
    const f = new THREE.Vector3();
    if (g.i === held) {
      const goal = tmp.copy(drag.goal), l = goal.length(); if (l > 0) goal.multiplyScalar((MAX * Math.tanh(l / MAX)) / l);
      f.copy(goal).sub(g.off).multiplyScalar(190).addScaledVector(g.vel, -17);
    } else f.copy(g.off).multiplyScalar(-34).addScaledVector(g.vel, -3.4);
    for (const o of galaxies) if (o !== g && g.i !== held) {
      const d = new THREE.Vector3().subVectors(g.c, o.c), l = d.length() || 1, room = Math.min(0.92 * GAL_R * (g.k + o.k), g.home.distanceTo(o.home));
      if (l < room) f.addScaledVector(d, ((room - l) / l) * 46);
    }
    g.vel.addScaledVector(f, h); g.off.addScaledVector(g.vel, h); g.c.copy(g.home).add(g.off);
    if (g.off.lengthSq() > 0.002 || g.vel.lengthSq() > 0.01) live = true;
  }
  for (const g of galaxies) { if (!live) { g.off.set(0, 0, 0); g.vel.set(0, 0, 0); g.c.copy(g.home); } g.group.position.copy(g.c); }
  return live;
}

// ------------------------------------------------------------ loop
const TILE = 34;
const crash = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const room = (o) => [o.w / 2 + 8, W - o.w / 2 - 8, sky.top + TILE / 2, sky.bottom - o.h + TILE / 2];
const boxOf = (o, p) => ({ x: p.x - o.w / 2, y: p.y - TILE / 2, w: o.w, h: o.h });
/** Where a galaxy's elements stand: each takes the free place nearest to its arm's end, looking round
 * the galaxy and then further out. `walls`: the boxes to keep off, its own name first. */
const TURNS = [0]; for (let d = 6; d <= 180; d += 6) TURNS.push(d, -d);
const OUT = [1, 1.12, 1.26, 1.42, 1.6, 1.8, 2.05, 2.3];
function ringAt(i, walls, reach = 1.14) {
  const g = galaxies[i], ring = rings[i], own = walls[0], oc = { x: own.x + own.w / 2, y: own.y + own.h / 2 };
  const c = project(g.c), G = 6;
  const tips = ring.map((_, a) => { const p = project(g.group.localToWorld(new THREE.Vector3(...spiral(a, ring.length, reach, GAL_R, g.t)))); return { x: p.x - c.x, y: p.y - c.y }; });
  // the disc as the screen sees it, near enough: as wide as `rx`, as tall as `ry`
  const rx = Math.max(60, ...tips.map((p) => Math.abs(p.x))), ry = Math.max(46, ...tips.map((p) => Math.abs(p.y)));
  let best = null;
  for (let first = 0; first < ring.length; first++) {
    const at = [], taken = []; let sum = 0;
    for (let n = 0; n < ring.length; n++) {
      const a = (first + n) % ring.length, o = ring[a], [x0, x1, y0, y1] = room(o), th = Math.atan2(tips[a].y / ry, tips[a].x / rx);
      let pick = null;
      TURNS.forEach((d, k) => OUT.forEach((r, m) => {
        const key = k * 10 + m, cost = Math.abs(d) / 60 + (r - 1) * 2.4 - (o.key === key ? 0.12 : 0);
        if (pick && cost >= pick.cost) return;
        const t = th + (d * Math.PI) / 180, p = { x: c.x + Math.cos(t) * rx * r, y: c.y + Math.sin(t) * ry * r - o.h / 2 + TILE / 2 };
        if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) return;
        const box = boxOf(o, p), wide = { x: box.x - G, y: box.y - G, w: box.w + 2 * G, h: box.h + 2 * G };
        if (walls.some((w) => crash(wide, w)) || taken.some((w) => crash(wide, w))) return;
        pick = { ...p, cost, key };
      }));
      // no room at all: it stays in
      pick ??= { ...oc, cost: 20, key: -1, none: true };
      at[a] = pick; sum += pick.cost; if (!pick.none) taken.push(boxOf(o, pick));
    }
    if (!best || sum < best.sum - 0.05) best = { sum, at };
  }
  return { at: best.at, oc };
}
const wallsOf = (i, occupied) => [occupied[i + 1], ...occupied.filter((_, j) => j !== i + 1)];
/** At rest each symbol rides its arm's end (one with no arm of its own, the gap, a bit nearer), and
 * steps out along its own line, or a little to a side, while a name is in its way. */
function restAt(g, a, occupied) {
  const n = g.sec.ring.length, c = project(g.c), p = project(g.group.localToWorld(new THREE.Vector3(...spiral(a, n, (a * g.sec.arms) % n ? 0.86 : 1.02, GAL_R, g.t))));
  const dx = p.x - c.x, dy = p.y - c.y;
  for (const d of [0, 0.2, -0.2, 0.45, -0.45, 0.75, -0.75]) for (let f = 1; f < 2.1; f += 0.05) {
    const q = { x: c.x + (dx * Math.cos(d) - dy * Math.sin(d)) * f, y: c.y + (dx * Math.sin(d) + dy * Math.cos(d)) * f };
    if (shown(q, occupied)) return q;
  }
  return p;
}
const mini = (p) => ({ x: p.x - 12, y: p.y - 12, w: 24, h: 24 });
const shown = (p, occupied) => !occupied.some((b) => crash(mini(p), b)) && p.y > sky.top && p.y < sky.bottom && p.x > 10 && p.x < W - 10;
/** Eases a symbol to its place, so a step out is a glide and never a jump. */
function settleTip(o, p, soft) {
  if (o.tx === undefined || o.seen < 0.02) { o.tx = p.x; o.ty = p.y; }
  o.tx += (p.x - o.tx) * soft(1e-4); o.ty += (p.y - o.ty) * soft(1e-4);
  return { x: o.tx, y: o.ty };
}
let front = [];
function drawRings(dt, k, out, occupied) {
  const soft = (b) => (reduce ? 1 : 1 - b ** dt);
  rings.forEach((ring, i) => {
    const g = galaxies[i], opened = at === i && k > 0.9, on = ver > 0 && !drag && (hover === i || opened);
    const show = ver > 0 && (at < 0 || opened), quiet = always && show && !opened;
    if (!on && !quiet && ring.every((o) => o.q < 0.01)) { for (const o of ring) { o.q = 0; o.seen = 0; o.el.style.opacity = 0; } return; }
    let own = occupied[i + 1];
    if (at === i) { const p = project(g.c), w = gname.offsetWidth, h = gname.offsetHeight; own = { x: p.x - w / 2, y: p.y - h / 2, w, h }; }
    const busy = on || ring.some((o) => o.q > 0), laid = busy ? ringAt(i, at === i ? [own] : wallsOf(i, occupied)) : null;
    if (laid) ring.forEach((o, a) => { o.key = laid.at[a].key; });
    if (on) front = ring.map((o, a) => boxOf(o, laid.at[a]));
    ring.forEach((o, a) => {
      o.q = clamp(o.q + ((on ? 1 : -1) * dt) / (reduce ? 1e-4 : on ? 0.38 : 0.22), 0, 1);
      // they leave the core one after the other
      const e = ease(clamp(o.q * 1.35 - (a / ring.length) * 0.35, 0, 1)), goal = laid?.at[a] ?? { x: 0, y: 0 };
      const tip = always ? settleTip(o, restAt(g, a, occupied), soft) : { x: own.x + own.w / 2, y: own.y + own.h / 2 };
      if (o.gx === undefined || o.q < 0.05 || !on) { o.gx = goal.x; o.gy = goal.y; }
      o.gx += (goal.x - o.gx) * soft(0.02); o.gy += (goal.y - o.gy) * soft(0.02);
      const x = lerp(tip.x, o.gx, e), y = lerp(tip.y, o.gy, e);
      const clear = shown(tip, occupied) && (hover === i || hover < 0 || !front.some((b) => crash(mini(tip), b)));
      o.seen += ((quiet && clear ? (hover > -1 && hover !== i ? 0.35 : 0.9) : 0) - o.seen) * soft(0.01);
      const s = lerp(always ? 0.82 * clamp(out[i].s, 0.9, 1.15) : 0.5, 1, e);
      o.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      o.el.style.opacity = Math.max(goal.none ? 0 : e, o.seen).toFixed(3);
      o.el.style.setProperty('--e', e.toFixed(3)); o.el.style.setProperty('--z', s.toFixed(3));
    });
  });
}
let wasLive = false, hoverK = 0;
const near = (th, to) => to + Math.round((th - to) / TAU) * TAU;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; clock += dt;
  if (!still) time += dt;
  shared.uTime.value = time;
  const m = M(), soft = (b) => (reduce ? 1 : 1 - b ** dt), turning = drag && drag.i < 0;
  turnK += ((spin && !still && !drag && !want && hover < 0 ? 1 : 0) - turnK) * soft(0.12);
  if (!turning && !want && mix === 0) {
    if (rig.back) {
      const goal = near(rig.th, m.th);
      rig.th += (goal - rig.th) * soft(0.025); rig.ph += (m.ph - rig.ph) * soft(0.025);
      if (Math.abs(goal - rig.th) + Math.abs(m.ph - rig.ph) < 0.002) { rig.back = false; swayT = 0; }
    } else {
      if (ver) rig.th += dt * pace * dir * turnK;
      rig.th += rig.vt * dt * 60; rig.ph = clamp(rig.ph + rig.vp * dt * 60, m.lo, m.hi + m.give);
      const glide = (ver ? 0.32 : 0.0245) ** dt; rig.vt *= glide; rig.vp *= glide ** 2;
      if (rig.ph > m.hi) { rig.vp *= 0.8; rig.ph += (m.hi - 0.01 - rig.ph) * soft(0.01); }
      if (!still && ver === 0 && !drag && Math.abs(rig.vt) < 4e-4) { const a = Math.sin(swayT * 0.16); swayT += dt; rig.th += (Math.sin(swayT * 0.16) - a) * SWAY; }
    }
  }
  if (reduce) rig.vt = rig.vp = 0;
  mix = held ?? (reduce ? want : clamp(mix + (want ? dt / TRIPS[trip][0] : -dt / TRIPS[trip][1]) * (rush ? 4 : 1), 0, 1));
  if (!want && mix === 0) at = -1;

  standAt(rig.th);
  const live = grabs() && tickWeights(dt);
  if (squeeze > 1) for (const g of galaxies) { g.c.copy(g.home).add(g.off); g.group.position.copy(g.c); }
  if (live || wasLive || squeeze > 1) drawAll();
  wasLive = live;

  rig.zoom += (rig.goalZoom - rig.zoom) * soft(0.004);
  const fit = fitAt(rig.th, rig.ph); rig.fit += (fit - rig.fit) * soft(0.004);
  setCamera(rig.th, rig.ph, baseR() * rig.fit * rig.zoom);
  const g1 = galaxies[Math.max(0, at)], J = jumpAt(mix, baseR() * rig.fit * rig.zoom, ((95 * GAL_R * g1.k) / DET_R) * (TAN / tanOf(LONG)) * Math.max(1, 960 / W), m.fov, rig.ph);
  /** How open the galaxy is, for its name and what surrounds it. */
  const k = sm(0.86, 1, mix);
  if (at > -1) {
    const s = Math.sin(J.ph);
    target.set(0, 0, 0).lerp(g1.c, J.to); camera.fov = J.fov;
    camera.position.set(target.x + J.r * s * Math.cos(rig.th), target.y + J.r * Math.cos(J.ph), target.z + J.r * s * Math.sin(rig.th));
    camera.lookAt(target); camera.setViewOffset(W, H, 0, lerp(offset(), 20, J.to), W, H); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  }
  shared.uWarp.value = J.warp; flash.style.opacity = J.flash;
  tunnel.uTravel.value += J.speed * dt * (want ? 1 : -1); tunnel.uGo.value = J.go; tunnel.uLen.value = J.len;
  streaks.visible = J.warp > 0; beams.visible = trip > 1 && J.go > 0; U(beams).uDim.value = trip === 2 ? 1 : 0.5; walls3.visible = trip === 3 && J.go > 0;
  for (const w of signs) {
    // each one's turn to pass: from far ahead to the side of the visitor
    const from = 0.18 + (w.n * 0.34) / Math.max(1, signs.length - 1), q = part(mix, from, from + 0.3), d = lerp(170, 12, q ** 0.7);
    w.o.visible = trip === 3 && q > 0 && q < 1; if (!w.o.visible) continue;
    w.o.position.set(w.x, w.y, -d); w.o.material.opacity = sm(0, 0.3, q) * (1 - sm(0.84, 1, q));
  }
  space.visible = ver > 0 && J.uni > 0.01;
  for (const o of space.children) { const u = U(o), key = u.uAlpha ? 'uAlpha' : 'uShow'; o.userData.full ??= u[key].value; u[key].value = o.userData.full * J.uni; }
  shared.uZoom.value = TAN / tanOf(camera.fov);
  ring.rotation.y = time * 0.35;
  for (const g of galaxies) if (ver === 0) face(g, m.ph); else g.group.quaternion.copy(g.rest);

  const { pc, out, occupied } = layout(soft(0.002));
  discs = out;
  const best = nearestTo(pointer);
  hover = want || mix ? -1 : drag ? drag.i : over > -1 ? over : focus > -1 ? focus : best;
  out.forEach((o, i) => {
    const st = items[i].style, half = sizes.cards[i] / 2 + 8;
    st.transform = `translate(${o.x}px, ${o.y}px)`;
    st.zIndex = hover === i ? 9 : ver ? 1 + Math.round(4 * (1 - clamp((o.depth - 150) / 300, 0, 1))) : '';
    st.setProperty('--dx', `${(clamp(o.x, half, Math.max(half, W - half)) - o.x).toFixed(1)}px`);
    st.setProperty('--dy', `${Math.max(o.h / 2 + 4, Math.min(o.rad * 0.68, sky.bottom - 36 - o.y)).toFixed(1)}px`);
    labels[i].style.setProperty('--s', o.s.toFixed(3)); labels[i].style.setProperty('--o', (J.ui * (tmp.copy(galaxies[i].c).applyMatrix4(camera.matrixWorldInverse).z < 0 ? 1 : 0)).toFixed(3));
    labels[i].classList.toggle('hot', hover === i);
    labels[i].style.cursor = grabs() ? (drag ? 'grabbing' : 'grab') : '';
  });
  coreBox.style.transform = `translate(${pc.x}px, ${pc.y}px) translate(-50%, -50%)`; coreBox.style.opacity = J.ui;
  const away = ver > 0 && !rig.back && ((!spin && Math.abs(near(rig.th, m.th) - rig.th) > 0.22) || Math.abs(rig.ph - m.ph) > 0.12 || Math.abs(rig.goalZoom - 1) > 0.1);
  if (hint.classList.contains('away') !== away) { hint.classList.toggle('away', away); hint.textContent = away ? 'volver a la vista inicial' : REST; }

  const since = clock - t0, pk = U(lines).uPk.value;
  galaxies.forEach((g, i) => {
    const p = (since - 0.3 - order.indexOf(i) * 0.22) / 1.1, u = U(g.pts);
    pk[i] = !still && p > 0 && p < 1 ? ease(p) : -1;
    const lit = still || since > 5 ? 0.65 : clamp(0.2 + (p - 0.85) * 3, 0.2, 1) - clamp((since - 4) * 0.35, 0, 0.35);
    u.uLit.value = Math.max(0.2, lit); U(lines).uLit.value[i] = Math.max(0.2, lit);
    g.show += ((hover > -1 && hover !== i ? 0.78 : 1.25) - g.show) * Math.min(1, dt * 6);
    u.uShow.value = g.show * (at > -1 && at !== i ? J.uni : 1);
    u.uReveal.value = at === i ? J.reveal : 1;
    u.uHi.value += ((hover === i ? 1 : 0) - u.uHi.value) * Math.min(1, dt * 8);
    // a thrown galaxy winds up; its own clock, so nothing jumps when it slows down
    if (!still) g.t += dt * (1 + Math.min(26, g.vel.length() * 0.28));
    u.uTime.value = g.t;
  });

  // C: the ripples and the wake
  waves.forEach((w) => { w.t += dt; });
  for (let i = 0; i < 3; i++) {
    const w = waves[i], r = w ? w.t * 74 : 0;
    if (w) shared.uWaveO.value[i].copy(w.o);
    shared.uWaveR.value[i] = r; shared.uWaveA.value[i] = w ? clamp(1.25 - r / 190, 0, 1) * clamp(w.t * 8, 0, 1) : 0;
  }
  stir *= 0.05 ** dt;
  const pr = shared.uPx.value;
  shared.uCur.value.set(pointer.x * pr, (H - pointer.y) * pr);
  hoverK += ((answers() && !want ? stir * (hover > -1 ? 0.45 : 1) : 0) - hoverK) * Math.min(1, dt * 9);
  shared.uCurK.value = hoverK;

  lines.visible = ring.visible = J.uni > 0.4;
  drawRings(dt, k, out, occupied);
  let boxes = occupied;
  if (at > -1) {
    const p = project(galaxies[at].c); gname.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%,-50%)`; gname.style.opacity = k;
    if (J.ui < 0.05) { const w = gname.offsetWidth - 40, h = gname.offsetHeight - 24; boxes = [{ x: p.x - w / 2, y: p.y - h / 2, w, h }]; }
  } else gname.style.opacity = 0;
  shared.uQuiet.value.forEach((q, i) => { const b = boxes[i]; if (b) q.set((b.x + b.w / 2) * pr, (H - b.y - b.h / 2) * pr, (b.w / 2 + (W < 600 ? 0 : 9)) * pr, (b.h / 2 + (W < 600 ? -4 : 7)) * pr); else q.set(0, 0, 0, 0); });
  canvas.style.cursor = drag ? 'grabbing' : hover > -1 && !grabs() ? 'pointer' : 'grab';
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

/** Every angle of the orbit, counting what goes wrong with the names and the discs. */
window.sweep = (mode) => {
  const back = picked; pick(mode);
  const m = M(), hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h, slim = (b, x, y) => ({ x: b.x + x, y: b.y + y, w: b.w - 2 * x, h: b.h - 2 * y });
  const lo = mode ? m.lo : 0.8, hi = window.sweepHi ?? (mode ? m.hi : 1.7), res = {};
  for (let j = 0; j < 5; j++) {
    const ph = lerp(lo, hi, j / 4), n = { names: 0, centre: 0, offCore: 0, out: 0, discs: 0, fit: 0 };
    for (let i = 0; i < 180; i++) {
      rig.th = m.th + (i * TAU) / 180; rig.ph = ph;
      const f = fitAt(rig.th, ph); setCamera(rig.th, ph, baseR() * f);
      for (const g of galaxies) { g.y = undefined; g.c.copy(g.home); }
      const { out, occupied } = layout(1), [core, ...ls] = occupied, L = ls.map((b) => slim(b, 12, 10)), C = slim(core, 28, 18);
      n.fit = Math.max(n.fit, Number(f.toFixed(2)));
      if (L.some((a, x) => L.some((b, y) => y > x && hit(a, b)))) n.names++;
      if (L.some((a) => hit(a, C))) n.centre++;
      if (out.some((o) => Math.hypot(o.x - o.p.x, o.y - o.p.y) > 12)) n.offCore++;
      if (L.some((b) => b.y < sky.top - 8 || b.y + b.h > sky.bottom + 8 || b.x < 0 || b.x + b.w > W)) n.out++;
      if (out.some((a, x) => out.some((b, y) => y > x && Math.hypot(a.p.x - b.p.x, (a.p.y - b.p.y) / Math.max(0.5, Math.cos(ph))) < 0.8 * (a.rad + b.rad)))) n.discs++;
    }
    res[ph.toFixed(2)] = n;
  }
  pick(back);
  return res;
};
/** Holds galaxy `i` off its place, as a pointer would (for screenshots); null lets go. */
window.tug = (i, x, z) => { drag = i === null ? null : { x: 0, y: 0, on: i, i, goal: new THREE.Vector3(x, 0, z) }; };
/** Every galaxy previewed from every side: elements over each other, over a name, or cut by an edge. */
window.sweepRings = () => {
  const back = picked; pick(1);
  const m = M(), n = { views: 0, each: 0, name: 0, core: 0, out: 0, far: 0 }, slim = (b) => ({ x: b.x + 2, y: b.y + 2, w: b.w - 4, h: b.h - 4 }), ts = galaxies.map((g) => g.t), bad = [];
  for (let j = 0; j < 5; j++) for (let i = 0; i < 90; i++) {
    rig.th = m.th + (i * TAU) / 90; rig.ph = lerp(m.lo, m.hi, j / 4);
    setCamera(rig.th, rig.ph, baseR() * fitAt(rig.th, rig.ph));
    for (const g of galaxies) { g.c.copy(g.home); g.group.position.copy(g.c); g.group.quaternion.copy(g.rest); g.t = ts[g.i] + i * 3.7 + j * 11; g.group.updateMatrixWorld(); }
    const { out, occupied } = layout(1);
    n.hidden = Math.max(n.hidden ?? 0, ...galaxies.map((g) => g.sec.ring.filter((_, a) => !shown(restAt(g, a, occupied), occupied)).length));
    n.few = (n.few ?? 0) + galaxies.filter((g) => g.sec.ring.filter((_, a) => shown(restAt(g, a, occupied), occupied)).length < 3).length;
    galaxies.forEach((g) => {
      const { at } = ringAt(g.i, wallsOf(g.i, occupied)), bs = at.map((p, a) => slim(boxOf(rings[g.i][a], p))).filter((_, a) => !at[a].none);
      n.none = (n.none ?? 0) + at.filter((p) => p.none).length;
      n.views++;
      const e = bs.some((a, x) => bs.some((b, y) => y > x && crash(a, b))), l = bs.some((a) => occupied.slice(1).some((b) => crash(a, b))), c = bs.some((a) => crash(a, slim(occupied[0])));
      if (e) n.each++; if (l) n.name++; if (c) n.core++;
      if (bs.some((b) => b.x < 0 || b.x + b.w > W || b.y < sky.top - 2 || b.y + b.h > sky.bottom + 2)) n.out++;
      n.far = Math.max(n.far, ...at.map((p) => Math.round(Math.hypot(p.x - out[g.i].p.x, p.y - out[g.i].p.y) / out[g.i].rad * 100) / 100));
      if ((e || l || c) && bad.length < 6) bad.push([g.sec.id, j, i, e, l, c]);
    });
  }
  galaxies.forEach((g) => { g.t = ts[g.i]; }); pick(back);
  return { ...n, bad };
};
/** Stops the jump into galaxy `i` at `p`, `ms` into its tunnel (for screenshots); null lets go. */
window.hold = (i, p, n = trip) => { if (i === null) { held = null; return; } if (at !== i) { held = null; close(true); setTrip(n); open(i); } setTrip(n); held = p; };
window.state = () => ({ th: rig.th, ph: rig.ph, zoom: rig.zoom, fit: rig.fit, off: galaxies.map((g) => Math.round(g.off.length())), turnK, hover, open: at });
for (const g of galaxies) g.t = time;
pick(clamp(Number(params.get('v') ?? 1), 0, 2));
resize();
setPace(pace); setTrip(trip);
document.fonts.ready.then(() => { measure(); settle(); run(); });
new ResizeObserver(resize).observe(hero);
requestAnimationFrame(frame);
