// Sketch of the home's galaxies. The four proposals share one fix: each small galaxy IS its big one
// (same `spiral`, same number of arms, same clock, seen from the same height), and differ in look.
import * as THREE from '../../../node_modules/three/build/three.module.js';
import { ARM_SPIN, ARM_WIND, buildGalaxy, chordPairs, filament, galaxyCenters, GLYPHS, labelY, rng, spiral, systemsOf } from '../../../src/scripts/constellation/layout.ts';

const it = (n) => Array.from({ length: n }, (_, i) => ({ label: `${i}` }));
const arms = (...n) => n.map((k, i) => ({ name: `${i}`, items: it(k) }));
// the site's own content: arms, and what each holds
const SEC = [
  { id: 'about', mark: '@', name: 'Sobre mí', arms: arms(1, 1, 1) },
  { id: 'experience', mark: 'Δ', name: 'Experiencia', arms: arms(1, 1, 3) },
  { id: 'projects', mark: '</>', name: 'Proyectos', arms: arms(2, 1, 1, 1, 1) },
  { id: 'stack', mark: '{}', name: 'Habilidades', arms: arms(4, 4, 2, 3, 6) },
  { id: 'contact', mark: '→', name: 'Contacto', arms: arms(2, 2) },
];
const TAU = Math.PI * 2;
const HOME_R = 165, DET_R = 45, GAL_PH = 0.92;
/** World radius of the small galaxy, per version (today's: 13). */
const RAD = [13, 20, 20, 21, 25];
const $ = (s) => document.querySelector(s);
const hero = $('.hero'), canvas = $('canvas');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const params = new URLSearchParams(location.search);
let ver = Number(params.get('v') ?? 1);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
THREE.ColorManagement.enabled = false;
renderer.setClearColor('#07080b', 1);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 3000);

const N = 8, CELL = 128;
const atlasC = document.createElement('canvas');
atlasC.width = atlasC.height = N * CELL;
const atlas = new THREE.CanvasTexture(atlasC);
atlas.minFilter = THREE.LinearMipmapLinearFilter;
atlas.anisotropy = 4;
const paintAtlas = () => {
  const c = atlasC.getContext('2d');
  c.clearRect(0, 0, N * CELL, N * CELL);
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
  GLYPHS.forEach((g, i) => {
    c.font = `500 ${g.length > 2 ? 40 : 58}px "JetBrains Mono", monospace`;
    c.fillText(g, (i % N) * CELL + CELL / 2, Math.floor(i / N) * CELL + CELL / 2 + 2);
  });
  atlas.needsUpdate = true;
};
paintAtlas();
document.fonts.load('500 58px "JetBrains Mono"').then(paintAtlas);

const QN = 7;
const col = (h) => ({ value: new THREE.Color(h) });
/** The open galaxy's tones as it shows them today (cooler and quieter than the page's). */
const lin = (h) => ({ value: new THREE.Color(h).convertSRGBToLinear() });
const today = { uCold: lin('#d6dfeb'), uAcc: lin('#c8f051'), uSig: lin('#e6ff2e') };
const shared = {
  uTime: { value: 0 }, uPx: { value: renderer.getPixelRatio() }, uAtlas: { value: atlas }, uUnit: { value: 1 },
  uRes: { value: new THREE.Vector2(1, 1) }, uQuiet: { value: Array.from({ length: QN }, () => new THREE.Vector4()) },
  uCold: col('#d6dfeb'), uAcc: col('#c8f051'), uSig: col('#e6ff2e'),
};
const GL = `
  uniform sampler2D uAtlas;
  float glyphA(float g, vec2 pc){ float c = mod(g, 8.), r = floor(g / 8.); return texture2D(uAtlas, vec2((c + pc.x) / 8., 1. - (r + pc.y) / 8.)).a; }
  float dotA(vec2 pc){ float d = smoothstep(.5, 0., length(pc - .5)); return d * d; }`;
/** What is behind a name gives way to it. */
const QUIET = `
  uniform vec2 uRes; uniform vec4 uQuiet[${QN}];
  float quiet(vec4 p, float lo){
    vec2 px = (p.xy / p.w * .5 + .5) * uRes; float a = 1.;
    for (int i = 0; i < ${QN}; i++) if (uQuiet[i].z > 0.) a *= mix(lo, 1., smoothstep(.72, 1.25, length((px - uQuiet[i].xy) / uQuiet[i].zw)));
    return a;
  }`;
const mat = (vs, fs, u, additive = true) => new THREE.ShaderMaterial({
  uniforms: { ...shared, ...u }, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, depthTest: false,
  blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide,
});
const geo = (attrs) => {
  const g = new THREE.BufferGeometry();
  for (const [k, [a, n]] of Object.entries(attrs)) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
  return g;
};

// ------------------------------------------------------------ background and links, as today
{
  const rnd = rng(3), p = [], g = [], s = [], c = [];
  for (let i = 0; i < 1100; i++) {
    const u = rnd() * 2 - 1, t = rnd() * TAU, q = Math.sqrt(1 - u * u), r = 120 + rnd() * 580, code = rnd() < 0.5;
    p.push(r * q * Math.cos(t), r * u, r * q * Math.sin(t));
    g.push(Math.floor(rnd() * GLYPHS.length)); s.push(code ? 6 + rnd() * 5 : 1.4 + rnd() * 1.6); c.push(code ? 1 : 0);
  }
  scene.add(new THREE.Points(geo({ position: [p, 3], aGlyph: [g, 1], aSize: [s, 1], aCode: [c, 1] }), mat(`
    attribute float aGlyph, aSize, aCode; uniform float uPx; varying float vC, vG, vA;
    void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); float d = max(-mv.z, .1); vC = aCode; vG = aGlyph;
      gl_PointSize = min(aSize * uPx * 300. / d, 90. * uPx); vA = .42 * clamp(1.5 - d / 900., .1, 1.); gl_Position = projectionMatrix * mv; }`, `
    ${GL} uniform vec3 uCold; varying float vC, vG, vA;
    void main(){ float a = mix(dotA(gl_PointCoord), glyphA(vG, gl_PointCoord), vC) * vA; if (a < .01) discard; gl_FragColor = vec4(uCold, a); }`, {})));
}
const oldCenters = galaxyCenters(SEC.length).map((c) => new THREE.Vector3(...c));
const centers = oldCenters.map((c) => c.clone());
/** Where each galaxy rests on the hero (share of its width and height) and how far it is: around the
 * name, never behind it. `tall`: the same on a phone. */
const PLACES = {
  wide: [[0.565, 0.225, 172], [0.235, 0.32, 186], [0.8, 0.44, 146], [0.225, 0.685, 146], [0.6, 0.735, 180]],
  tall: [[0.73, 0.2, 172], [0.26, 0.27, 180], [0.73, 0.675, 156], [0.27, 0.7, 156], [0.56, 0.845, 172]],
};
function linkLines(cs, pairs) {
  const p = [], t = [], h = [];
  cs.forEach((c) => {
    const f = filament(c.toArray(), 48);
    for (let j = 0; j < 48; j++) { p.push(...f[j], ...f[j + 1]); t.push(j / 48, (j + 1) / 48); h.push(1, 1); }
  });
  for (const [a, b] of pairs) for (let j = 0; j < 24; j++) {
    p.push(...cs[a].clone().lerp(cs[b], j / 24).toArray(), ...cs[a].clone().lerp(cs[b], (j + 1) / 24).toArray());
    t.push(j / 24, (j + 1) / 24); h.push(0, 0);
  }
  return geo({ position: [p, 3], aT: [t, 1], aH: [h, 1] });
}
const linkMat = mat(`
  attribute float aT, aH; varying float vT, vH, vQ; ${QUIET}
  void main(){ vT = aT; vH = aH; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); vQ = quiet(gl_Position, .15); }`, `
  uniform vec3 uCold; uniform float uShow; varying float vT, vH, vQ;
  void main(){ gl_FragColor = vec4(uCold * .75, vQ * uShow * mix(.1, .23, vH) * step(.42, fract(vT * mix(70., 40., vH)))); }`, { uShow: { value: 1 } });
const oldLinks = new THREE.LineSegments(linkLines(oldCenters, chordPairs(SEC.length)), linkMat);
const links = new THREE.LineSegments(new THREE.BufferGeometry(), linkMat);
links.frustumCulled = false;
scene.add(oldLinks, links);

// ------------------------------------------------------------ the galaxy as it opens (today's level 1)
/** `uK` shrinks the glyph sizes with the disc, so the open galaxy can be drawn at any scale. */
const FAITH_VS = `
  attribute float aArm, aU, aGlyph, aPhase, aSize, aCode; attribute vec3 aJit;
  uniform float uTime, uR, uArms, uThick, uWind, uSpin, uShear, uPx, uUnit, uShow, uHi, uK, uPulse, uMin, uCoreA;
  varying float vA, vNear, vHot, vGlyph; ${QUIET}
  void main(){
    float th = aArm * 6.28318 / uArms + aU * uWind + uTime * (uSpin + uShear * (1.5 - aU));
    float r = uR * (.05 + .95 * aU);
    vec3 p = vec3(cos(th) * r, 0., sin(th) * r) + aJit * vec3(uR * (.03 + .13 * aU), uR * uThick * (1. - .85 * aU), uR * (.03 + .13 * aU));
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    float pulse = uPulse * smoothstep(.045, 0., abs(fract(uTime * .2 + aArm * .37) - aU));
    vNear = aCode;
    gl_PointSize = clamp(aSize * uK * uUnit * .39 / max(-mv.z, .1) * (1. + aCode * 2.4) * (1. + pulse * .8), uMin * uPx * (1. + aCode * 3.), 72. * uPx);
    vA = uShow * (.76 + .24 * sin(uTime * 1.3 + aPhase)) * (1. + uHi * .5) * mix(uCoreA, 1., smoothstep(0., .2, aU));
    vHot = pulse; vGlyph = aGlyph;
    gl_Position = projectionMatrix * mv;
    vA *= quiet(gl_Position, .12);
  }`;
const FAITH_FS = `
  ${GL} uniform vec3 uCold, uAcc, uSig; uniform float uHi; varying float vA, vNear, vHot, vGlyph;
  void main(){
    float a = mix(dotA(gl_PointCoord), glyphA(vGlyph, gl_PointCoord) * .85, vNear) * vA; if (a < .01) discard;
    vec3 c = mix(uCold, uAcc, uHi * .85); c = mix(c, uAcc, vNear * step(.8, fract(vGlyph * .37)) * .85);
    gl_FragColor = vec4(mix(c, uSig, vHot), a);
  }`;
function faithful(o) {
  const f = buildGalaxy(o);
  const pts = new THREE.Points(geo({
    position: [new Float32Array(o.n * 3), 3], aArm: [f.arm, 1], aU: [f.u, 1], aJit: [f.jitter, 3], aGlyph: [f.glyph, 1], aPhase: [f.phase, 1], aSize: [f.size, 1], aCode: [f.code, 1],
  }), mat(FAITH_VS, FAITH_FS, {
    ...today,
    uR: { value: o.R }, uArms: { value: o.arms }, uThick: { value: o.thick }, uWind: { value: o.wind ?? ARM_WIND }, uSpin: { value: o.spin ?? ARM_SPIN },
    uShear: { value: o.shear ?? 0 }, uShow: { value: 1 }, uHi: { value: 0 }, uK: { value: o.k ?? 1 }, uPulse: { value: o.pulse ?? 1 }, uMin: { value: o.min ?? 0 }, uCoreA: { value: o.core ?? 1 },
  }));
  pts.frustumCulled = false;
  return pts;
}

// ------------------------------------------------------------ 2 · lit by its core (as in a section's window)
function litStars(armsN, R, seed) {
  const rnd = rng(seed), gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  const p = [], g = [], sd = [], u = [], a = [], off = [], cell = [], code = [];
  const add = (x, y, z, uu, arm, o, c, k) => { p.push(x, y, z); g.push(Math.floor(rnd() * GLYPHS.length)); sd.push(rnd()); u.push(uu); a.push(arm); off.push(o); cell.push(c); code.push(k); };
  const core = R * 0.17;
  for (let i = 0; i < 170; i++) {
    const r = core * Math.sqrt((i + 0.4) / 170), t = i * 2.39996;
    add(Math.cos(t) * r, R * 0.055 * Math.exp(-((r / core / 0.62) ** 2)), Math.sin(t) * r, 0, -1, (r / core) * 0.6, i % 4 ? R * 0.03 : R * 0.1, i % 4 ? 0 : 1);
  }
  const width = Math.min(0.62, Math.max(0.36, 2.1 / armsN));
  for (let i = 0; i < 230 * armsN + 260; i++) {
    const arm = i % armsN, v = 0.08 + 0.94 * rnd() ** 0.72, [sx, , sz] = spiral(arm, armsN, v, R, 0), d = gauss(), r = Math.hypot(sx, sz);
    const out = 1 + (d * (R / 45) * (1.6 + 5.4 * v) * width * 1.5) / r, k = rnd() < 0.3 ? 1 : 0;
    add(sx * out, gauss() * R * 0.01, sz * out, v, arm, Math.min(1, Math.abs(d) * 1.35), k ? R * (0.1 + rnd() * 0.035) : R * (0.022 + rnd() * 0.03), k);
  }
  return { p, g, sd, u, a, off, cell, code };
}
const LIT_VS = `
  attribute float aGlyph, aSeed, aU, aArm, aOff, aCell, aCode; uniform float uTime, uUnit, uShow, uHi, uR, uPx;
  varying float vA, vL, vG, vC; ${QUIET}
  void main(){
    vec4 mv = modelViewMatrix * vec4(position, 1.); float arm = step(-.5, aArm);
    float pulse = arm * smoothstep(.09, 0., abs(fract(uTime * .11 + aArm * .37) * 1.25 - aU));
    vL = 1.16 * exp(-length(position.xz) / uR * 3.1) + (1. - aOff) * (.34 - .16 * aU) - .02 + (aSeed - .5) * .34 + pulse * .5 + uHi * .4;
    vA = clamp(vL * 1.35, .2, 1.) * uShow * (.86 + .14 * sin(uTime * 1.4 + aSeed * 40.));
    vG = aGlyph; vC = aCode;
    gl_PointSize = max(aCell * uUnit / max(-mv.z, .1), mix(1.8, 9., aCode) * uPx);
    gl_Position = projectionMatrix * mv; vA *= quiet(gl_Position, .12);
  }`;
const LIT_FS = `
  ${GL} uniform vec3 uCold, uAcc, uSig; varying float vA, vL, vG, vC;
  void main(){
    float a = mix(dotA(gl_PointCoord) * 1.2, glyphA(vG, gl_PointCoord), vC) * vA; if (a < .01) discard;
    vec3 c = mix(vec3(.60, .64, .69), uAcc, smoothstep(.3, .62, vL)); c = mix(c, uSig, smoothstep(.8, 1., vL));
    gl_FragColor = vec4(c, min(a, 1.));
  }`;
const lightMap = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [t, a] of [[0, 1], [0.12, 0.72], [0.3, 0.34], [0.6, 0.09], [1, 0]]) g.addColorStop(t, `rgb(255 255 255 / ${a})`);
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
})();
const halo = (color, w, h, opacity) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: lightMap, color, opacity, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
  s.scale.set(w, h, 1); s.userData.o = opacity;
  return s;
};

// ------------------------------------------------------------ 3 · the arms as strokes, with what they hold
/** A ribbon along each arm, `w` wide (world units), tapering at both ends. */
function ribbons(armsN, R, w) {
  const p = [], q = [], u = [], a = [], S = 90;
  const side = (arm, v, e) => {
    const [x, , z] = spiral(arm, armsN, v, R, 0), [x2, , z2] = spiral(arm, armsN, v + 0.004, R, 0);
    const dx = x2 - x, dz = z2 - z, l = Math.hypot(dx, dz) || 1, k = w * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, v * 0.96 + 0.04)));
    return [x - (dz / l) * k * e, 0, z + (dx / l) * k * e];
  };
  for (let arm = 0; arm < armsN; arm++) for (let j = 0; j < S; j++) {
    const v0 = 0.1 + (j / S) * 0.94, v1 = 0.1 + ((j + 1) / S) * 0.94;
    for (const [v, e] of [[v0, -1], [v0, 1], [v1, -1], [v1, -1], [v0, 1], [v1, 1]]) { p.push(...side(arm, v, e)); q.push(e); u.push(v); a.push(arm); }
  }
  return new THREE.Mesh(geo({ position: [p, 3], aQ: [q, 1], aU: [u, 1], aArm: [a, 1] }), mat(`
    attribute float aQ, aU, aArm; varying float vQ, vU, vArm, vK; ${QUIET}
    void main(){ vQ = aQ; vU = aU; vArm = aArm; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); vK = quiet(gl_Position, .1); }`, `
    uniform vec3 uCold, uAcc, uSig; uniform float uTime, uShow, uHi; varying float vQ, vU, vArm, vK;
    void main(){
      float p = fract(uTime * .11 + vArm * .37) * 1.35 - vU, tail = p > 0. ? pow(max(0., 1. - p / .34), 1.7) : 0.;
      float line = exp(-vQ * vQ * 34.), glow = exp(-vQ * vQ * 4.) * .2 * (1. - abs(vQ));
      float hot = max(tail, uHi * .9);
      gl_FragColor = vec4(mix(uCold, uAcc, hot), (line * (.55 + .45 * hot) + glow * (1. + hot)) * uShow * vK * smoothstep(1.06, .72, vU) * smoothstep(.08, .2, vU));
    }`, { uShow: { value: 1 }, uHi: { value: 0 } }));
}
function mapStars(sec, R, seed) {
  const n = sec.arms.length, rnd = rng(seed), gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  const p = [], g = [], c = [], k = [], u = [];
  // glyphs standing off the stroke, spaced so each one reads
  for (let a = 0; a < n; a++) for (let j = 0; j < 15; j++) {
    const v = 0.2 + (j / 14) * 0.82, [x, , z] = spiral(a, n, v, R, 0), out = 1 + ((j % 2 ? 1 : -1) * (0.055 + 0.05 * rnd()) * (0.6 + v)) / v;
    p.push(x * out, 0, z * out); g.push(Math.floor(rnd() * GLYPHS.length)); c.push(R * 0.118); k.push(1); u.push(v);
  }
  for (let j = 0; j < 90 * n; j++) {
    const v = 0.1 + 0.95 * rnd(), [x, , z] = spiral(j % n, n, v, R, 0);
    p.push(x + gauss() * R * (0.04 + 0.1 * v), 0, z + gauss() * R * (0.04 + 0.1 * v)); g.push(0); c.push(R * (0.02 + 0.02 * rnd())); k.push(0); u.push(v);
  }
  // one lime star per thing the section holds
  for (const s of systemsOf(sec.arms)) { p.push(...spiral(s.a, n, s.u, R, 0)); g.push(0); c.push(R * 0.17); k.push(2); u.push(s.u); }
  p.push(0, 0, 0); g.push(0); c.push(R * 0.3); k.push(2); u.push(0);
  return new THREE.Points(geo({ position: [p, 3], aGlyph: [g, 1], aCell: [c, 1], aK: [k, 1], aU: [u, 1] }), mat(`
    attribute float aGlyph, aCell, aK, aU; uniform float uUnit, uPx, uTime; varying float vG, vK, vA; ${QUIET}
    void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vG = aGlyph; vK = aK;
      gl_PointSize = max(aCell * uUnit / max(-mv.z, .1), (aK > 1.5 ? 11. : aK > .5 ? 10. : 1.6) * uPx);
      gl_Position = projectionMatrix * mv; vA = quiet(gl_Position, aK > 1.5 ? .35 : .1) * (aK > 1.5 ? 1. : .84 + .16 * sin(uTime * 1.3 + aGlyph * 3. + aU * 20.)); }`, `
    ${GL} uniform vec3 uCold, uAcc; uniform float uShow, uHi; varying float vG, vK, vA;
    void main(){ float d = length(gl_PointCoord - .5); float star = smoothstep(.2, .15, d) + .35 * pow(max(0., 1. - d * 2.), 2.);
      float a = (vK > 1.5 ? star : vK > .5 ? glyphA(vG, gl_PointCoord) * .62 : dotA(gl_PointCoord) * .8) * vA * uShow; if (a < .01) discard;
      gl_FragColor = vec4(vK > 1.5 ? uAcc : mix(uCold, uAcc, uHi * .85), min(a, 1.)); }`, { uShow: { value: 1 }, uHi: { value: 0 } }));
}

// ------------------------------------------------------------ build
const tilt = rng(11);
/** Each one leans a little its own way, so five discs do not look stamped. */
const ROLL = [0.16, -0.24, 0.2, -0.14, 0.12], LIFT = [0, 0.05, -0.08, 0.04, -0.03];
const galaxies = SEC.map((sec, i) => {
  const n = sec.arms.length, group = new THREE.Group();
  group.position.copy(centers[i]);
  scene.add(group);
  const looks = [];
  // today
  const now = new THREE.Group();
  now.rotation.set((tilt() - 0.5) * 1.1, tilt() * TAU, (tilt() - 0.5) * 1.1);
  now.add(faithful({ seed: 20 + i, n: 90, arms: 2, R: 13, thick: 0.14, codeRate: 0.8, codeSize: [1.8, 2.6], wind: 2.9, spin: 0, shear: 0.06, pulse: 0 }));
  now.children[0].material.uniforms.uShow.value = 0.86;
  now.userData.base = 0.86;
  looks.push(now);
  // 1: the open galaxy's own stars, fewer and with more dust
  const one = new THREE.Group();
  one.add(faithful({ seed: 40 + i, n: 270 * n + 240, arms: n, R: RAD[1], thick: 0.07, codeRate: 0.3, codeSize: [1.25, 1.75], min: 1.3 }));
  looks.push(one);
  // 2
  const two = new THREE.Group(), f = litStars(n, RAD[2], 90 + i);
  two.add(new THREE.Points(geo({ position: [f.p, 3], aGlyph: [f.g, 1], aSeed: [f.sd, 1], aU: [f.u, 1], aArm: [f.a, 1], aOff: [f.off, 1], aCell: [f.cell, 1], aCode: [f.code, 1] }),
    mat(LIT_VS, LIT_FS, { uShow: { value: 1 }, uHi: { value: 0 }, uR: { value: RAD[2] } })));
  two.add(halo('#c8f051', RAD[2] * 1.9, RAD[2] * 1.15, 0.17), halo('#e6ff2e', RAD[2] * 0.62, RAD[2] * 0.4, 0.5));
  looks.push(two);
  // 3
  const three = new THREE.Group();
  three.add(ribbons(n, RAD[3], 1.5), mapStars(sec, RAD[3], 60 + i));
  looks.push(three);
  // 4: like 1, wider, its core left to the name
  const four = new THREE.Group();
  four.add(faithful({ seed: 40 + i, n: 330 * n + 300, arms: n, R: RAD[4], thick: 0.05, codeRate: 0.34, codeSize: [1.35, 1.9], min: 1.3, core: 0.25 }));
  looks.push(four);
  for (const l of looks) { l.visible = false; group.add(l); for (const o of l.children) o.frustumCulled = false; }
  return { sec, i, group, looks, hi: 0, big: null };
});
const bigOf = (g) => {
  if (!g.big) {
    const n = g.sec.arms.length;
    g.big = faithful({ seed: 40 + g.i, n: 850 * n, arms: n, R: DET_R, thick: 0.07, codeRate: 0.58, codeSize: [1.35, 2.2] });
    g.group.add(g.big);
  }
  return g.big;
};

// ------------------------------------------------------------ DOM and camera
const core = $('.core'), gname = $('.gname');
const labels = SEC.map((s, i) => {
  const a = document.createElement('a');
  a.className = 'lbl'; a.href = `#${s.id}`;
  a.innerHTML = `<i class="mk"></i><span></span><span class="sl">/</span>`;
  a.children[0].textContent = s.mark; a.children[1].textContent = s.name;
  a.addEventListener('click', (e) => { e.preventDefault(); open(i); });
  a.addEventListener('mouseenter', () => (over = i)); a.addEventListener('mouseleave', () => (over = -1));
  a.addEventListener('focus', () => (over = i)); a.addEventListener('blur', () => (over = -1));
  hero.append(a);
  return a;
});
const TH0 = 0.6, placed = [];
let sway = 0;
let over = -1, W = 0, H = 0, homeR = HOME_R;
const rig = { th: Number(params.get('th') ?? 0.6), ph: 1.25, vt: 0, vp: 0 };
/** The galaxy that is open (or closing), and how far in (0 to 1). */
let at = -1, mix = 0, want = 0;
const pointer = { x: -1e4, y: -1e4 };
function pick(v) {
  ver = v;
  document.documentElement.dataset.v = v;
  for (const b of document.querySelectorAll('[data-pick]')) b.setAttribute('aria-pressed', b.dataset.pick === String(v));
  galaxies.forEach((g) => g.looks.forEach((l, k) => (l.visible = k === v)));
  labelCy.length = 0;
  rig.th = Number(params.get('th') ?? TH0); rig.ph = 1.25; rig.vt = rig.vp = sway = 0;
  if (W) arrange();
}
const labelCy = [];
function open(i) { if (want) return; at = i; want = 1; bigOf(galaxies[i]); gname.textContent = SEC[i].name; hero.classList.add('open'); }
function close() { if (!want) return; want = 0; hero.classList.remove('open'); }
for (const b of document.querySelectorAll('[data-pick]')) b.addEventListener('click', () => pick(Number(b.dataset.pick)));
$('.back').addEventListener('click', close);
addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); else if (/^[0-4]$/.test(e.key)) pick(Number(e.key)); });
let drag = null, moved = 0;
canvas.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; moved = 0; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => {
  const b = hero.getBoundingClientRect(); pointer.x = e.clientX - b.left; pointer.y = e.clientY - b.top;
  if (!drag) return;
  const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; drag = [e.clientX, e.clientY]; moved += Math.abs(dx) + Math.abs(dy);
  rig.vt = dx * 0.005; rig.vp = -dy * 0.004; rig.th += rig.vt; rig.ph += rig.vp;
});
canvas.addEventListener('pointerup', () => { drag = null; if (moved < 5 && hover > -1) open(hover); });
canvas.addEventListener('pointerleave', () => { pointer.x = pointer.y = -1e4; });
let hover = -1;
function resize() {
  W = hero.clientWidth; H = hero.clientHeight;
  renderer.setSize(W, H, false); renderer.getDrawingBufferSize(shared.uRes.value);
  camera.aspect = W / H; homeR = HOME_R * Math.max(1, H / W);
  // the places, back from the screen to the universe as the camera sees it at rest
  const zoom = homeR / HOME_R, s = Math.sin(1.25), tan = Math.tan((25 * Math.PI) / 180);
  const eye = new THREE.Vector3(homeR * s * Math.cos(TH0), homeR * Math.cos(1.25), homeR * s * Math.sin(TH0));
  const f = eye.clone().negate().normalize(), rt = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize(), up = new THREE.Vector3().crossVectors(rt, f);
  (W < H ? PLACES.tall : PLACES.wide).forEach(([x, y, d], i) => {
    // very wide screens keep the group together
    const w = Math.min(W, H * 1.75), k = (tan * d * zoom) / (H / 2);
    placed[i] = eye.clone().addScaledVector(f, d * zoom).addScaledVector(rt, (x - 0.5) * w * k).addScaledVector(up, (H / 2 - y * H - (W < H ? 0 : 34)) * k);
  });
  links.geometry.dispose();
  links.geometry = linkLines(placed, [[0, 2], [2, 4], [4, 3], [3, 1], [1, 0]]);
  arrange();
}
function arrange() { galaxies.forEach((g, i) => { centers[i].copy(ver ? placed[i] : oldCenters[i]); g.group.position.copy(centers[i]); }); links.visible = ver > 0; oldLinks.visible = !ver; }
new ResizeObserver(resize).observe(hero);
resize();

const v = new THREE.Vector3(), target = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();
const qRoll = new THREE.Quaternion(), qTilt = new THREE.Quaternion(), AX = new THREE.Vector3(1, 0, 0), AZ = new THREE.Vector3(0, 0, 1), AY = new THREE.Vector3(0, 1, 0), qSpin = new THREE.Quaternion();
const project = (p) => { v.copy(p).project(camera); return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H }; };
const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
let time = Number(params.get('t') ?? 0), last = 0;

/** Every disc is seen from the height an open galaxy is seen from, wherever it is and however the
 * universe is turned, so none is ever a line; turning the universe turns it under that view. */
function face(g, k) {
  Z.copy(camera.position).sub(g.group.position).normalize();
  X.crossVectors(AY, Z).normalize(); Y.crossVectors(Z, X);
  g.group.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z));
  const own = 1 - k, lean = clamp((rig.ph - 1.25) * -0.4, -0.2, 0.3);
  qRoll.setFromAxisAngle(AZ, ROLL[g.i] * own);
  qTilt.setFromAxisAngle(AX, Math.PI / 2 - GAL_PH + (LIFT[g.i] + lean) * own);
  qSpin.setFromAxisAngle(AY, -(Math.PI / 2 - Math.atan2(Z.z, Z.x)));
  g.group.quaternion.multiply(qRoll).multiply(qTilt).multiply(qSpin);
}
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!reduce) time += dt;
  shared.uTime.value = time;
  if (!drag) { rig.th += rig.vt; rig.ph += rig.vp; rig.vt *= 0.92; rig.vp *= 0.92; if (!want && !reduce && !params.has('still')) { if (!ver) rig.th += dt * 0.03; else { const n = Math.sin(time * 0.16) * 0.09; rig.th += n - sway; sway = n; } } }
  rig.ph = clamp(rig.ph, 0.7, 1.75);
  mix = reduce ? want : clamp(mix + (want ? dt : -dt) / 1.1, 0, 1);
  const k = ease(mix), R = RAD[ver], phone = ver && W < H ? 1.3 : 1;
  // open: the camera stops where the small disc is as big as today's open galaxy
  const s = Math.sin(rig.ph), opened = at > -1 ? centers[at] : target.set(0, 0, 0);
  target.set(0, 0, 0).lerp(opened, k);
  const LENS = Math.tan((25 * Math.PI) / 180) / Math.tan((15 * Math.PI) / 180);
  camera.fov = lerp(50, 30, k); camera.updateProjectionMatrix();
  const r = lerp(homeR, 95 * (R / DET_R) * phone * LENS * (W < H ? 2 : Math.max(1, 960 / W)), k);
  camera.position.set(target.x + r * s * Math.cos(rig.th), target.y + r * Math.cos(rig.ph), target.z + r * s * Math.sin(rig.th));
  camera.lookAt(target);
  camera.setViewOffset(W, H, 0, lerp(W < H ? 0 : 34, 20, k), W, H);
  camera.updateMatrixWorld();
  shared.uUnit.value = (H * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360));

  const pr = galaxies.map((g) => {
    const p = project(g.group.position), depth = camera.position.distanceTo(g.group.position);
    return { ...p, depth, rad: (R * phone * shared.uUnit.value) / renderer.getPixelRatio() / depth };
  });
  let best = -1, bd = 1e9;
  if (mix === 0 && !drag) pr.forEach((p, i) => { const d = Math.hypot(p.x - pointer.x, (p.y - pointer.y) * 1.4); if (d < Math.max(48, p.rad) && d < bd) { bd = d; best = i; } });
  hover = over > -1 ? over : best;
  canvas.style.cursor = hover > -1 && !drag ? 'pointer' : '';

  // names: each one beside its own galaxy (above it, contact's below); 4 puts it in the core
  const pc = project(v.set(0, 0, 0).clone()), px = renderer.getPixelRatio(), Q = shared.uQuiet.value;
  const cw = core.offsetWidth, ch = core.offsetHeight;
  core.style.transform = `translate(${pc.x}px,${pc.y}px) translate(-50%,-50%)`;
  const busy = [{ x: pc.x - cw / 2, y: pc.y - ch / 2, w: cw, h: ch }];
  const put = (i, x, y, hw, hh) => (!ver && mix < 0.5) ? Q[i].set(0, 0, 0, 0) : Q[i].set(x * px, (H - y) * px, hw * px, hh * px);
  put(5, pc.x, pc.y, mix > 0.5 ? 0 : cw * 0.62, ch * 0.62);
  Q[6].set(0, 0, 0, 0);
  pr.forEach((p, i) => {
    const l = labels[i], sc = W < 768 ? 1 : clamp(190 / p.depth, ver ? 1.05 : 0.95, 1.28), w = l.offsetWidth * sc, h = l.offsetHeight * sc;
    const x = clamp(p.x, w / 2 + 8, W - w / 2 - 8);
    let y = p.y;
    if (ver !== 4) {
      const pref = p.y + (SEC[i].id === 'contact' ? 1 : -1) * (p.rad * (ver ? 0.66 : 0.75) + 12);
      y = labelY(x, pref, w, h, { top: 66, bottom: H - (W < H ? 66 : 80) }, busy);
      if (ver === 0) y = labelY(x, lerp(labelCy[i] ?? (i ? pref : pc.y + 60), pref, 0.1), w, h, { top: 66, bottom: H - 80 }, busy);
      labelCy[i] = y;
    }
    busy.push({ x: x - w / 2, y: y - h / 2, w, h });
    l.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) scale(${sc})`;
    l.classList.toggle('hot', hover === i);
    if (mix > 0.5) Q[i].set(0, 0, 0, 0); else put(i, x, y, w * (ver === 4 ? 0.56 : 0.6), h * (ver === 4 ? 0.62 : 0.85));
  });

  galaxies.forEach((g) => g.group.scale.setScalar(phone));
  const fold = 1 - k;
  linkMat.uniforms.uShow.value = fold * fold;
  galaxies.forEach((g) => {
    const mine = g.i === at, kk = mine ? k : 0;
    if (ver) face(g, kk); else if (mine && k > 0) face(g, 1); else g.group.quaternion.identity();
    g.hi += ((hover === g.i && !want ? 1 : 0) - g.hi) * Math.min(1, dt * 8);
    // the rest step back a little while one is pointed at
    const some = hover > -1 && !want ? 0.62 : 1;
    g.dim = (g.dim ?? 1) + ((hover === g.i ? 1 : some) - (g.dim ?? 1)) * Math.min(1, dt * 6);
    const small = mine ? 1 - THREE.MathUtils.smoothstep(k, 0.55, 0.95) : fold * fold, look = g.looks[ver];
    look.visible = small > 0.01;
    for (const o of look.children) {
      if (o.isSprite) o.material.opacity = o.userData.o * small * g.dim * (1 + g.hi * 0.35);
      else { o.material.uniforms.uShow.value = small * (ver ? g.dim : 0.86); o.material.uniforms.uHi.value = g.hi; }
    }
    if (g.big) {
      g.big.visible = mine && k > 0.4;
      g.big.scale.setScalar(R / DET_R);
      g.big.material.uniforms.uK.value = (R / DET_R) * phone;
      g.big.material.uniforms.uShow.value = THREE.MathUtils.smoothstep(k, 0.45, 0.9);
    }
  });
  const go = THREE.MathUtils.smoothstep(k, 0.8, 1);
  gname.style.opacity = go;
  if (at > -1) {
    const p = project(centers[at]);
    gname.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-50%)`;
    if (go > 0) put(6, p.x, p.y, gname.offsetWidth * 0.6, gname.offsetHeight * 0.7);
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
window.sketch = { state: () => ({ ver, at, mix, hover }), spots: () => galaxies.map((g) => project(g.group.position)) };
pick(ver);
if (params.has('open')) { open(Number(params.get('open'))); if (params.has('still')) mix = 1; }
requestAnimationFrame(frame);
