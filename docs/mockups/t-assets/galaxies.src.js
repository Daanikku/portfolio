import * as THREE from 'three';
(async () => {

// ------------------------------------------------------------------ data (the site's own)
const S = {
  about: { name: 'Sobre mí', p: 'Quién soy, cómo trabajo y hacia dónde voy.', arms: [['mi perfil', ['mi perfil']], ['mi enfoque', ['mi enfoque']], ['objetivos', ['objetivos profesionales']]] },
  experience: { name: 'Experiencia', p: 'Trabajo, formación y certificaciones.', cats: true, arms: [['experiencia laboral', ['Home Power Colombia']], ['formación académica', ['Ingeniería de Sistemas']], ['certificaciones', ['Google AI Essentials', 'Inglés B1', 'Cloud Foundations']]] },
  projects: { name: 'Proyectos', p: 'Cinco proyectos, cada uno con su caso.', arms: [['ml', ['crispness-model']], ['agents', ['agent-harness']], ['games', ['snake-pixelart']], ['desktop', ['heim']], ['web', ['portfolio']]] },
  stack: { name: 'Habilidades', p: 'Lo que uso, agrupado por área.', cats: true, arms: [['inteligencia artificial', ['llms', 'agents', 'mcp', 'rag']], ['machine learning', ['scikit-learn', 'pandas', 'numpy', 'matplotlib']], ['backend', ['nestjs', 'odoo']], ['lenguajes', ['python', 'typescript', 'c#']], ['herramientas', ['git', 'aws', 'linux', 'unity', 'pygame', 'shell']]] },
  contact: { name: 'Contacto', p: 'Abierto a roles junior de ingeniería de software e IA. La respuesta más rápida llega por correo.', arms: [['directo', ['email', 'cv']], ['perfiles', ['github', 'linkedin']]] },
};
// What each section's arms are written with in C (generic snippets, one per arm).
const CODE = {
  about: ['class Daniel(Engineer): focus = ["agents", "architecture"] def learn(self, x): return self.apply(x) ', 'while True: idea = think() proto = build(idea) if test(proto): ship(proto) else: learn(proto) ', 'goal = { role: "software + ai", next: "agents in production" } await grow(goal) '],
  experience: ['git log --oneline feat: api de pedidos fix: sincronizar inventario refactor: modulo odoo merge main ', 'SELECT materia, nota FROM semestre WHERE carrera = "ing. de sistemas" ORDER BY periodo; ', 'assert cert.verify("aws") == True assert cert.verify("google") == True assert english >= "B1" '],
  projects: ['X = poly.fit_transform(temp) model = Ridge().fit(X, dB) score = cross_val_score(model, X, dB) ', 'for call in agent.plan(task): if policy.allows(call): trace.log(await run(call)) else: deny(call) ', 'def move(snake, dir): head = snake[0] + dir if head == food: grow() elif head in snake: over() ', 'stow -t ~ i3 polybar zsh nvim && ./install.sh --layer laptop && vm test --snapshot clean ', 'const scene = new THREE.Scene() galaxies.map((g) => scene.add(g)) requestAnimationFrame(frame) '],
  stack: ['prompt -> llm.generate(tools=[search, sql]) -> mcp.call() -> rag.retrieve(k=8) -> answer ', 'df = pd.read_csv(f) X = np.array(df) clf = RandomForest().fit(X, y) plt.plot(clf.loss) ', '@Controller("orders") export class Orders { @Get(":id") find(id) { return this.db.get(id) } } ', 'type Fn<T> = (x: T) => Promise<T>; def fib(n): return n if n < 2 else fib(n-1) + fib(n-2) ', 'git rebase main && aws s3 sync dist s3://site && chmod +x run.sh && ./run.sh | grep ok '],
  contact: ['HELO daniel MAIL FROM:<you> RCPT TO:<daniel> DATA Subject: hola 250 OK message queued ', 'GET /in/daniel HTTP/2 200 OK git clone github.com/daniel follow --user daniel 101 upgrade '],
};
const V = { '0': 'actual', A: 'A espiral', B: 'B horizonte', C: 'C código', D: 'D formas' };
const GLYPHS = ['{}','=>','fn','λ','//','#','::','0x','()','[]','<>','&&','||','!=','==','++','->','$','@','%','*','/*','*/','</>',';','?.','??','...','~','|>','1','0','def','let','if','∑','Δ','∂','π','→'];
const DOT = 63;            // an empty atlas cell means a soft dot
const R = 40, TAU = Math.PI * 2, WIND = 4.4, R0 = .13;

// ------------------------------------------------------------------ state
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const [hv, hs, hp] = location.hash.slice(1).split('-');
const st = { v: V[hv] ? hv : 'C', s: S[hs] ? hs : 'projects', p: hp === 'espectro' ? 'espectro' : 'lima', f: 'libre', g: 'on', cat: -1 };

// ------------------------------------------------------------------ renderer
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
const DPR = Math.min(devicePixelRatio, 2);
renderer.setPixelRatio(DPR);
renderer.setClearColor('#07080b', 1);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 1, .1, 3000);
await document.fonts.load('500 58px "JetBrains Mono"');
await document.fonts.load('600 40px "Instrument Sans"');

function atlasOf(list, cols, cw, ch, font) {
  const c = document.createElement('canvas');
  c.width = cols * cw; c.height = Math.ceil(list.length / cols) * ch;
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  list.forEach((g, i) => { x.font = font(g); x.fillText(g, (i % cols + .5) * cw, (Math.floor(i / cols) + .5) * ch + 2); });
  const t = new THREE.CanvasTexture(c);
  t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8;
  return t;
}
const atlas = atlasOf([...GLYPHS, ...Array(24).fill('')], 8, 128, 128, (g) => `600 ${g.length > 2 ? 48 : 72}px "JetBrains Mono"`);
const ASCII = Array.from({ length: 96 }, (_, i) => String.fromCharCode(32 + i));
const ascii = atlasOf(ASCII, 16, 64, 128, () => '600 96px "JetBrains Mono"');

const MAXC = 16;
const sh = {
  uTime: { value: 0 }, uPx: { value: DPR }, uAtlas: { value: atlas }, uAscii: { value: ascii },
  uRes: { value: new THREE.Vector2() }, uReveal: { value: 0 }, uGuard: { value: 1 },
  uClear: { value: Array.from({ length: MAXC }, () => new THREE.Vector4(-999, -999, 1, 1)) },
  uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() },
  uAcc: { value: new THREE.Color('#c8f051') }, uHot: { value: -1 }, uHotK: { value: 0 },
};
const PAL = {
  lima: ['#f6ffd8', '#d6dfeb', '#8b98aa'],
  espectro: ['#ffd49a', '#f3f1ec', '#6fc3ee'],
};

// Every selectable owns an ellipse of quiet sky: stars slide off it, so they frame the chip
// instead of crossing it. The same field dims whatever is left near it.
const GUARD = `
  uniform vec4 uClear[${MAXC}]; uniform vec2 uRes; uniform float uGuard, uPx;
  vec2 part(vec2 px, out float quiet){
    quiet = 1.;
    if (uGuard < .5) return px;
    for (int i = 0; i < ${MAXC}; i++) {
      vec4 c = uClear[i];
      if (c.x < -900.) continue;
      vec2 q = (px - c.xy) / abs(c.zw); float l = length(q) + 1e-4;
      // a name inside a black hole only needs the dark: nothing is pushed, so its ring stays round
      if (c.z < 0.) { quiet *= smoothstep(.86, 1., l); continue; }
      if (l < 1.7) { float m = 1. + .7 * pow(l / 1.7, 1.8); px = c.xy + q * (m / l) * c.zw; quiet = min(quiet, mix(.4, 1., smoothstep(1., 1.6, m))); }
    }
    return px;
  }`;

// ------------------------------------------------------------------ stars
const STAR_VS = `
  attribute vec4 aOrb;   // inner radius, outer radius, angle, wind
  attribute vec4 aRun;   // place along the arm, flow, spin, phase
  attribute vec3 aJit; attribute vec4 aLook; // glyph, size, temperature, arm
  uniform float uTime, uReveal, uLens, uHot, uHotK, uDop, uOld;
  varying float vA, vG, vT, vHot;
  ${GUARD}
  void main(){
    float u = aRun.x, env = 1.;
    if (aRun.y != 0.) { u = fract(u + uTime * aRun.y); env = smoothstep(0., .08, u) * smoothstep(1., .88, u); }
    float r = mix(aOrb.x, aOrb.y, u);
    float th = aOrb.z + (aOrb.w == 0. ? 0. : aOrb.w * log(r / aOrb.x) / log(aOrb.y / aOrb.x)) + uTime * aRun.z;
    if (uOld > .5) th = aOrb.z + u * 2.9 + uTime * .06 * (1.5 - u);
    float c = cos(th), s = sin(th);
    vec3 p = vec3(c * (r + aJit.x) - s * aJit.z, aJit.y, s * (r + aJit.x) + c * aJit.z);
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    vec4 o = modelViewMatrix * vec4(0., 0., 0., 1.);
    float boost = 1.;
    if (uLens > 0.) {
      // the hole bends what is behind it: the far side of the disc rises over the shadow
      vec3 q = mv.xyz - o.xyz; float back = max(0., -q.z), b = length(q.xy) + 1e-3;
      float two = step(3., aLook.w), root = sqrt(b * b + 4. * uLens * back);
      float b2 = .5 * (b + (two > .5 ? -root : root));
      if (two > .5) boost = smoothstep(2., 8., back) * .8;
      mv.xy = o.xy + q.xy / b * b2;
      vec3 vel = mat3(modelViewMatrix) * vec3(-s, 0., c);
      boost *= mix(1., clamp(pow(1. + .62 * vel.z, 2.6), .22, 3.), uDop);
    }
    gl_Position = projectionMatrix * mv;
    float quiet = 1.;
    vec2 px = (gl_Position.xy / gl_Position.w * .5 + .5) * uRes;
    px = part(px, quiet);
    gl_Position.xy = (px / uRes * 2. - 1.) * gl_Position.w;
    float dist = max(-mv.z, .1);
    float on = 1. - step(.5, abs(aLook.w - uHot));
    float tw = .78 + .22 * sin(uTime * 1.4 + aRun.w);
    float rev = smoothstep(uReveal * 1.25, uReveal * 1.25 - .2, length(p) / 60.);
    gl_PointSize = min(aLook.y * uRes.y / (dist * .9326), 84. * uPx) * mix(1., 1. + on * .25, uHotK);
    vA = env * tw * quiet * rev * boost * mix(1., mix(.35, 1.5, on), uHotK);
    vA *= clamp(1.35 - dist / 420., .3, 1.);
    // a hair under a pixel wide, a glyph would shimmer: fade it instead
    vA *= smoothstep(1.5, 6., gl_PointSize) * mix(.62, 1.15, smoothstep(.9, 2.4, aLook.y));
    vG = aLook.x; vT = aLook.z; vHot = on * uHotK;
  }`;
const STAR_FS = `
  uniform sampler2D uAtlas; uniform vec3 uC0, uC1, uC2, uAcc; uniform float uGain;
  varying float vA, vG, vT, vHot;
  void main(){
    float a;
    if (vG > 62.5) { float d = smoothstep(.5, 0., length(gl_PointCoord - .5)); a = d * d; }
    else { float c = mod(vG, 8.), r = floor(vG / 8.); a = texture2D(uAtlas, vec2((c + gl_PointCoord.x) / 8., 1. - (r + gl_PointCoord.y) / 8.), -.6).a; }
    a *= vA * uGain;
    if (a < .012) discard;
    vec3 col = vT > 1.5 ? uAcc : vT < .5 ? mix(uC0, uC1, vT * 2.) : mix(uC1, uC2, vT * 2. - 1.);
    col = mix(col, uAcc, vHot * .7);
    gl_FragColor = vec4(col * min(a, 1.15), 1.);
  }`;

const rng = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const small = innerWidth < 768;
const K = small ? .35 : 1;
/** Collects stars, then becomes one THREE.Points. */
class Stars {
  constructor(seed) { this.r = rng(seed); this.orb = []; this.run = []; this.jit = []; this.look = []; }
  g() { const r = this.r; return (r() + r() + r() - 1.5) / 1.5; }
  add(o) { this.orb.push(o.r0, o.r1, o.th, o.wind ?? 0); this.run.push(o.u ?? 0, o.flow ?? 0, o.w ?? 0, this.r() * TAU); this.jit.push(...(o.j ?? [0, 0, 0])); this.look.push(o.glyph ?? this.glyph(), o.size, o.t, o.arm ?? -9); }
  glyph() { return Math.floor(this.r() * GLYPHS.length); }
  /** Mostly fine grain, some legible glyphs, a few big ones. */
  size() { const k = this.r(); return k < .74 ? .75 + this.r() * .55 : k < .965 ? 1.5 + this.r() * 1.1 : 3 + this.r() * 2.2; }
  arms({ n, arms, R1 = R, wind = WIND, w = .035, spread = .17, flow = -.006, r0 = R0, thick = .5, lime = .1, phase = 0, base = 0 }) {
    const r = this.r;
    for (let i = 0; i < n * K; i++) {
      const a = i % arms, u = r() ** .85, rr = R1 * (r0 + (1 - r0) * u);
      const tight = r() < .5 ? .5 : 1.25;
      const size = this.size();
      this.add({ r0: R1 * r0, r1: R1, th: phase + a * TAU / arms, wind, u, flow, w, arm: base + a, size,
        j: [this.g() * R1 * spread * (.35 + u) * tight, this.g() * thick * (1.6 - u), this.g() * R1 * spread * (.35 + u) * tight],
        t: r() < lime ? 2 : Math.min(1, rr / R1 * 1.05 + this.g() * .16) });
    }
  }
  /** The bulge: a squashed ball, so the core has a body and not just a centre. */
  bulge({ n, R1, flat = .6, w = .05 }) {
    for (let i = 0; i < n * K; i++) {
      const d = this.r() ** 1.7 * R1;
      this.add({ r0: Math.max(.2, d), r1: Math.max(.2, d) + .01, th: this.r() * TAU, w, size: .6 + this.r() * 1, t: Math.min(.5, d / R1 * .5),
        j: [0, this.g() * R1 * flat * (1 - d / R1 * .6), 0] });
    }
  }
  /** Loose light around the disc. */
  halo({ n, R1 = R * 1.5, thick = 9 }) {
    for (let i = 0; i < n * K; i++) {
      const d = (.3 + this.r() * .7) * R1, dot = this.r() < .6;
      this.add({ r0: d, r1: d + .01, th: this.r() * TAU, w: .02, t: .8, glyph: dot ? DOT : undefined, size: dot ? .35 + this.r() * .3 : .8 + this.r() * .5, j: [0, this.g() * thick, 0] });
    }
  }
  ring({ n, r, width, thick = .3, w = .04, t = .5, arm, lime = .06, big = true }) {
    for (let i = 0; i < n * K; i++) {
      const d = r + this.g() * width;
      this.add({ r0: d, r1: d + .01, th: this.r() * TAU, w, arm, size: big ? this.size() : .8 + this.r() * .5, t: this.r() < lime ? 2 : Math.min(1, Math.max(0, t + this.g() * .2)), j: [0, this.g() * thick, 0] });
    }
  }
  points({ gain = 1, lens = 0, dop = 0, old = 0 } = {}) {
    const g = new THREE.BufferGeometry();
    const f = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    f('position', new Float32Array(this.orb.length / 4 * 3), 3);
    f('aOrb', this.orb, 4); f('aRun', this.run, 4); f('aJit', this.jit, 3); f('aLook', this.look, 4);
    const m = new THREE.ShaderMaterial({ uniforms: { ...sh, uGain: { value: gain }, uLens: { value: lens }, uDop: { value: dop }, uOld: { value: old } }, vertexShader: STAR_VS, fragmentShader: STAR_FS, transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    const p = new THREE.Points(g, m); p.frustumCulled = false; count += this.orb.length / 4;
    return p;
  }
}
let count = 0;

// ------------------------------------------------------------------ gas: light under the glyphs
const GAS_VS = `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const GAS_FS = `
  uniform float uTime, uArms, uR1, uW, uWind, uAmt, uReveal; uniform vec3 uC0, uC1, uC2; varying vec2 vP;
  uniform vec4 uClear[${MAXC}]; uniform float uGuard;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * n(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
  void main(){
    float r = length(vP) / uR1; if (r > 1.25) discard;
    float th = atan(vP.y, vP.x) - uTime * uW, c = cos(uTime * uW), s = sin(uTime * uW);
    vec2 q = mat2(c, -s, s, c) * vP / uR1;
    float ph = uArms * (th - uWind * log(max(r, .02) / ${R0}) / log(1. / ${R0}));
    float cloud = fbm(q * 5. + fbm(q * 9.) * 1.2);
    float arm = pow(.5 + .5 * cos(ph + (cloud - .5) * 1.6), 2.2);
    float lane = 1. - .75 * smoothstep(.55, 1., .5 + .5 * cos(ph + 1.15 + (cloud - .5)));
    float body = exp(-r * 2.6) * (.25 + arm * 1.5) * lane * (.45 + cloud * 1.1);
    float core = exp(-r * r * 38.) * .9;
    float a = (body * 1.5 * smoothstep(1.2, .5, r) + core) * uAmt * smoothstep(uReveal * 1.6, uReveal * 1.6 - .3, r);
    if (uGuard > .5) for (int i = 0; i < ${MAXC}; i++) { if (uClear[i].x < -900.) continue; a *= smoothstep(.55, 1.7, length((gl_FragCoord.xy - uClear[i].xy) / uClear[i].zw)); }
    gl_FragColor = vec4(mix(mix(uC0, uC1, smoothstep(0., .3, r)), uC2, smoothstep(.25, .8, r)), a);
  }`;
function gas(arms, R1 = R, amt = .34, w = .035, wind = WIND) {
  const m = new THREE.ShaderMaterial({ uniforms: { ...sh, uArms: { value: arms }, uR1: { value: R1 }, uW: { value: w }, uWind: { value: wind }, uAmt: { value: amt } }, vertexShader: GAS_VS, fragmentShader: GAS_FS, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(R1 * 2.5, R1 * 2.5), m);
  o.rotation.x = Math.PI / 2;
  return o;
}

// ------------------------------------------------------------------ C: arms written in code
const TEXT_VS = `varying vec2 vUv; varying float vR; attribute float aR; void main(){ vUv = uv; vR = aR; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const TEXT_FS = `
  uniform sampler2D uAscii, uText; uniform vec2 uGrid; uniform float uTime, uReveal, uGuard, uHot, uHotK, uArms, uPer;
  uniform vec3 uC0, uC1, uC2, uAcc; uniform vec4 uClear[${MAXC}];
  varying vec2 vUv; varying float vR;
  void main(){
    float lane = floor(vUv.y), dir = 1.;
    float x = vUv.x * uGrid.x + uTime * (1.1 + .5 * fract(lane * .37));
    vec2 cell = vec2(floor(x), vUv.y), f = vec2(fract(x), fract(vUv.y));
    vec4 d = texture2D(uText, (vec2(mod(cell.x, uGrid.x), lane) + .5) / uGrid);
    float ch = floor(d.r * 255. + .5), k = d.g * 255.;
    vec2 at = vec2(mod(ch, 16.), floor(ch / 16.));
    vec2 uvA = vec2((at.x + f.x) / 16., 1. - (at.y + f.y) / 6.);
    vec2 dx = vec2(dFdx(x) / 16., -dFdx(vUv.y) / 6.), dy = vec2(dFdy(x) / 16., -dFdy(vUv.y) / 6.);
    float a = textureGrad(uAscii, uvA, dx * .75, dy * .75).a;
    float arm = floor(lane / uPer), mid = abs((mod(lane, uPer) + .5) / uPer - .5) * 2.;
    float lit = mix(1.9, .07, smoothstep(.25, .95, mid));
    float on = 1. - step(.5, abs(arm - uHot));
    lit *= mix(1., mix(.3, 1.6, on), uHotK);
    vec3 col = k > 1.5 ? uAcc : k > .5 ? mix(uC0, uC1, .3) : mix(uC1, uC2, smoothstep(.2, .9, vR));
    if (k > 1.5) lit *= 1.1;
    a *= lit * smoothstep(0., .1, vR) * smoothstep(1., .82, vR) * smoothstep(uReveal * 1.3, uReveal * 1.3 - .2, vR);
    if (uGuard > .5) for (int i = 0; i < ${MAXC}; i++) { if (uClear[i].x < -900.) continue; a *= mix(.05, 1., smoothstep(.95, 1.6, length((gl_FragCoord.xy - uClear[i].xy) / uClear[i].zw))); }
    if (a < .01) discard;
    gl_FragColor = vec4(col, a);
  }`;
const KEY = /^(def|class|return|if|else|elif|for|in|while|await|const|new|type|export|assert|SELECT|FROM|WHERE|ORDER|BY|GET|HELO|MAIL|DATA|RCPT|OK|git|stow|aws|function|True)$/;
function codeArms(texts, arms) {
  const per = Math.max(6, Math.round(44 / arms)), lanes = per * arms, d = TAU / lanes;
  const b = Math.log(1 / R0) / WIND, cols = Math.round((1 + b * b) / (b * d) / .5 * WIND);
  const data = new Uint8Array(cols * lanes * 4);
  for (let l = 0; l < lanes; l++) {
    const src = texts[Math.floor(l / per) % texts.length], words = src.trim().split(/(\s+)/);
    const chars = [], kind = [];
    let i = (l * 7) % words.length;
    while (chars.length < cols) { const w = words[i++ % words.length]; const k = KEY.test(w) ? 2 : /["'<\d]/.test(w) ? 1 : 0; for (const c of w + (i % words.length === 0 ? ' ' : '')) { chars.push(c); kind.push(k); } }
    for (let c = 0; c < cols; c++) { const o = (l * cols + c) * 4; data[o] = Math.max(0, Math.min(95, chars[c].charCodeAt(0) - 32)); data[o + 1] = kind[c]; data[o + 3] = 255; }
  }
  const tex = new THREE.DataTexture(data, cols, lanes); tex.needsUpdate = true;
  const pos = [], uv = [], rad = [], idx = [], N = 160;
  for (let l = 0; l < lanes; l++) for (let i = 0; i <= N; i++) for (const e of [0, 1]) {
    // lane l belongs to arm floor(l / per), whose centre line is the arm's own angle
    // the outer edge steps back along its curve, so the letters stand square to the line
    const t = i / N, q = t * WIND - (e * d) / (1 + b * b), r = R * R0 * Math.exp(b * q), th = (l + e - per / 2) * d + q;
    pos.push(Math.cos(th) * r * 1.06, 0, Math.sin(th) * r * 1.06); uv.push(1 - t, l + (e ? .001 : .999)); rad.push(r / R);
  }
  for (let l = 0; l < lanes; l++) for (let i = 0; i < N; i++) { const a = (l * (N + 1) + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aR', new THREE.Float32BufferAttribute(rad, 1)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({ uniforms: { ...sh, uText: { value: tex }, uGrid: { value: new THREE.Vector2(cols, lanes) }, uArms: { value: arms }, uPer: { value: per } }, vertexShader: TEXT_VS, fragmentShader: TEXT_FS, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; count += cols * lanes;
  return o;
}

// ------------------------------------------------------------------ a galaxy = parts + place(arm, u)
const SPIN = .035;
const onArm = (a, arms, u, t, R1 = R, wind = WIND, w = SPIN, phase = 0) => {
  const r = R1 * (R0 + (1 - R0) * u), th = phase + a * TAU / arms + wind * Math.log(r / (R1 * R0)) / Math.log(1 / R0) + t * w;
  return new THREE.Vector3(Math.cos(th) * r, 0, Math.sin(th) * r);
};
/** A nest of lime glyphs round a system, so its star is the brightest place on the arm. */
function nest(st, arms, a, u, { R1 = R, wind = WIND, phase = 0, n = 90, w = SPIN, base = 0 } = {}) {
  const r = R1 * (R0 + (1 - R0) * u);
  const th = phase + a * TAU / arms + wind * Math.log(r / (R1 * R0)) / Math.log(1 / R0);
  for (let i = 0; i < n * K; i++) st.add({ r0: r, r1: r + .01, th, w, arm: base + a, size: st.r() < .8 ? .8 + st.r() * .8 : 1.8 + st.r() * 1.6, t: st.r() < .55 ? 2 : .2, j: [st.g() * 5, st.g() * 1.2, st.g() * 7] });
}
const group = (...o) => { const g = new THREE.Group(); g.add(...o.filter(Boolean)); return g; };

function spiralGalaxy(sec, arms, seeds, wind = WIND) {
  const n = Math.max(2, arms), s = new Stars(41);
  s.arms({ n: 11000, arms: n, wind });
  // faint spurs between the arms
  s.arms({ n: 2600, arms: n * 2, wind, spread: .06, lime: .02, phase: TAU / n / 4 });
  s.bulge({ n: 2600, R1: 9 }); s.halo({ n: 1500 });
  for (const [a, u] of seeds) nest(s, n, a, u, { wind });
  return { g: group(gas(n, R, .7, SPIN, wind), s.points({ gain: 1.6 })), place: (a, u, t) => onArm(a, n, u, t, R, wind) };
}

const BUILD = {
  // Today's: 1400 glyphs on arms that shear: straight after some 48 s, then wound the other way.
  '0': (sec, arms) => {
    const s = new Stars(44), n = Math.max(1, arms);
    for (let j = 0; j < 1400 * K; j++) {
      const core = j < 196, code = s.r() < .58, u = core ? s.r() * .12 : s.r() ** .8;
      s.add({ r0: R * .05, r1: R, th: (j % n) * TAU / n, u, size: code ? 1.1 + s.r() * .7 : .5 + s.r() * .5, glyph: code ? undefined : DOT, t: s.r() < .2 && code ? 2 : .55,
        j: [s.g() * (core ? 3 : 1) * R * (.03 + .13 * u), s.g() * R * .07 * (1 - .85 * u), s.g() * (core ? 3 : 1) * R * (.03 + .13 * u)] });
    }
    return { g: group(s.points({ gain: 1.5, old: 1 })), ph: 1.02, place: (a, u, t) => { const th = a * TAU / n + u * 2.9 + t * .06 * (1.5 - u), r = R * (.05 + .95 * u); return new THREE.Vector3(Math.cos(th) * r, 0, Math.sin(th) * r); } };
  },
  A: (sec, arms, seeds) => ({ ...spiralGalaxy(sec, arms, seeds), ph: .98 }),

  // A black hole: the section's name is what is inside it.
  B: (sec, arms) => {
    const s = new Stars(52), LENS = 6.5, w = (r) => 1.5 / Math.sqrt(r) / 4;
    for (let i = 0; i < 17000 * K; i++) {
      const u = s.r() ** 1.5, r = 13.5 + u * 29, band = .5 + .5 * Math.sin(r * 1.9 + Math.sin(r * .7) * 2);
      if (s.r() > .3 + band * .8) continue;
      s.add({ r0: r, r1: r + .01, th: s.r() * TAU, w: w(r), arm: s.r() < .16 ? 3 : -9, size: u < .3 ? .7 + s.r() * .8 : s.size(), t: s.r() < .07 ? 2 : Math.min(1, u * 1.15), j: [0, s.g() * .5 * (1 + u), 0] });
    }
    s.halo({ n: 1200, R1: 62, thick: 7 });
    const disc = s.points({ gain: 1.45, lens: LENS, dop: 1 });
    // the photon ring always faces the camera
    const p = new Stars(9);
    for (let i = 0; i < 1500 * K; i++) { const r = 10.6 + Math.abs(p.g()) * .55; p.add({ r0: r, r1: r + .01, th: p.r() * TAU, w: .12, size: .7 + p.r() * .5, t: p.r() < .25 ? 2 : 0, j: [0, 0, 0] }); }
    const ring = p.points({ gain: 1.2 }), face = group(ring); ring.rotation.x = Math.PI / 2;
    // two jets of binary
    const jets = [1, -1].map((dir) => {
      const j = new Stars(20 + dir);
      for (let i = 0; i < 1100 * K; i++) { const wide = .012 + .05 * j.r(); j.add({ r0: 9, r1: 50, th: 0, u: j.r(), flow: .05 + j.r() * .05, glyph: j.r() < .5 ? 30 : 31, size: .8 + j.r() * 1.3, t: j.r() < .3 ? 2 : .5, j: [0, j.g() * (1 + wide * 40), j.g() * (1 + wide * 40)] }); }
      const o = j.points({ gain: .8 }); o.rotation.z = dir * Math.PI / 2; return o;
    });
    const bend = (v, c) => { const q = v.clone().applyMatrix4(c.matrixWorldInverse), o = new THREE.Vector3().applyMatrix4(c.matrixWorldInverse); const d = q.clone().sub(o), b = Math.hypot(d.x, d.y) + 1e-3, k = .5 * (b + Math.sqrt(b * b + 4 * LENS * Math.max(0, -d.z))) / b; q.x = o.x + d.x * k; q.y = o.y + d.y * k; return q.applyMatrix4(c.matrixWorld); };
    const n = Math.max(1, arms);
    return { g: group(disc, face, ...jets), face, ph: 1.27, r: 100,
      place: (a, u, t) => { const r = 21 + ((a + .5) / n) * 15 + (u - .5) * 6, th = a * 2.4 + u * 3.1 + t * .05; return bend(new THREE.Vector3(Math.cos(th) * r, 0, Math.sin(th) * r), camera); } };
  },

  // The arms are lines of code, set along the spiral.
  C: (sec, arms) => {
    const n = Math.max(2, arms), s = new Stars(63);
    s.halo({ n: 1300 }); s.bulge({ n: 1500, R1: 7, flat: .5 });
    const t = codeArms(CODE[sec], n), spin = group(t);
    return { g: group(gas(n, R, .4), spin, s.points({ gain: 1 })), spin, ph: .86, place: (a, u, tt) => onArm(a, n, u, tt) };
  },

  // One shape per section.
  D: (sec, arms, seeds) => {
    if (sec === 'projects') return { ...spiralGalaxy(sec, arms, seeds), ph: .98 };
    if (sec === 'about') {
      // a single arm that winds out of the core, like an @
      const s = new Stars(71), wind = 13.5;
      s.arms({ n: 15000, arms: 1, wind, spread: .045, flow: -.004, lime: .09 }); s.bulge({ n: 2200, R1: 7 }); s.halo({ n: 1300 });
      const at = [.42, .66, .9];
      at.forEach((u) => nest(s, 1, 0, u, { wind }));
      return { g: group(gas(1, R, .5, SPIN, wind), s.points({ gain: 1.6 })), ph: .9, place: (a, u, t) => onArm(0, 1, at[a], t, R, wind) };
    }
    if (sec === 'experience') {
      // years as orbits: one inclined ring per kind of experience
      const rings = [[17, .30, .1], [27, -.24, 1.4], [38, .16, 2.7]], s = new Stars(82);
      s.bulge({ n: 2400, R1: 8 }); s.halo({ n: 1300 });
      const parts = rings.map(([r, tilt, ph], i) => {
        const k = new Stars(90 + i);
        k.ring({ n: 3600 + i * 1300, r, width: 1.7, arm: i, t: .2 + i * .3 }); k.ring({ n: 700, r: r + 3.6, width: .25, arm: i, t: .7, big: false }); k.ring({ n: 700, r: r - 3.4, width: .25, arm: i, t: .4, big: false });
        const o = k.points({ gain: 1.6 }); o.rotation.set(tilt, ph, tilt * .6); o.updateMatrixWorld(); return o;
      });
      return { g: group(gas(3, 24, .45, SPIN, .5), s.points({ gain: 1.1 }), ...parts), ph: 1.0,
        place: (a, u, t) => { const [r] = rings[a], th = .9 + a * 2.2 + (u - .5) * 3.4 + t * .04; return new THREE.Vector3(Math.cos(th) * r, 0, Math.sin(th) * r).applyMatrix4(parts[a].matrixWorld); } };
    }
    if (sec === 'stack') {
      // a stack, literally: one disc per area, with a column of data through them
      const n = arms, gap = 13, parts = Array.from({ length: n }, (_, i) => {
        const k = new Stars(100 + i), R1 = [25, 31, 34, 31, 25][i] ?? 30;
        k.arms({ n: 2900, arms: 3, R1, wind: 3, spread: .13, base: 0, thick: .25, lime: .08, phase: i });
        k.ring({ n: 1100, r: R1, width: .5, big: false, t: .75, lime: .12 });
        for (let q = 3; q < k.look.length; q += 4) k.look[q] = i;
        const o = k.points({ gain: 1.5 }); o.position.y = ((n - 1) / 2 - i) * gap; o.userData.R1 = R1; return o;
      });
      const c = new Stars(120);
      for (let i = 0; i < 1500 * K; i++) c.add({ r0: 2, r1: 68, th: 0, u: c.r(), flow: .04 + c.r() * .04, glyph: c.r() < .5 ? 30 : 31, size: .9 + c.r(), t: c.r() < .35 ? 2 : .3, j: [0, c.g() * 2.4, c.g() * 2.4] });
      const col = c.points({ gain: .8 }); col.rotation.z = Math.PI / 2; col.position.y = -34;
      const h = new Stars(121); h.halo({ n: 1000, thick: 26 });
      return { g: group(...parts, col, h.points()), ph: 1.3, r: 104,
        place: (a, u, t) => { const o = parts[a], th = a * 2.5 + .6 + (u - .55) * 4.4 + t * .03, r = o.userData.R1 * .92; return new THREE.Vector3(Math.cos(th) * r, o.position.y, Math.sin(th) * r); } };
    }
    // contact: two galaxies exchanging packets over the name
    const R1 = 19, D = 22, wind = 3.6;
    const parts = [0, 1].map((i) => {
      const k = new Stars(130 + i);
      k.arms({ n: 5200, arms: 2, R1, wind, w: .05, spread: .24, flow: -.008, thick: .4 }); k.bulge({ n: 1500, R1: 5 });
      for (let q = 3; q < k.look.length; q += 4) k.look[q] = i;
      const o = group(gas(2, R1, .7, .05, wind), k.points({ gain: 1.6 }));
      o.position.set(i ? D : -D, 0, i ? 5 : -5); o.rotation.set(i ? .45 : .1, 0, i ? -.35 : .5); o.updateMatrixWorld(); return o;
    });
    // a request arches over the name, the response comes back under it
    const arcs = [1, -1].map((dir) => {
      const k = new Stars(140 + dir);
      for (let i = 0; i < 1100 * K; i++) { const head = k.r() ** 2, line = k.r() < .22; k.add({ r0: 21, r1: 22, th: dir > 0 ? Math.PI : 0, wind: dir > 0 ? -Math.PI : Math.PI, u: line ? k.r() : (Math.floor(k.r() * 6) - head * .55) / 6 + 1, flow: .035, size: line ? .8 : 1 + k.r() * 1.7 * (1 - head), t: line ? .8 : k.r() < .6 ? 2 : .2, j: [k.g() * (line ? .1 : 1.1 * (1.2 - head)), k.g() * (line ? .1 : 1), 0] }); }
      const o = k.points({ gain: 1 }); o.rotation.x = dir * -Math.PI / 2; o.scale.set(1, 1, .72); return o;
    });
    const h = new Stars(150); h.halo({ n: 1600, R1: 62, thick: 12 });
    const sway = group(...parts, ...arcs, h.points());
    return { g: sway, ph: 1.12, th: Math.PI / 2, still: true, r: 100,
      place: (a, u, t) => { const v = onArm(u < .6 ? 0 : 1, 2, .78, t, R1, wind, .05); return v.applyMatrix4(parts[a].matrix); } };
  },
};

// ------------------------------------------------------------------ scene state
const bg = (() => { const s = new Stars(3); for (let i = 0; i < 1100 * K; i++) { const d = 90 + s.r() * 400, dot = s.r() < .5; s.add({ r0: d, r1: d + .01, th: s.r() * TAU, size: dot ? 1.2 + s.r() : 3 + s.r() * 2.5, glyph: dot ? DOT : undefined, t: .8, j: [0, (s.r() - .5) * 700, 0] }); } const p = s.points({ gain: .34 }); p.material.uniforms.uReveal = { value: 9 }; return p; })();
scene.add(bg);
let gal, chips = [], name, stars = 0;
const rig = { th: .6, ph: 1, r: 95, ox: 0, oy: 0, vt: 0, vp: 0 };
let time = 0, born = 0, hot = -1;

const layer = document.getElementById('layer');
function chipList() {
  const s = S[st.s], n = s.arms.length;
  if (s.cats && st.cat < 0) return s.arms.map(([label, it], a) => ({ label, a, u: .58, count: it.length }));
  return s.arms.flatMap(([, it], a) => (s.cats && a !== st.cat ? [] : it.map((label, k) => ({ label, a, u: .2 + ((k + 1) / (it.length + 1)) * .72 }))));
}
function buildChips() {
  layer.replaceChildren();
  name = document.createElement('div'); name.className = 'gcore'; name.textContent = S[st.s].name;
  if (st.cat >= 0) { const c = document.createElement('small'); c.textContent = S[st.s].arms[st.cat][0]; name.append(c); }
  layer.append(name);
  chips = chipList().map((c) => {
    const el = document.createElement('button'); el.className = `sys${c.count ? ' cat' : ''}`; el.type = 'button';
    el.textContent = c.label; if (c.count) { const k = document.createElement('small'); k.textContent = c.count; el.append(k); }
    const arm = st.v === 'D' && st.s === 'about' ? 0 : c.a;
    el.onpointerenter = el.onfocus = () => { hot = arm; }; el.onpointerleave = el.onblur = () => { hot = st.cat; };
    if (c.count > 1) el.onclick = () => { st.cat = c.a; hot = c.a; buildChips(); };
    layer.append(el);
    return { ...c, el, w: el.offsetWidth, h: el.offsetHeight, dy: 0 };
  });
}
function dispose(o) { o.traverse((m) => { m.geometry?.dispose(); m.material?.dispose?.(); }); }
function rebuild(turn = true) {
  if (gal) { scene.remove(gal.g); dispose(gal.g); }
  st.cat = -1; hot = -1; sh.uHotK.value = 0; count = 0;
  const seeds = chipList().map((c) => [c.a, c.u]);
  gal = BUILD[st.v](st.s, S[st.s].arms.length, seeds); stars = count;
  scene.add(gal.g); buildChips();
  if (turn) { time = 0; born = 0; rig.th = gal.th ?? .6; rig.ph = gal.ph; rig.vt = rig.vp = 0; }
  const s = S[st.s];
  document.getElementById('panel').innerHTML = `<button class="back" type="button">← volver al inicio</button><h2>${s.name}</h2><p>${s.p}</p><ul>${s.arms.map(([n, it]) => `<li><span>${n}</span><span>${it.length}</span></li>`).join('')}</ul>`;
  document.querySelector('.back').onclick = () => { if (st.cat >= 0) { st.cat = -1; hot = -1; buildChips(); } };
}
const setPal = () => PAL[st.p].forEach((c, i) => sh[`uC${i}`].value.set(c));

// ------------------------------------------------------------------ mockup controls
const OPT = { v: V, s: Object.fromEntries(Object.entries(S).map(([k, v]) => [k, v.name.toLowerCase()])), p: { lima: 'lima', espectro: 'espectro' }, f: { libre: 'área libre', centro: 'centro' }, g: { on: 'zona limpia', off: 'sin zona' } };
function controls() {
  for (const box of document.querySelectorAll('#tools div')) {
    const k = box.dataset.k;
    box.replaceChildren(...Object.entries(OPT[k]).map(([v, label]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.setAttribute('aria-pressed', st[k] === v); b.onclick = () => pick(k, v); return b; }));
  }
  document.body.classList.toggle('guard', st.g === 'on');
}
function pick(k, v) {
  st[k] = v; controls(); setPal();
  if (k === 'v' || k === 's') rebuild();
  try { history.replaceState(null, '', `#${st.v}-${st.s}-${st.p}`); } catch { /* the app's preview has no address */ }
}
addEventListener('keydown', (e) => { const v = { 0: '0', 1: 'A', 2: 'B', 3: 'C', 4: 'D' }[e.key]; if (v) pick('v', v); if (e.key === 'Escape' && st.cat >= 0) { st.cat = -1; hot = -1; buildChips(); } });

// ------------------------------------------------------------------ frame
let W, H;
function resize() { W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); sh.uRes.value.set(W * DPR, H * DPR); }
addEventListener('resize', resize); resize();
let drag = null;
canvas.onpointerdown = (e) => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); };
canvas.onpointermove = (e) => { if (!drag) return; rig.vt = (e.clientX - drag[0]) * .005; rig.vp = -(e.clientY - drag[1]) * .004; rig.th += rig.vt; rig.ph = Math.min(1.5, Math.max(.25, rig.ph + rig.vp)); drag = [e.clientX, e.clientY]; };
canvas.onpointerup = () => { drag = null; };
canvas.onwheel = (e) => { zoom = Math.min(1.7, Math.max(.55, zoom * (1 + e.deltaY * .001))); };
let zoom = 1;
const tmp = new THREE.Vector3();
const project = (v) => { tmp.copy(v).project(camera); return { x: (tmp.x * .5 + .5) * W, y: (-tmp.y * .5 + .5) * H }; };

/** The site's `separate`: chips give way vertically so none lies on another or on the name. */
function separate(boxes, fixed, gap = 8) {
  const dy = boxes.map(() => 0);
  const hit = (a, ay, b, by) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && ay < by + b.h + gap && by < ay + a.h + gap;
  for (let p = 0; p < 12; p++) for (let i = 0; i < boxes.length; i++) {
    const a = boxes[i];
    for (let j = i + 1; j < boxes.length; j++) { const b = boxes[j], ay = a.y + dy[i], by = b.y + dy[j]; if (!hit(a, ay, b, by)) continue; const up = ay <= by, need = (up ? ay + a.h + gap - by : by + b.h + gap - ay) / 2; dy[i] += up ? -need : need; dy[j] += up ? need : -need; }
    const ay = a.y + dy[i]; if (hit(a, ay, fixed, fixed.y)) dy[i] += ay + a.h / 2 <= fixed.y + fixed.h / 2 ? fixed.y - gap - ay - a.h : fixed.y + fixed.h + gap - ay;
  }
  return dy;
}
let last = performance.now(), acc = 0, frames = 0;
const fps = document.getElementById('fps');
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); acc += now - last; last = now;
  if (++frames === 40) { fps.textContent = `${stars.toLocaleString('es')} símbolos · ${Math.round(40000 / acc)} fps`; frames = acc = 0; }
  if (!reduce) { time += dt; if (!drag) { rig.vt *= .94; rig.vp *= .94; rig.th += rig.vt; if (!gal.still) rig.th += dt * .01; else rig.th += Math.cos(time * .22) * dt * .02; } }
  born = reduce ? 9 : born + dt;
  sh.uTime.value = time; sh.uReveal.value = 1 - (1 - Math.min(1, born / 1.6)) ** 3;
  sh.uGuard.value = st.g === 'on' && st.v !== '0' ? 1 : 0; // today's site has no quiet zones
  sh.uHotK.value += ((hot >= 0 ? 1 : 0) - sh.uHotK.value) * (1 - .002 ** dt); if (hot >= 0) sh.uHot.value = hot;
  const side = W < 768 ? 0 : 440, k = born < .05 ? 1 : 1 - .03 ** dt;
  rig.ox += ((st.f === 'libre' ? side / 2 : 0) - rig.ox) * k;
  rig.oy += ((W < 768 ? H * .2 : 32) - rig.oy) * k;
  const fit = W < 768 ? 1.75 : st.f === 'libre' ? Math.max(1, 900 / (W - side) * (H / 937)) : 1;
  rig.r = (gal.r ?? 95) * zoom * fit * (1 + .5 * (1 - sh.uReveal.value));
  const s = Math.sin(rig.ph);
  camera.position.set(rig.r * s * Math.cos(rig.th), rig.r * Math.cos(rig.ph), rig.r * s * Math.sin(rig.th));
  camera.lookAt(0, 0, 0); camera.setViewOffset(W, H, rig.ox, rig.oy, W, H); camera.updateMatrixWorld();
  if (gal.spin) gal.spin.rotation.y = -time * SPIN;
  if (gal.face) gal.face.quaternion.copy(camera.quaternion);

  // chips: on their star, clear of each other, the name and the panel; each reports its quiet zone
  const c = project(new THREE.Vector3()), nw = name.offsetWidth, nh = name.offsetHeight;
  name.style.transform = `translate(${c.x - nw / 2}px,${c.y - nh / 2}px)`; name.style.opacity = sh.uReveal.value;
  const boxes = chips.map((q) => { const p = project(gal.place(q.a, q.u, time)); return { x: Math.max(12, Math.min(p.x - 15, W - side - q.w - 16)), y: Math.max(70, Math.min(p.y - q.h / 2, H - 64 - q.h - 12)), w: q.w, h: q.h }; });
  const dy = separate(boxes, { x: c.x - nw / 2, y: c.y - nh / 2, w: nw, h: nh });
  const set = (i, x, y, w, h) => sh.uClear.value[i].set(x * DPR, (H - y) * DPR, w * DPR, h * DPR);
  chips.forEach((q, i) => { q.dy += (dy[i] - q.dy) * (born < .1 ? 1 : 1 - .002 ** dt); const b = boxes[i], y = b.y + q.dy; q.el.style.transform = `translate(${b.x}px,${y}px)`; q.el.style.opacity = Math.min(1, Math.max(0, (born - .5 - i * .06) * 3)); set(i, b.x + b.w / 2, y + b.h / 2, b.w / 2 + 20, b.h / 2 + 16); });
  if (st.v === 'B') set(chips.length, c.x, c.y, -10 * H / (.9326 * rig.r), 10 * H / (.9326 * rig.r));
  else set(chips.length, c.x, c.y, nw / 2 + 26, nh / 2 + 24);
  for (let i = chips.length + 1; i < MAXC; i++) sh.uClear.value[i].set(-999, -999, 1, 1);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
controls(); setPal(); rebuild(); requestAnimationFrame(frame);

/** For checking: mean light (0-255) in the 10 px round each chip, and any chip that lies on another, the name or the panel. */
function audit() {
  const gl = renderer.getContext(), out = []; let bad = 0;
  renderer.render(scene, camera);
  const rects = [...layer.children].map((e) => e.getBoundingClientRect());
  chips.forEach((q, i) => {
    const b = rects[i + 1], m = 10, x = Math.max(0, b.x - m), y = Math.max(0, b.y - m), w = Math.round((b.width + 2 * m) * DPR), h = Math.round((b.height + 2 * m) * DPR), px = new Uint8Array(w * h * 4);
    gl.readPixels(Math.round(x * DPR), Math.round((H - y) * DPR) - h, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let sum = 0, n = 0; for (let j = 0; j < h; j++) for (let k = 0; k < w; k++) { const e = m * DPR; if (j >= e && j < h - e && k >= e && k < w - e) continue; const o = (j * w + k) * 4; sum += .2126 * px[o] + .7152 * px[o + 1] + .0722 * px[o + 2]; n++; }
    out.push(sum / n);
    rects.forEach((c, k) => { if (k !== i + 1 && b.x < c.right && c.x < b.right && b.y < c.bottom && c.y < b.bottom) bad++; });
    if (b.right > W - (W < 768 ? 0 : 440) || b.x < 0 || b.y < 50 || b.bottom > H - 60) bad++;
  });
  return { light: out.reduce((a, b) => a + b, 0) / out.length, bad };
}
window.mock = { st, rig, pick, sh, renderer, audit, skip: (s) => { time += s; born = 9; } };
})();
