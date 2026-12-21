import * as THREE from '../../../node_modules/three/build/three.module.js';

const ICONS = window.ICONS;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TAU = Math.PI * 2;
const R = 45;
const WIND = Math.PI;
const SPIN = 0.035;
const GLYPHS = ['{}','=>','fn','λ','//','#','::','0x','()','[]','<>','&&','||','!=','==','++','->','$','@','%','*','/*','*/','</>',';','?.','??','...','~','|>','1','0','def','let','if','∑','Δ','∂','π','→'];
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const travel = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const out = (t) => 1 - (1 - t) ** 4;
const rng = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

// ------------------------------------------------------------------ the site's own content
const t = (label, icon, mono = true) => ({ label, icon, mono });
const SECS = {
  stack: { name: 'Skills', mark: '{}', kicker: '19 tools in 5 areas', arms: [
    ['artificial intelligence', [t('llms', 'sparkles'), t('agents', 'bot'), t('mcp', 'mcp'), t('rag', 'database-search')]],
    ['machine learning', [t('scikit-learn', 'scikitlearn'), t('pandas', 'pandas-icon'), t('numpy', 'numpy'), t('matplotlib', 'matplotlib-mono')]],
    ['backend', [t('nestjs', 'nestjs'), t('odoo', 'odoo')]],
    ['languages', [t('python', 'python'), t('typescript', 'typescript-mono'), t('c#', 'c-sharp-mono')]],
    ['tools', [t('git', 'git'), t('aws', 'aws'), t('linux', 'linux-tux'), t('unity', 'unity'), t('pygame', 'gamepad-2'), t('shell', 'bash-mono')]],
  ] },
  experience: { name: 'Experience', mark: 'Δ', kicker: '1 job, 1 degree, 3 certificates', arms: [
    ['work experience', [{ label: 'home power colombia', ini: 'HP' }]],
    ['education', [{ label: 'universidad católica luis amigó', ini: 'UA' }]],
    ['certifications', [t('google ai essentials', 'google-icon', false), { label: 'b1 english ef set', ini: 'EF' }, t('cloud foundations aws', 'aws', false)]],
  ] },
  projects: { name: 'Projects', mark: '</>', kicker: '5 projects', arms: [
    ['crispness model', [{ label: 'crispness-model', ini: 'CM' }]],
    ['agent harness', [{ label: 'agent-harness', ini: 'AH' }]],
    ['snake pixel art', [{ label: 'snake-pixelart', ini: 'SP' }]],
    ['heim', [{ label: 'heim', ini: 'HE' }]],
    ['portfolio', [{ label: 'portfolio', ini: 'PO' }]],
  ] },
  about: { name: 'About', mark: '@', kicker: '3 topics', arms: [
    ['my profile', [t('my profile', 'profile')]],
    ['my approach', [t('my approach', 'network')]],
    ['career goals', [t('career goals', 'compass')]],
  ] },
  contact: { name: 'Contact', mark: '→', kicker: '4 ways to reach me', arms: [
    ['direct', [t('email', 'mail'), { label: 'cv', ini: 'CV' }]],
    ['profiles', [t('github', 'github'), t('linkedin', 'linkedin')]],
  ] },
};

const IDEAS = {
  a: { name: 'Al pie del núcleo', text: 'La cámara baja hasta el núcleo, como en los sistemas baja hasta la estrella. El centro es un girasol de glifos encendido, los brazos se salen del marco y los logos de la sección viajan sobre ellos.',
    facts: [['Por qué funciona', 'Es la hermana directa de la portada de un sistema: mismo encuadre, misma luz y mismo sitio para el título.'], ['Al abrir', 'Los brazos se despliegan desde el núcleo hacia afuera. Al apuntar a un logo sale su nombre.'], ['Contra', 'Es la menos sorprendente de las cuatro: se parece a lo que ya tienes, y a propósito.']] },
  b: { name: 'Galaxia escrita', text: 'La galaxia vista desde arriba, y sus brazos son texto: cada uno se escribe con el nombre de su categoría y lo que contiene. No hay estrellas de relleno, todo lo que brilla es contenido tuyo.',
    facts: [['Por qué funciona', 'Cada sección tiene una portada que solo puede ser suya. Es la más de marca: tipografía convertida en imagen.'], ['Al abrir', 'Los brazos se escriben letra a letra del centro a la punta. Al apuntar a uno, se enciende entero.'], ['Contra', 'Parte del texto queda de cabeza mientras gira. Se lee como textura, no como lista.']] },
  c: { name: 'Horizonte', text: 'La cámara entra en el disco y lo mira a ras: la galaxia es un paisaje de glifos con el núcleo saliendo al fondo. Los logos flotan encima, cada uno con su plomada hasta el suelo, como en un mapa estelar.',
    facts: [['Por qué funciona', 'Tiene la mayor profundidad: primer plano, suelo y horizonte. Llena el marco de lado a lado.'], ['Al abrir', 'La cámara desciende desde arriba hasta posarse en el disco.'], ['Contra', 'La espiral ya no se reconoce: se ve un terreno, no la silueta de una galaxia.']] },
  d: { name: 'Nombre atravesado', text: 'El nombre de la sección ocupa toda la portada y la galaxia lo atraviesa: la mitad de atrás pasa por detrás de las letras y la de delante las recorta con sus glifos.',
    facts: [['Por qué funciona', 'Es una portada de revista: se entiende a tres metros y el título deja de competir con la imagen.'], ['Al abrir', 'El nombre ya está puesto y la galaxia se abre a través de él.'], ['Contra', 'No muestra logos. Se aleja de la portada de los sistemas y pide más código: el título pasa a vivir en la escena.']] },
};

// ------------------------------------------------------------------ shaders
const COMMON = `
  uniform sampler2D uAtlas;
  float glyphA(float g, vec2 pc){ float c = mod(g, 8.), r = floor(g / 8.); return texture2D(uAtlas, vec2((c + pc.x) / 8., 1. - (r + pc.y) / 8.)).a; }`;
const RAMP = `
  uniform vec3 uCold, uAcc, uSig;
  vec3 ramp(float l){ return l > .9 ? uSig : l > .3 ? uAcc : uCold * .62; }`;
/** Stars are glyphs lit by the core, in the sun's three tones. uSide: 0 all, 1 behind, 2 in front. */
const STAR_VS = `
  attribute float aGlyph, aSeed, aU, aArm, aD, aCell;
  uniform float uTime, uUnit, uReveal, uSide, uDim, uSel, uSelK, uNearFade, uGain, uDist;
  varying float vA, vL, vGlyph;
  void main(){
    vec4 mv = modelViewMatrix * vec4(position, 1.);
    float d = -mv.z;
    float rr = length(position.xz) / ${R}.;
    float pulse = smoothstep(.075, 0., abs(fract(uTime * .11 + aArm * .37) * 1.25 - aU)) * step(-.5, aArm);
    float grain = (aSeed - .5) * .34;
    vL = 1.16 * exp(-rr * 3.1) * uGain + (1. - aD) * .42 - .04 + grain + pulse * .55;
    float on = 1. - step(.5, abs(aArm - uSel));
    vL += uSelK * on * .35;
    float rev = smoothstep(aU - .05, aU + .02, uReveal * 1.1);
    vA = clamp(vL * 1.05, .13, 1.) * rev * uDim * (.86 + .14 * sin(uTime * 1.4 + aSeed * 40.));
    gl_PointSize = aCell * uUnit / max(d, .1);
    vA *= mix(1., smoothstep(uNearFade * .35, uNearFade, d), step(.01, uNearFade));
    vGlyph = aGlyph;
    gl_Position = projectionMatrix * mv;
    if ((uSide > 1.5 && d > uDist) || (uSide > .5 && uSide < 1.5 && d <= uDist)) gl_Position = vec4(2., 2., 2., 1.);
  }`;
const STAR_FS = `
  ${COMMON}${RAMP}
  uniform sampler2D uWord; uniform vec2 uRes; uniform float uCut;
  varying float vA, vL, vGlyph;
  void main(){
    float a = glyphA(vGlyph, gl_PointCoord) * vA;
    vec3 col = ramp(vL);
    if (uCut > 0.) {
      // over the name the glyph is a hole: the background shows through the letter
      float w = texture2D(uWord, gl_FragCoord.xy / uRes).a * uCut;
      a = mix(a, min(1., glyphA(vGlyph, gl_PointCoord) * 1.25) * smoothstep(0., .3, vA), w);
      col = mix(col, vec3(.027, .031, .043), w);
    }
    if (a < .01) discard;
    gl_FragColor = vec4(col, a);
  }`;
/** An arm's spine, and the light that runs out along it. */
const SPINE_VS = `attribute float aU, aArm; varying float vU, vArm, vD; void main(){ vU = aU; vArm = aArm; vD = -(modelViewMatrix * vec4(position, 1.)).z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const SPINE_FS = `
  uniform vec3 uCold, uAcc; uniform float uTime, uReveal, uDim, uSide, uDist, uCut; uniform sampler2D uWord; uniform vec2 uRes; varying float vU, vArm, vD;
  void main(){
    if ((uSide > 1.5 && vD > uDist) || (uSide > .5 && uSide < 1.5 && vD <= uDist)) discard;
    float p = fract(uTime * .11 + vArm * .37) * 1.25 - vU;
    float tail = p > 0. ? pow(max(0., 1. - p / .3), 1.7) : 0.;
    float a = (.2 + tail * .8) * step(vU, uReveal * 1.1) * uDim * smoothstep(1., .85, vU);
    float w = uCut > 0. ? texture2D(uWord, gl_FragCoord.xy / uRes).a * uCut : 0.;
    gl_FragColor = vec4(mix(mix(uCold, uAcc, tail), vec3(.027, .031, .043), w), mix(a, step(.01, a) * .85, w));
  }`;
/** Letters lying on the disc, along the arms (B). */
const TYPE_VS = `
  attribute vec2 aUv; attribute float aU, aArm, aLane, aSeed;
  uniform float uTime, uReveal, uSel, uSelK, uDim; varying vec2 vUv; varying float vA, vL;
  void main(){
    vUv = aUv;
    float pulse = smoothstep(.09, 0., abs(fract(uTime * .09 + aArm * .37) * 1.3 - aU));
    float on = 1. - step(.5, abs(aArm - uSel));
    vL = .95 * exp(-aU * 1.55) + (aLane < .5 ? .36 : .06 - aLane * .07) + (aSeed - .5) * .12 + pulse * .5 + uSelK * on * .5;
    float rev = smoothstep(aU - .012, aU, uReveal * 1.05);
    vL += (1. - smoothstep(0., .07, uReveal * 1.05 - aU)) * .8 * step(uReveal, .999);
    vA = clamp(vL * 1.15, .3, 1.) * rev * uDim * smoothstep(1.13, .86, aU) * mix(1., mix(.3, 1.2, on), uSelK);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }`;
const TYPE_FS = `${RAMP} uniform sampler2D uFont; varying vec2 vUv; varying float vA, vL;
  void main(){ float a = texture2D(uFont, vUv).a * vA; if (a < .01) discard; gl_FragColor = vec4(ramp(vL), a); }`;
/** The name, lit by the core behind it: lime next to it, white further out, dimmer at the ends. */
const WORD_FS = `uniform sampler2D uWord; uniform float uAlpha; uniform vec4 uCore; uniform vec3 uAcc, uSig; varying vec2 vUv;
  void main(){
    vec2 d = (vUv - uCore.xy) * vec2(uCore.z, 1.); d.y *= 1.5;
    float r = length(d) / uCore.w;
    vec3 fg = vec3(.914, .929, .949);
    vec3 c = mix(mix(uSig, uAcc, smoothstep(0., .22, r)), fg, smoothstep(.12, .5, r)) * mix(1., .74, smoothstep(.6, 1.15, r));
    gl_FragColor = vec4(c, texture2D(uWord, vUv).a * uAlpha);
  }`;

// ------------------------------------------------------------------ textures
let atlas, glow, font;
function canvasTex(c, mip = true) {
  const x = new THREE.CanvasTexture(c);
  if (mip) { x.minFilter = THREE.LinearMipmapLinearFilter; x.anisotropy = 8; } else { x.minFilter = THREE.LinearFilter; x.generateMipmaps = false; }
  return x;
}
function makeCanvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function glyphCanvas() {
  const [c, x] = makeCanvas(1024);
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  GLYPHS.forEach((g, i) => { x.font = `500 ${g.length > 2 ? 40 : 58}px "JetBrains Mono"`; x.fillText(g, (i % 8) * 128 + 64, Math.floor(i / 8) * 128 + 66); });
  return c;
}
function glowCanvas() {
  const [c, x] = makeCanvas(256);
  const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [o, a] of [[0, 1], [0.12, 0.72], [0.3, 0.34], [0.6, 0.09], [1, 0]]) g.addColorStop(o, `rgba(255,255,255,${a})`);
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  return c;
}
/** Two faces in one atlas: the display one in capitals, the mono one in lower case. */
function fontAtlas() {
  const [c, x] = makeCanvas(2048);
  const map = {};
  let px = 4, py = 4;
  x.fillStyle = '#fff'; x.textBaseline = 'alphabetic';
  const S = 120;
  for (const [f, chars, css] of [['D', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 /', `600 condensed ${S}px "Instrument Sans"`], ['M', 'abcdefghijklmnopqrstuvwxyz0123456789áéíóúñ #+-/.· ', `500 ${S}px "JetBrains Mono"`]]) {
    x.font = css;
    for (const ch of chars) {
      const w = x.measureText(ch).width;
      if (px + w + 24 > 2044) { px = 4; py += 170; }
      x.fillText(ch, px + 8, py + 118);
      map[f + ch] = { u0: px / 2048, u1: (px + w + 16) / 2048, v1: 1 - py / 2048, v0: 1 - (py + 160) / 2048, w: (w + 16) / S, h: 160 / S, adv: w / S };
      px += w + 24;
    }
  }
  return { c, map };
}
const imgs = {};
const load = (n) => (imgs[n] ??= new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = ICONS[n]; }));
async function logoTex(it) {
  const [c, x] = makeCanvas(256);
  const mark = async () => {
    if (!it.icon) { x.font = '600 112px "JetBrains Mono"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#c8f051'; x.fillText(it.ini, 128, 134); return; }
    const i = await load(it.icon);
    const r = (i.naturalWidth || 1) / (i.naturalHeight || 1);
    const s = Math.min(170, 128 * Math.sqrt(Math.max(r, 1 / r)));
    const w = r >= 1 ? s : s * r, h = r >= 1 ? s / r : s;
    const [m, y] = makeCanvas(256);
    y.drawImage(i, 128 - w / 2, 128 - h / 2, w, h);
    if (it.mono) { y.globalCompositeOperation = 'source-in'; y.fillStyle = '#c8f051'; y.fillRect(0, 0, 256, 256); }
    x.drawImage(m, 0, 0);
  };
  const g = x.createRadialGradient(128, 128, 60, 128, 128, 128);
  g.addColorStop(0, 'rgba(7,8,11,.96)'); g.addColorStop(0.55, 'rgba(7,8,11,.8)'); g.addColorStop(1, 'rgba(7,8,11,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  await mark();
  const tex = canvasTex(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ------------------------------------------------------------------ geometry
const spiral = (a, arms, u) => { const th = (a * TAU) / arms + u * WIND, r = R * (0.05 + 0.95 * u); return [Math.cos(th) * r, Math.sin(th) * r]; };
/** Glyph stars kept apart from each other, so each one reads: a sunflower core, then the arms. */
function stars(arms, { cell, count, core, thick, width, gap = 1 }) {
  const rnd = rng(17 + arms);
  const g = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  const o = { p: [], gl: [], s: [], u: [], a: [], d: [], c: [] };
  const grid = new Map();
  const free = (x, z, m) => {
    const q = 2, gx = Math.floor(x / q), gz = Math.floor(z / q);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [a, b] of grid.get(`${gx + i},${gz + j}`) ?? []) if (Math.hypot(a - x, b - z) < m) return false;
    const k = `${gx},${gz}`; grid.has(k) || grid.set(k, []); grid.get(k).push([x, z]);
    return true;
  };
  const add = (x, y, z, u, a, d, c) => { o.p.push(x, y, z); o.gl.push(Math.floor(rnd() * GLYPHS.length)); o.s.push(rnd()); o.u.push(u); o.a.push(a); o.d.push(d); o.c.push(c); };
  const N = Math.round((core / (cell * 0.265)) ** 2);
  for (let i = 0; i < N; i++) {
    const r = cell * 0.265 * Math.sqrt(i + 0.4), th = i * 2.39996;
    const x = Math.cos(th) * r, z = Math.sin(th) * r;
    free(x, z, 0);
    add(x, 2.6 * Math.exp(-((r / (core * 0.62)) ** 2)), z, 0, -1, clamp(r / core) * 0.7, cell);
  }
  for (let i = 0, made = 0; i < count * 8 && made < count; i++) {
    const a = i % arms, u = 0.08 + 0.95 * rnd() ** 0.72;
    const [sx, sz] = spiral(a, arms, u);
    const w = (1.6 + 5.4 * u) * width, d = g();
    const th = Math.atan2(sz, sx), wide = d * w * 1.5;
    const x = sx + Math.cos(th) * wide, z = sz + Math.sin(th) * wide;
    const loose = rnd() < 0.045;
    const X = loose ? x + g() * 7 : x, Z = loose ? z + g() * 7 : z;
    if (Math.hypot(X, Z) < core * 0.96 || !free(X, Z, gap * cell * lerp(0.4, 0.56, Math.abs(d)))) continue;
    add(X, g() * thick * (0.4 + u), Z, u, a, clamp(Math.abs(d) * 1.35), cell * (0.72 + rnd() * 0.5));
    made++;
  }
  return geo({ position: [o.p, 3], aGlyph: [o.gl, 1], aSeed: [o.s, 1], aU: [o.u, 1], aArm: [o.a, 1], aD: [o.d, 1], aCell: [o.c, 1] });
}
function geo(at) { const g = new THREE.BufferGeometry(); for (const [k, [v, n]] of Object.entries(at)) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(v), n)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); return g; }
function spines(arms) {
  const p = [], u = [], a = [], N = 160;
  for (let i = 0; i < arms; i++) for (let j = 0; j < N; j++) for (const q of [j / N, (j + 1) / N]) { const v = 0.12 + q * 0.95; const [x, z] = spiral(i, arms, v); p.push(x, 0, z); u.push(v); a.push(i); }
  return geo({ position: [p, 3], aU: [u, 1], aArm: [a, 1] });
}
function typeArms(arms, map) {
  const n = arms.length, wf = { 2: 1.75, 3: 1.45, 5: 1 }[n] ?? 1;
  const o = { p: [], uv: [], u: [], a: [], l: [], s: [], i: [] };
  const rnd = rng(5);
  const LANES = [[0, 4, 'D'], [3.2, 1.8, 'M'], [-3, 1.8, 'M'], [5, 1.35, 'M'], [-4.7, 1.35, 'M'], [6.4, 1, 'M'], [-6, 1, 'M']];
  arms.forEach(([name, items], a) => {
    const small = `${items.map((i) => i.label).join(' · ')} · `;
    LANES.forEach(([off, size, f], li) => {
      const text = f === 'D' ? `${name.toUpperCase()} / ` : small;
      let u = f === 'D' ? 0.17 : 0.13 + rnd() * 0.05, j = f === 'D' ? 0 : Math.floor(rnd() * text.length);
      while (u < 1.12) {
        const ch = map[f + text[j++ % text.length]] ?? map['M·'];
        const s = (0.3 + 0.85 * u) * wf, z = size * s;
        const th = (a * TAU) / n + u * WIND, r = R * (0.05 + 0.95 * u);
        let tx = R * 0.95 * Math.cos(th) - r * WIND * Math.sin(th), tz = R * 0.95 * Math.sin(th) + r * WIND * Math.cos(th);
        const sp = Math.hypot(tx, tz); tx /= sp; tz /= sp;
        const nx = tz, nz = -tx; // away from the core
        const cx = Math.cos(th) * r + nx * off * s, cz = Math.sin(th) * r + nz * off * s;
        const w = ch.w * z, h = ch.h * z, b = o.p.length / 3, seed = rnd();
        for (const [qx, qy, U, V] of [[-0.5, -0.5, ch.u0, ch.v0], [0.5, -0.5, ch.u1, ch.v0], [0.5, 0.5, ch.u1, ch.v1], [-0.5, 0.5, ch.u0, ch.v1]]) {
          o.p.push(cx + tx * qx * w + nx * qy * h, 0, cz + tz * qx * w + nz * qy * h);
          o.uv.push(U, V); o.u.push(u); o.a.push(a); o.l.push(Math.ceil(li / 2)); o.s.push(seed);
        }
        o.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
        const next = map[f + text[j % text.length]] ?? ch;
        u += ((ch.adv + next.adv) / 2 * z * (f === 'D' ? 1.04 : 1)) / (sp * (1 + (off * s) / Math.max(6, r)));
      }
    });
  });
  const g = geo({ position: [o.p, 3], aUv: [o.uv, 2], aU: [o.u, 1], aArm: [o.a, 1], aLane: [o.l, 1], aSeed: [o.s, 1] });
  g.setIndex(o.i);
  return g;
}

// ------------------------------------------------------------------ one head
const COL = { uCold: { value: new THREE.Color('#9aa3b0') }, uAcc: { value: new THREE.Color('#c8f051') }, uSig: { value: new THREE.Color('#e6ff2e') } };
for (const c of Object.values(COL)) c.value.convertLinearToSRGB(); // raw shader output

class Head {
  constructor(el, idea) {
    this.win = el; this.idea = idea;
    this.el = el.querySelector('.head'); this.tag = el.querySelector('.tag');
    this.gl = new THREE.WebGLRenderer({ canvas: el.querySelector('canvas'), antialias: true });
    this.gl.setClearColor('#07080b');
    this.cam = new THREE.PerspectiveCamera(30, 1, 0.5, 900);
    this.k = 0; this.t = 60; this.q = still ? 1 : 0; this.sel = -1; this.selK = 0; this.ptr = null; this.lean = [0, 0];
    this.body = el.querySelector('.rbody');
    this.body.addEventListener('scroll', () => { this.k = clamp(this.body.scrollTop / 200); el.style.setProperty('--k', this.k.toFixed(3)); if (still) this.draw(0); });
    this.el.addEventListener('pointermove', (e) => { const r = this.el.getBoundingClientRect(); this.ptr = [e.clientX - r.left, e.clientY - r.top]; });
    this.el.addEventListener('pointerleave', () => { this.ptr = null; });
    this.on = false;
    new IntersectionObserver(([e]) => { if (e.isIntersecting && !this.seen) { this.seen = true; this.t0 = performance.now(); } this.on = e.isIntersecting; }, { rootMargin: '0px' }).observe(this.el);
    new ResizeObserver(() => { this.size(); if (still) this.draw(0); }).observe(this.el);
  }
  mat(vs, fs, u = {}, blending = THREE.NormalBlending) {
    return new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending, uniforms: { ...COL, ...this.shared, ...u } });
  }
  async set(sec) {
    this.sec = sec;
    const arms = sec.arms.length;
    this.shared = { uTime: { value: 0 }, uUnit: { value: 1 }, uReveal: { value: 1 }, uDim: { value: 1 }, uSel: { value: -1 }, uSelK: { value: 0 }, uAtlas: { value: atlas }, uRes: { value: new THREE.Vector2(1, 1) }, uWord: { value: null }, uDist: { value: 1 } };
    const scene = (this.scene = new THREE.Scene());
    const disc = (this.disc = new THREE.Group());
    scene.add(disc);
    // far stars
    {
      const rnd = rng(3), n = 260, p = [], gl = [], z = [], c = [];
      for (let i = 0; i < n; i++) { const y = rnd() * 2 - 1, a = rnd() * TAU, s = Math.sqrt(1 - y * y), r = 260; p.push(r * s * Math.cos(a), r * y, r * s * Math.sin(a)); gl.push(Math.floor(rnd() * 40)); z.push(rnd()); c.push(3 + rnd() * 3); }
      const f = z.map(() => 0);
      scene.add(new THREE.Points(geo({ position: [p, 3], aGlyph: [gl, 1], aSeed: [z, 1], aU: [f, 1], aArm: [f.map(() => -1), 1], aD: [f.map(() => 0.9), 1], aCell: [c, 1] }), this.mat(STAR_VS, STAR_FS, { uSide: { value: 0 }, uNearFade: { value: 0 }, uGain: { value: 0 }, uCut: { value: 0 } })));
    }
    const halo = (w, h, o, col = '#c8f051') => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: col, opacity: o, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
      s.scale.set(w, h, 1); s.userData.o = o; scene.add(s); this.halos.push(s); return s;
    };
    this.halos = [];
    const id = this.idea;
    if (id === 'b') {
      halo(70, 60, 0.2); halo(20, 17, 0.5, '#e6ff2e');
      disc.add(new THREE.Mesh(typeArms(sec.arms, font.map), this.mat(TYPE_VS, TYPE_FS, { uFont: { value: font.tex } })));
      disc.add(new THREE.Points(stars(arms, { cell: 2.3, count: 0, core: 5.6, thick: 0, width: 1 }), this.mat(STAR_VS, STAR_FS, { uSide: { value: 0 }, uNearFade: { value: 0 }, uGain: { value: 1.1 }, uCut: { value: 0 } })));
    } else {
      const O = { a: { cell: 1.75, count: 4200, core: 8.5, thick: 0.6, width: arms < 4 ? 0.95 : 0.6, gap: 0.76 }, c: { cell: 1.6, count: 6500, core: 8, thick: 0.6, width: arms < 4 ? 1.5 : 0.95, gap: 0.85 }, d: { cell: 1.6, count: 3600, core: 7.5, thick: 0.4, width: arms < 4 ? 0.7 : 0.42, gap: 0.76 } }[id];
      const g = stars(arms, O);
      const pts = (side, cut = 0) => new THREE.Points(g, this.mat(STAR_VS, STAR_FS, { uSide: { value: side }, uNearFade: { value: id === 'c' ? 9 : 0 }, uGain: { value: id === 'c' ? 1.15 : 1 }, uCut: { value: cut } }));
      if (id === 'a') { halo(74, 44, 0.24); halo(30, 16, 0.7, '#e6ff2e'); }
      if (id === 'c') { halo(110, 30, 0.26); halo(30, 13, 0.6, '#e6ff2e'); }
      if (id === 'd') { halo(100, 46, 0.24); halo(30, 16, 0.4, '#e6ff2e'); }
      const lines = new THREE.LineSegments(spines(arms), this.mat(SPINE_VS, SPINE_FS, { uSide: { value: 0 }, uCut: { value: 0 } }));
      if (id === 'd') {
        this.back = pts(1); this.front = pts(2, 1);
        this.word = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat('varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', WORD_FS, { uAlpha: { value: 1 }, uCore: { value: new THREE.Vector4() } }));
        this.word.frustumCulled = false; this.word.renderOrder = 2; this.front.renderOrder = 3;
        const l1 = new THREE.LineSegments(lines.geometry, this.mat(SPINE_VS, SPINE_FS, { uSide: { value: 1 }, uCut: { value: 0 } }));
        this.frontLine = new THREE.LineSegments(lines.geometry, this.mat(SPINE_VS, SPINE_FS, { uSide: { value: 2 }, uCut: { value: 1 } }));
        this.frontLine.renderOrder = 3;
        disc.add(l1, this.back, this.frontLine, this.front); scene.add(this.word);
      } else disc.add(lines, pts(0));
    }
    // logos on the arms (A, C)
    this.logos = [];
    if (id === 'a' || id === 'c') {
      let n = 0;
      for (const [a, [, items]] of sec.arms.entries()) for (const [j, it] of items.entries()) {
        const u = items.length === 1 ? 0.36 + (a % 3) * 0.09 : 0.27 + ((j + 0.6) / items.length) * 0.6;
        const [x, z] = spiral(a, arms, u);
        const y = id === 'c' ? 2.2 + ((n * 0.618) % 1) * 3.4 : 0.6;
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: await logoTex(it), transparent: true, depthWrite: false, depthTest: false }));
        s.renderOrder = 10; scene.add(s);
        let line = null;
        if (id === 'c') {
          line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, 0, z), new THREE.Vector3(x, y, z)]), new THREE.LineBasicMaterial({ color: '#c8f051', transparent: true, opacity: 0.5, depthTest: false }));
          const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 40 }, (_, i) => new THREE.Vector3(x + Math.cos(i / 40 * TAU) * 0.9, 0, z + Math.sin(i / 40 * TAU) * 0.9))), line.material);
          disc.add(line, ring);
        }
        this.logos.push({ s, line, it, a, u, p: new THREE.Vector3(x, y, z), w: new THREE.Vector3(), n: n++ });
      }
    }
    this.size();
  }
  size() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    if (!w || !this.scene) return;
    const d = Math.min(2, devicePixelRatio);
    if (w === this.w && h === this.h && this.worded === this.sec) return;
    this.w = w; this.h = h;
    this.gl.setPixelRatio(d); this.gl.setSize(w, h, false);
    this.shared.uRes.value.set(w * d, h * d);
    if (this.idea === 'd') this.drawWord(w, h, d);
    this.worded = this.sec;
  }
  drawWord(w, h, d) {
    const [c, x] = makeCanvas(w * d, h * d);
    const pad = w < 640 ? 20 : 32, name = this.sec.name.toUpperCase();
    x.fillStyle = '#fff'; x.textBaseline = 'alphabetic';
    const max = h * (w < 640 ? 0.8 : 0.98);
    let best = null;
    for (const st of ['condensed', 'semi-condensed', 'normal']) {
      x.font = `700 ${st} 100px "Instrument Sans"`;
      const m = x.measureText(name), tw = m.actualBoundingBoxRight + m.actualBoundingBoxLeft;
      const s = Math.min(max, ((w - pad * 2) / tw) * 100);
      if (!best || (s * tw) / 100 > best.w + 4) best = { st, s, w: (s * tw) / 100, l: (m.actualBoundingBoxLeft * s) / 100 };
    }
    x.font = `700 ${best.st} ${best.s * d}px "Instrument Sans"`;
    const cap = best.s * 0.7;
    this.wordBox = { x: pad, w: best.w, cap };
    const base = Math.min(h - 26, h / 2 + 16 + cap / 2);
    this.wordY = base - cap / 2;
    x.fillText(name, (pad + best.l) * d, base * d);
    this.shared.uWord.value?.dispose();
    this.shared.uWord.value = canvasTex(c, false);
  }
  /** Where the camera stands: the same rig as the scene (polar angle, distance, lens, offset). */
  view(q) {
    const { w, h } = this, sm = w < 640, e = travel(q);
    switch (this.idea) {
      case 'a': return { fov: 27, ph: lerp(0.7, 1.06, e), roll: 0.2, px: (sm ? 8.5 : 13) * lerp(0.7, 1, e), x: w * 0.71, y: h * (sm ? 0.4 : 0.5) };
      case 'b': return { fov: 30, ph: 0.62, roll: 0.12, px: sm ? 4.6 : 7.6, x: w * (sm ? 0.66 : 0.67), y: h * (sm ? 0.42 : 0.53) };
      case 'c': return { fov: 46, ph: lerp(0.7, 1.452, e), roll: 0.045, px: (sm ? 6.5 : 8.6) * lerp(0.45, 1, e), x: w * (sm ? 0.66 : 0.68), y: h * lerp(0.5, sm ? 0.36 : 0.39, e) };
      case 'd': { const b = this.wordBox; return { fov: 30, ph: 1.24, roll: 0.2, px: Math.max(sm ? 5 : 11, (b.w / 2) * 1.16 / R), x: b.x + b.w * 0.5, y: this.wordY }; }
    }
  }
  draw(dt) {
    if (!this.scene || !this.w) return;
    this.t += dt;
    if (this.q < 1) { this.q = clamp((performance.now() - this.t0) / 1500); }
    const { w, h, k } = this, S = this.shared, id = this.idea;
    const v = this.view(this.q);
    const px = Math.exp(lerp(Math.log(v.px), Math.log(18 / R), k));
    const ph = lerp(v.ph, 1.05, k);
    const x = lerp(v.x, 40, k), y = lerp(v.y, h / 2, k);
    // the pointer leans the disc a little
    const aim = this.ptr && !still && k < 0.1 ? [this.ptr[0] / w - 0.5, this.ptr[1] / h - 0.5] : [0, 0];
    this.lean = this.lean.map((l, i) => l + (aim[i] - l) * (1 - 0.05 ** dt));
    const tan = Math.tan((v.fov * Math.PI) / 360), r = h / (2 * px * tan);
    const P = ph + this.lean[1] * (id === 'c' ? 0.03 : 0.12), T = this.lean[0] * 0.12;
    const c = this.cam;
    c.fov = v.fov; c.aspect = w / h;
    c.position.set(Math.sin(T) * r * Math.sin(P), r * Math.cos(P), Math.cos(T) * r * Math.sin(P));
    c.up.set(0, 1, 0); c.lookAt(0, 0, 0); c.rotateZ(v.roll);
    c.setViewOffset(w, h, w / 2 - x, h / 2 - y, w, h);
    c.updateMatrixWorld();
    this.disc.rotation.y = -this.t * SPIN * (id === 'c' ? 0.6 : 1);
    this.disc.updateMatrixWorld();
    S.uTime.value = this.t;
    S.uUnit.value = (h * this.gl.getPixelRatio()) / (2 * tan);
    S.uDist.value = r;
    S.uReveal.value = id === 'c' ? 1 : id === 'b' ? this.q : out(this.q);
    S.uDim.value = 1 - k * 0.35;
    for (const s of this.halos) s.material.opacity = s.userData.o * lerp(id === 'c' ? 0.5 : 0.25, 1, this.q) * (1 - k * 0.8);
    if (this.word) { this.word.material.uniforms.uAlpha.value = clamp(1 - k * 3); this.front.material.uniforms.uCut.value = this.frontLine.material.uniforms.uCut.value = clamp(1 - k * 3); this.word.material.uniforms.uCore.value.set(x / w, 1 - y / h, w / h, px * R / h); }
    this.point(dt, px, k);
    this.gl.render(this.scene, c);
  }
  /** Logos, and what the pointer is on: a logo (A, C) or an arm (B). */
  point(dt, px, k) {
    const { w, h } = this, S = this.shared, id = this.idea;
    let hot = null, hd = 30;
    for (const l of this.logos) {
      l.w.copy(l.p).applyMatrix4(this.disc.matrixWorld);
      const d = l.w.distanceTo(this.cam.position);
      const v = l.w.clone().project(this.cam);
      l.x = (v.x * 0.5 + 0.5) * w; l.y = (0.5 - v.y * 0.5) * h; l.d = d; l.behind = v.z > 1;
      const pd = this.ptr && k < 0.1 && !l.behind ? Math.hypot(l.x - this.ptr[0], l.y - this.ptr[1]) : 99;
      if (pd < hd) { hd = pd; hot = l; }
    }
    const small = w < 640 ? 0.72 : 1;
    for (const l of this.logos) {
      // held to a size on screen, so a near one does not balloon
      const at = this.gl.getPixelRatio() * l.d / S.uUnit.value;
      const r0 = this.cam.position.length();
      const near = clamp(r0 / l.d, 0.55, 1.7);
      const size = (id === 'c' ? 54 : 62) * small * near ** (id === 'c' ? 1 : 0.6) * (l === hot ? 1.15 : 1) * (1 - k);
      l.s.position.copy(l.w); l.s.scale.setScalar(Math.max(0.001, size * at));
      const inn = clamp((this.q * 1.5 - l.u * 0.8) * 3);
      const fade = id === 'c' ? clamp((l.d - 7) / 7) : 1;
      l.s.material.opacity = (l === hot ? 1 : clamp(near * 0.95, 0.5, 1)) * inn * fade;
      if (l.line) l.line.material.opacity = (l === hot ? 1 : clamp(near * 0.5, 0.18, 0.6)) * inn * fade * (1 - k);
    }
    if (id === 'b') {
      this.over = -1;
      if (this.ptr && k < 0.1) {
        const ray = new THREE.Raycaster();
        ray.setFromCamera(new THREE.Vector2(this.ptr[0] / w * 2 - 1, 1 - this.ptr[1] / h * 2), this.cam);
        const p = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
        if (p) {
          p.applyMatrix4(this.disc.matrixWorld.clone().invert());
          const u = (Math.hypot(p.x, p.z) / R - 0.05) / 0.95, n = this.sec.arms.length;
          if (u > 0.1 && u < 1.1) this.over = ((Math.round(((Math.atan2(p.z, p.x) - u * WIND) / TAU) * n) % n) + n) % n;
        }
      }
      if (this.over > -1) this.sel = this.over;
    } else if (hot) { this.sel = hot.a; this.over = hot.a; } else this.over = -1;
    this.selK += ((this.over > -1 ? 1 : 0) - this.selK) * (1 - 0.002 ** dt);
    S.uSel.value = this.sel; S.uSelK.value = this.selK;
    const label = hot ? hot.it.label : id === 'b' && this.over > -1 ? this.sec.arms[this.over][0] : '';
    this.tag.classList.toggle('on', !!label);
    if (label) {
      this.tag.textContent = label;
      const [tx, ty] = hot ? [hot.x + 26, hot.y - 12] : [this.ptr[0] + 16, this.ptr[1] - 28];
      this.tag.style.transform = `translate(${Math.min(w - this.tag.offsetWidth - 8, tx)}px, ${clamp(ty, 6, h - 30)}px)`;
    }
  }
  replay() { if (!still) { this.body.scrollTop = 0; this.q = 0; this.t0 = performance.now(); } }
}

// ------------------------------------------------------------------ page
(async () => {
const main = document.getElementById('props');
main.innerHTML = Object.entries(IDEAS).map(([id, i]) => `
  <section class="prop" id="${id}">
    <header><h2><b>${id.toUpperCase()}</b>${i.name}</h2><p>${i.text}</p></header>
    <div class="win" data-idea="${id}">
      <div class="rbar"><p></p><div class="ract"><span>view full page ↗</span><span>close ✕</span></div></div>
      <div class="head"><canvas aria-hidden="true"></canvas><span class="tag"></span><span class="pm"></span><p class="pk"></p><p class="pt"></p></div>
      <div class="rbody" tabindex="0" aria-label="Texto de la ventana"></div>
    </div>
    <dl class="facts">${i.facts.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
  </section>`).join('');

await Promise.all(['500 20px "JetBrains Mono"', '600 20px "JetBrains Mono"', '600 condensed 20px "Instrument Sans"', '700 20px "Instrument Sans"'].map((f) => document.fonts.load(f)));
atlas = canvasTex(glyphCanvas()); glow = canvasTex(glowCanvas());
{ const f = fontAtlas(); font = { map: f.map, tex: canvasTex(f.c) }; }

const heads = [...document.querySelectorAll('.win')].map((w) => new Head(w, w.dataset.idea));
const secs = document.getElementById('secs');
secs.innerHTML = Object.entries(SECS).map(([k, s]) => `<button data-s="${k}">${s.name.toLowerCase()}</button>`).join('');
const esc = (s) => s.replace(/[<>&]/g, (c) => `&#${c.charCodeAt(0)};`);
async function pick(key) {
  const s = SECS[key];
  for (const b of secs.children) b.setAttribute('aria-pressed', b.dataset.s === key);
  for (const h of heads) {
    const $ = (q) => h.win.querySelector(q);
    $('.rbar p').innerHTML = `home / <b>${s.name.toLowerCase()}</b>`;
    $('.pk').textContent = s.kicker; $('.pt').textContent = s.name; $('.pm').textContent = s.mark;
    $('.rbody').innerHTML = s.arms.map(([n, items]) => `<div class="grp"><h3>${n}</h3><ul>${items.map((i) => `<li>${i.icon ? (i.mono ? `<i style="--i:url(${ICONS[i.icon]})"></i>` : `<img src="${ICONS[i.icon]}" alt="">`) : ''}${esc(i.label)}</li>`).join('')}</ul></div>`).join('');
    await h.set(s); h.replay(); if (still) h.draw(0);
  }
}
secs.addEventListener('click', (e) => e.target.dataset.s && pick(e.target.dataset.s));
document.getElementById('view').addEventListener('click', (e) => {
  if (e.target.dataset.v === 'replay') for (const h of heads) h.replay();
  if (e.target.dataset.v === 'phone') e.target.setAttribute('aria-pressed', document.body.classList.toggle('phone'));
});
await pick(new URLSearchParams(location.search).get('s') ?? 'stack');
window.heads = heads;
let last = performance.now();
if (!still) requestAnimationFrame(function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  for (const h of heads) if (h.on) h.draw(dt);
  requestAnimationFrame(loop);
});
})();
