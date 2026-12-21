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
  1: { name: 'Menos glifos, un nombre por brazo', text: 'La misma toma de A con una quinta parte de los glifos, más grandes y nítidos. Los brazos son finos y entre ellos queda negro. En cada uno, una estrella con el nombre de su categoría.',
    facts: [['Qué cambia frente a A', 'Se van los 19 logos y cuatro de cada cinco glifos. El núcleo es más pequeño y brilla menos.'], ['Al apuntar', 'El brazo se enciende entero y los demás se apagan.'], ['Contra', 'Sigue siendo la más parecida a A: limpia, pero sin una idea nueva.']] },
  2: { name: 'El nombre es parte del brazo', text: 'Los brazos son polvo fino en vez de glifos. Cada uno se interrumpe para dejar sitio a su categoría, escrita sobre el disco, como la cota en una curva de nivel.',
    facts: [['Qué cambia frente a A', 'El código queda solo en el núcleo. Los nombres giran con la galaxia y se voltean para no quedar de cabeza.'], ['Al apuntar', 'Se enciende el brazo con su nombre.'], ['Contra', 'Al pasar por los lados, un nombre se ve de canto y se desvanece unos segundos.']] },
  3: { name: 'Una estrella por categoría', text: 'Cada categoría es una pequeña esfera de glifos como la de los sistemas, iluminada por el núcleo y más grande cuantas más cosas contiene. Los brazos quedan en una línea y algo de polvo.',
    facts: [['Qué cambia frente a A', 'Es la más despejada. Habla el mismo idioma que la portada de un sistema: esferas, líneas y luz.'], ['Al apuntar', 'Se enciende la estrella con su brazo.'], ['Contra', 'Con tan poco polvo puede parecer un sistema solar más que una galaxia.']] },
  4: { name: 'La galaxia de D, sola', text: 'El disco inclinado de D, entero y de lado a lado, sin la palabra encima. El nombre vuelve a su sitio, abajo a la izquierda. Nada más en la portada.',
    facts: [['Qué cambia frente a D', 'La galaxia deja de competir con las letras y se ve completa.'], ['Al apuntar', 'El brazo se enciende y sale el nombre de su categoría.'], ['Contra', 'Sin apuntar no se ve ninguna categoría.']] },
  5: { name: 'La galaxia de D, con un nombre por brazo', text: 'El boceto 4 con las categorías del 1: el mismo disco inclinado, entero, y en cada brazo una estrella con el nombre de su categoría y cuántas cosas contiene.',
    facts: [['Qué cambia frente al 4', 'Las categorías se ven sin apuntar. Los glifos se atenúan detrás de cada nombre para que se lea.'], ['Al apuntar', 'El brazo y su nombre se encienden, y los demás se apagan.'], ['Contra', 'Tiene más glifos que el 1: gana presencia y pierde algo de calma.']] },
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
  uniform float uTime, uUnit, uReveal, uDim, uSel, uSelK, uGain;
  uniform vec2 uRes; uniform vec4 uQuiet[5];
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
    vA = clamp(vL * 1.3, .13, 1.) * rev * uDim * (.86 + .14 * sin(uTime * 1.4 + aSeed * 40.));
    gl_PointSize = aCell * uUnit / max(d, .1);
    vA *= mix(1., mix(.35, 1.15, on), uSelK * step(-.5, aArm));
    vGlyph = aGlyph;
    gl_Position = projectionMatrix * mv;
    vec2 at = (gl_Position.xy / gl_Position.w * .5 + .5) * uRes;
    for (int i = 0; i < 5; i++)
      if (uQuiet[i].z > 0.) vA *= mix(.06, 1., smoothstep(.75, 1.25, length((at - uQuiet[i].xy) / uQuiet[i].zw)));
  }`;
const STAR_FS = `
  ${COMMON}${RAMP}
  uniform float uDot;
  varying float vA, vL, vGlyph;
  void main(){
    float g = smoothstep(.5, .1, length(gl_PointCoord - .5));
    float a = (uDot > .5 ? g : glyphA(vGlyph, gl_PointCoord)) * vA;
    if (a < .01) discard;
    gl_FragColor = vec4(ramp(vL), a);
  }`;
/** An arm's spine, and the light that runs out along it. */
const SPINE_VS = `attribute float aU, aArm; varying float vU, vArm; void main(){ vU = aU; vArm = aArm; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const SPINE_FS = `
  uniform vec3 uCold, uAcc; uniform float uTime, uReveal, uDim, uSel, uSelK, uLine; varying float vU, vArm;
  void main(){
    float p = fract(uTime * .11 + vArm * .37) * 1.25 - vU;
    float tail = p > 0. ? pow(max(0., 1. - p / .3), 1.7) : 0.;
    tail = max(tail, uSelK * (1. - step(.5, abs(vArm - uSel))) * .9);
    float a = (uLine + tail * .75) * step(vU, uReveal * 1.1) * uDim * smoothstep(1.05, .7, vU);
    gl_FragColor = vec4(mix(uCold, uAcc, tail), a);
  }`;
/** A category's name lying on its arm. aWay: written outwards (0) or inwards (1); only the way
 * that reads upright from where the camera is shows. uFacing: per arm, -1 behind to 1 in front. */
const TYPE_VS = `
  attribute vec2 aUv; attribute float aU, aArm, aWay;
  uniform float uReveal, uSel, uSelK, uDim, uFacing[5]; varying vec2 vUv; varying float vA, vHot;
  void main(){
    vUv = aUv;
    float f = uFacing[int(aArm + .5)];
    float on = 1. - step(.5, abs(aArm - uSel));
    vHot = uSelK * on;
    vA = smoothstep(.03, .16, aWay > .5 ? f : -f) * smoothstep(aU, aU + .03, uReveal * 1.05) * uDim * mix(.72, 1., f * .5 + .5) * mix(1., mix(.35, 1., on), uSelK);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }`;
const TYPE_FS = `uniform vec3 uAcc; uniform sampler2D uFont; varying vec2 vUv; varying float vA, vHot;
  void main(){ float a = texture2D(uFont, vUv).a * vA; if (a < .01) discard; gl_FragColor = vec4(mix(vec3(.914, .929, .949), uAcc, vHot), a); }`;
/** A category's star: a small ball of glyphs, lit by the core. */
const BALL_VS = `
  attribute float aGlyph, aSeed; uniform float uTime, uUnit, uCell, uAlpha, uHot; uniform vec3 uLight; varying float vA, vL, vGlyph;
  void main(){
    float t = uTime * .22, c = cos(t), s = sin(t);
    vec3 p = vec3(position.x * c + position.z * s, position.y, position.z * c - position.x * s);
    vec3 n = normalize(normalMatrix * p);
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    vL = clamp(dot(n, uLight) * .85 + .52 + (aSeed - .5) * .25 + uHot * .35, .1, 1.);
    vA = min(1., vL * 1.15) * min(1., n.z * 3. + .2) * step(.04, n.z) * uAlpha;
    vGlyph = aGlyph; gl_PointSize = uCell * uUnit / max(-mv.z, .1);
    gl_Position = projectionMatrix * mv;
  }`;

// ------------------------------------------------------------------ textures
let atlas, glow, font, dotTex;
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

// ------------------------------------------------------------------ geometry
const spiral = (a, arms, u) => { const th = (a * TAU) / arms + u * WIND, r = R * (0.05 + 0.95 * u); return [Math.cos(th) * r, Math.sin(th) * r]; };
/** Glyph stars kept apart from each other, so each one reads: a sunflower core, then the arms. */
function stars(arms, { cell, count, core, thick, width, gap = 1, hole = null, loosely = 0.045 }) {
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
    if (hole && u > hole[a][0] && u < hole[a][1]) continue;
    const w = (1.6 + 5.4 * u) * width, d = g();
    const th = Math.atan2(sz, sx), wide = d * w * 1.5;
    const x = sx + Math.cos(th) * wide, z = sz + Math.sin(th) * wide;
    const loose = rnd() < loosely;
    const X = loose ? x + g() * 7 : x, Z = loose ? z + g() * 7 : z;
    if (Math.hypot(X, Z) < core * 0.96 || !free(X, Z, gap * cell * lerp(0.4, 0.56, Math.abs(d)))) continue;
    add(X, g() * thick * (0.4 + u), Z, u, a, clamp(Math.abs(d) * 1.35), cell * (0.72 + rnd() * 0.5));
    made++;
  }
  return geo({ position: [o.p, 3], aGlyph: [o.gl, 1], aSeed: [o.s, 1], aU: [o.u, 1], aArm: [o.a, 1], aD: [o.d, 1], aCell: [o.c, 1] });
}
function geo(at) { const g = new THREE.BufferGeometry(); for (const [k, [v, n]] of Object.entries(at)) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(v), n)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); return g; }
function spines(arms, hole) {
  const p = [], u = [], a = [], N = 160;
  for (let i = 0; i < arms; i++) for (let j = 0; j < N; j++) for (const q of [j / N, (j + 1) / N]) { const v = 0.12 + q * 0.95; if (hole && v > hole[i][0] && v < hole[i][1]) { p.push(0, 0, 0); u.push(9); a.push(i); continue; } const [x, z] = spiral(i, arms, v); p.push(x, 0, z); u.push(v); a.push(i); }
  return geo({ position: [p, 3], aU: [u, 1], aArm: [a, 1] });
}
/** Each category's name, both ways, centred at `at` on its arm; and the stretch it takes. */
function names(arms, map, at, big) {
  const n = arms.length, o = { p: [], uv: [], u: [], a: [], w: [], i: [] }, hole = [];
  arms.forEach(([name], a) => {
    const text = [...name.toUpperCase()].map((c) => map[`D${c}`] ?? map['D ']);
    const long = text.reduce((q, c) => q + c.adv + 0.05, 0);
    const size = Math.min(big, 23 / long);
    // walk the arm once, in steps, to place letters by length
    const len = [0], N = 1400;
    for (let i = 1; i <= N; i++) { const [x0, z0] = spiral(a, n, (i - 1) / N), [x1, z1] = spiral(a, n, i / N); len.push(len[i - 1] + Math.hypot(x1 - x0, z1 - z0)); }
    const uAt = (l) => { let i = len.findIndex((v) => v >= l); if (i < 0) i = N; return i / N; };
    const mid = len[Math.round(at * N)], from = Math.max(len[Math.round(0.17 * N)], mid - (long * size) / 2), to = from + long * size;
    hole.push([uAt(from - 1.2), uAt(to + 1.2)]);
    for (const way of [0, 1]) {
      let l = way ? to : from;
      for (const ch of text) {
        const adv = (ch.adv + 0.05) * size, u = uAt(l + ((way ? -1 : 1) * adv) / 2);
        l += way ? -adv : adv;
        const [x, z] = spiral(a, n, u), [x2, z2] = spiral(a, n, u + 0.002);
        const sp = Math.hypot(x2 - x, z2 - z), s = way ? -1 : 1, tx = ((x2 - x) / sp) * s, tz = ((z2 - z) / sp) * s, nx = tz, nz = -tx;
        const w = ch.w * size, h = ch.h * size, b = o.p.length / 3;
        for (const [qx, qy, U, V] of [[-0.5, -0.5, ch.u0, ch.v0], [0.5, -0.5, ch.u1, ch.v0], [0.5, 0.5, ch.u1, ch.v1], [-0.5, 0.5, ch.u0, ch.v1]]) {
          o.p.push(x + tx * qx * w + nx * qy * h, 0, z + tz * qx * w + nz * qy * h); o.uv.push(U, V); o.u.push(u); o.a.push(a); o.w.push(way);
        }
        o.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
    }
  });
  const g = geo({ position: [o.p, 3], aUv: [o.uv, 2], aU: [o.u, 1], aArm: [o.a, 1], aWay: [o.w, 1] });
  g.setIndex(o.i);
  return { g, hole };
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
    this.t = arms === 5 ? 84 : 94; // a turn where every name reads
    this.shared = { uTime: { value: 0 }, uUnit: { value: 1 }, uReveal: { value: 1 }, uDim: { value: 1 }, uSel: { value: -1 }, uSelK: { value: 0 }, uAtlas: { value: atlas }, uRes: { value: new THREE.Vector2(1, 1) }, uQuiet: { value: Array.from({ length: 5 }, () => new THREE.Vector4()) }, };
    const scene = (this.scene = new THREE.Scene());
    const disc = (this.disc = new THREE.Group());
    scene.add(disc);
    // far stars
    {
      const rnd = rng(3), n = 260, p = [], gl = [], z = [], c = [];
      for (let i = 0; i < n; i++) { const y = rnd() * 2 - 1, a = rnd() * TAU, s = Math.sqrt(1 - y * y), r = 260; p.push(r * s * Math.cos(a), r * y, r * s * Math.sin(a)); gl.push(Math.floor(rnd() * 40)); z.push(rnd()); c.push(3 + rnd() * 3); }
      const f = z.map(() => 0);
      scene.add(new THREE.Points(geo({ position: [p, 3], aGlyph: [gl, 1], aSeed: [z, 1], aU: [f, 1], aArm: [f.map(() => -1), 1], aD: [f.map(() => 0.9), 1], aCell: [c, 1] }), this.mat(STAR_VS, STAR_FS, { uGain: { value: 0 }, uDot: { value: 0 } })));
    }
    const halo = (w, h, o, col = '#c8f051') => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: col, opacity: o, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
      s.scale.set(w, h, 1); s.userData.o = o; scene.add(s); this.halos.push(s); return s;
    };
    this.halos = [];
    const id = this.idea, few = arms < 4;
    this.at = id === '3' ? 0.33 : id === '5' ? 0.5 : 0.345;
    const O = {
      1: { cell: 2.3, count: few ? 620 : 820, core: 6.6, thick: 0.5, width: few ? 0.7 : 0.42, gap: 0.86, loosely: 0.02 },
      2: { cell: 1.7, count: 5200, core: 5.6, thick: 0.35, width: few ? 0.75 : 0.42, gap: 0.3, loosely: 0.05 },
      3: { cell: 1.9, count: few ? 700 : 900, core: 6.2, thick: 0.6, width: few ? 1.1 : 0.7, gap: 0.5, loosely: 0.1 },
      4: { cell: 1.6, count: 3900, core: 7.5, thick: 0.4, width: few ? 0.7 : 0.42, gap: 0.76 },
      5: { cell: 1.6, count: 3900, core: 7.5, thick: 0.4, width: few ? 0.7 : 0.42, gap: 0.76 },
    }[id];
    const nm = id === '2' ? names(sec.arms, font.map, 0.34, 2.9) : null;
    const [h1, h2] = { 1: [0.14, 0.42], 2: [0.14, 0.42], 3: [0.15, 0.5], 4: [0.2, 0.55], 5: [0.2, 0.55] }[id];
    halo(O.core * 9, O.core * 5, h1); halo(O.core * 3.2, O.core * 1.8, h2, '#e6ff2e');
    const line = { 1: 0.14, 2: 0, 3: 0.34, 4: 0.2, 5: 0.2 }[id];
    if (line) disc.add(new THREE.LineSegments(spines(arms), this.mat(SPINE_VS, SPINE_FS, { uLine: { value: line } })));
    const star = (o, dot, gain = 1) => disc.add(new THREE.Points(stars(arms, o), this.mat(STAR_VS, STAR_FS, { uGain: { value: gain }, uDot: { value: dot } })));
    if ('145'.includes(id)) star(id === '4' ? O : { ...O, hole: sec.arms.map(() => [this.at - (id === '1' ? 0.05 : 0.03), this.at + (id === '1' ? 0.05 : 0.03)]) }, 0);
    else {
      // the code stays in the core; the arms are dust
      star({ ...O, count: 0 }, 0, 1.1);
      const g = stars(arms, { ...O, hole: nm?.hole }), core = Math.round((O.core / (O.cell * 0.265)) ** 2);
      g.setDrawRange(core, 1e6);
      const c = g.attributes.aCell;
      for (let i = 0; i < c.count; i++) c.array[i] *= id === '2' ? 0.21 : 0.17;
      disc.add(new THREE.Points(g, this.mat(STAR_VS, STAR_FS, { uGain: { value: 1.5 }, uDot: { value: 1 } })));
    }
    if (nm) { this.facing = [0, 0, 0, 0, 0]; disc.add(new THREE.Mesh(nm.g, this.mat(TYPE_VS, TYPE_FS, { uFont: { value: font.tex }, uFacing: { value: this.facing } }))); }
    // the categories: a star on each arm, all as far out, so every name stays in the frame
    for (const c of this.el.querySelectorAll('.cat')) c.remove();
    this.cats = sec.arms.map(([name, items], a) => {
      const [x, z] = spiral(a, arms, this.at);
      const c = { a, p: new THREE.Vector3(x, 0, z), w: new THREE.Vector3() };
      if (id === '1' || id === '3' || id === '5') {
        c.el = document.createElement('span'); c.el.className = 'cat'; c.el.textContent = name;
        if (items.length > 1) { const n = document.createElement('small'); n.textContent = items.length; c.el.append(n); }
        this.el.append(c.el);
      }
      if (id === '1' || id === '5') {
        c.dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: '#e6ff2e', transparent: true, depthWrite: false, depthTest: false }));
        c.dot.renderOrder = 5; scene.add(c.dot);
      }
      if (id === '3') {
        const r = 1.9 + 0.3 * (items.length - 1) ** 0.75, N = Math.round(30 * r * r), p = [], gl = [], sd = [], rnd = rng(31 + a);
        for (let i = 0; i < N; i++) { const y = 1 - (2 * (i + 0.5)) / N, q = Math.sqrt(1 - y * y), t = i * 2.39996; p.push(Math.cos(t) * q * r, y * r, Math.sin(t) * q * r); gl.push(Math.floor(rnd() * GLYPHS.length)); sd.push(rnd()); }
        const patch = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: '#07080b', transparent: true, depthWrite: false, depthTest: false }));
        patch.scale.setScalar(r * 2.35); patch.renderOrder = 5;
        const pts = new THREE.Points(geo({ position: [p, 3], aGlyph: [gl, 1], aSeed: [sd, 1] }), this.mat(BALL_VS, STAR_FS, { uCell: { value: 1.35 }, uAlpha: { value: 1 }, uHot: { value: 0 }, uLight: { value: new THREE.Vector3() }, uDot: { value: 0 } }));
        pts.renderOrder = 6;
        c.r = r; c.ball = pts; c.patch = patch; scene.add(patch, pts);
      }
      return c;
    });
    this.size();
  }
  size() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    if (!w || !this.scene) return;
    const d = Math.min(2, devicePixelRatio);
    if (w === this.w && h === this.h && this.worded === this.sec) return;
    this.w = w; this.h = h;
    const range = document.createRange(); range.selectNodeContents(this.el.querySelector('.pt')); this.nameW = this.k ? this.nameW : range.getBoundingClientRect().width;
    this.gl.setPixelRatio(d); this.gl.setSize(w, h, false); this.shared.uRes.value.set(w, h);
    this.worded = this.sec;
  }
  /** Where the camera stands: the same rig as the scene (polar angle, distance, lens, offset). */
  view(q) {
    const { w, h } = this, sm = w < 640, e = travel(q);
    if (this.idea === '4' || this.idea === '5') return { fov: 30, ph: lerp(0.95, 1.24, e), roll: 0.2, px: (sm ? 4.6 : 10.2) * lerp(0.8, 1, e), x: w * (sm ? 0.54 : 0.57), y: h * (sm ? 0.36 : 0.46) };
    const ph = { 1: 1.06, 2: 1.09, 3: 1.13 }[this.idea];
    return { fov: 18, ph: lerp(0.6, ph, e), roll: 0.16, px: (sm ? 6.6 : this.idea === '2' ? 11.6 : 13) * lerp(0.7, 1, e), x: w * (sm ? 0.52 : this.idea === '3' ? 0.63 : 0.68), y: h * (sm ? 0.36 : { 1: 0.49, 2: 0.44, 3: 0.46 }[this.idea]) };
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
    const P = ph + this.lean[1] * 0.12, T = this.lean[0] * 0.12;
    const c = this.cam;
    c.fov = v.fov; c.aspect = w / h;
    c.position.set(Math.sin(T) * r * Math.sin(P), r * Math.cos(P), Math.cos(T) * r * Math.sin(P));
    c.up.set(0, 1, 0); c.lookAt(0, 0, 0); c.rotateZ(v.roll);
    c.setViewOffset(w, h, w / 2 - x, h / 2 - y, w, h);
    c.updateMatrixWorld();
    this.disc.rotation.y = -this.t * SPIN;
    this.disc.updateMatrixWorld();
    S.uTime.value = this.t;
    S.uUnit.value = (h * this.gl.getPixelRatio()) / (2 * tan);
    S.uReveal.value = out(this.q);
    S.uDim.value = 1 - k * 0.35;
    for (const s of this.halos) s.material.opacity = s.userData.o * lerp(0.25, 1, this.q) * (1 - k * 0.8);
    this.point(dt, px, k);
    this.gl.render(this.scene, c);
  }
  /** The arm the pointer is on, and each category's star and name. */
  point(dt, px, k) {
    const { w, h } = this, S = this.shared, id = this.idea, sm = w < 640;
    this.over = -1;
    if (this.ptr && k < 0.1) {
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2((this.ptr[0] / w) * 2 - 1, 1 - (this.ptr[1] / h) * 2), this.cam);
      const p = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
      if (p) {
        p.applyMatrix4(this.disc.matrixWorld.clone().invert());
        const u = (Math.hypot(p.x, p.z) / R - 0.05) / 0.95, n = this.sec.arms.length;
        if (u > 0.12 && u < 1.05) this.over = ((Math.round(((Math.atan2(p.z, p.x) - u * WIND) / TAU) * n) % n) + n) % n;
      }
    }
    const inn = clamp((this.q - 0.55) * 3) * clamp(1 - k * 2.5);
    const core = new THREE.Vector3().applyMatrix4(this.cam.matrixWorldInverse);
    for (const c of this.cats) {
      c.w.copy(c.p).applyMatrix4(this.disc.matrixWorld);
      const f = c.w.z / Math.hypot(c.w.x, c.w.z); // -1 behind the core, 1 in front
      if (this.facing) this.facing[c.a] = f;
      const v = c.w.clone().project(this.cam), x = (v.x * 0.5 + 0.5) * w, y = (0.5 - v.y * 0.5) * h;
      if (c.el && this.ptr && k < 0.1) { const b = c.box; if (b && Math.abs(this.ptr[0] - b[0]) < b[2] / 2 + 8 && Math.abs(this.ptr[1] - b[1]) < 16) this.over = c.a; }
      const d = c.w.distanceTo(this.cam.position), one = (d * this.gl.getPixelRatio()) / S.uUnit.value; // a px, in world units there
      const depth = lerp(0.62, 1, f * 0.5 + 0.5);
      if (c.dot) { c.dot.position.copy(c.w); c.dot.scale.setScalar((sm ? 8 : 11) * one); c.dot.material.opacity = inn * depth; }
      let below = 0;
      if (c.ball) {
        c.ball.position.copy(c.w); c.patch.position.copy(c.w);
        c.patch.material.opacity = inn; c.ball.material.uniforms.uAlpha.value = inn * lerp(0.75, 1, f * 0.5 + 0.5);
        c.ball.material.uniforms.uHot.value = this.sel === c.a ? this.selK : 0;
        c.ball.material.uniforms.uLight.value.copy(core).sub(c.w.clone().applyMatrix4(this.cam.matrixWorldInverse)).normalize().add(new THREE.Vector3(0, 0.15, 0.55)).normalize();
        below = c.r / one;
      }
      if (c.el) {
        const W = c.el.offsetWidth, H = c.el.offsetHeight;
        // 3: the name stands on the far side of its star from the core, so it covers neither
        const o = this.view(1), dx = x - o.x, dy = (y - o.y) * 1.6, dl = Math.hypot(dx, dy) || 1;
        const ly = id !== '3' ? y - 15 - H : y - H / 2 + (dy / dl) * (below + 7 + H / 2);
        let lx = clamp(x - W / 2 + (id === '3' ? (dx / dl) * (below + 9 + W / 2) : 0), 10, w - W - 12);
        // never on the section's name
        const pt = this.el.querySelector('.pt'), free = pt.offsetLeft + this.nameW + 14;
        lx = lerp(lx, Math.max(lx, free), clamp((ly + H - (pt.offsetTop - 34)) / 16));
        c.box = [lx + W / 2, ly + H / 2, W];
        c.el.style.transform = `translate(${lx.toFixed(1)}px, ${clamp(ly, 8, h - H - 8).toFixed(1)}px)`;
        c.el.style.opacity = inn * depth;
        if (id === '5') S.uQuiet.value[c.a].set(lx + W / 2, h - (clamp(ly, 8, h - H - 8) + H / 2), k < 0.4 ? W / 2 + 12 : 0, H / 2 + 9);
      }
    }
    if (this.over > -1) this.sel = this.over;
    for (const c of this.cats) c.el?.classList.toggle('on', c.a === this.over);
    this.selK += ((this.over > -1 ? 1 : 0) - this.selK) * (1 - 0.002 ** dt);
    S.uSel.value = this.sel; S.uSelK.value = this.selK;
    const tag = id === '4' && this.over > -1 ? this.sec.arms[this.over][0] : '';
    this.tag.classList.toggle('on', !!tag);
    if (tag) { this.tag.textContent = tag; this.tag.style.transform = `translate(${Math.min(w - this.tag.offsetWidth - 8, this.ptr[0] + 16)}px, ${clamp(this.ptr[1] - 28, 6, h - 30)}px)`; }
  }
  replay() { if (!still) { this.body.scrollTop = 0; this.q = 0; this.t0 = performance.now(); } }
}

// ------------------------------------------------------------------ page
(async () => {
const main = document.getElementById('props');
main.innerHTML = Object.entries(IDEAS).map(([id, i]) => `
  <section class="prop" id="n${id}">
    <header><h2><b>${id}</b>${i.name}</h2><p>${i.text}</p></header>
    <div class="win" data-idea="${id}">
      <div class="rbar"><p></p><div class="ract"><span>view full page ↗</span><span>close ✕</span></div></div>
      <div class="head"><canvas aria-hidden="true"></canvas><span class="tag"></span><span class="pm"></span><p class="pk"></p><p class="pt"></p></div>
      <div class="rbody" tabindex="0" aria-label="Texto de la ventana"></div>
    </div>
    <dl class="facts">${i.facts.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
  </section>`).join('');

await Promise.all(['500 20px "JetBrains Mono"', '600 20px "JetBrains Mono"', '600 condensed 20px "Instrument Sans"', '700 20px "Instrument Sans"'].map((f) => document.fonts.load(f)));
atlas = canvasTex(glyphCanvas()); glow = canvasTex(glowCanvas());
{ const [c, x] = makeCanvas(128); x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 64, 58, 0, TAU); x.fill(); dotTex = canvasTex(c); }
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
