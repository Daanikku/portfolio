import * as THREE from 'three';
(async () => {
// ------------------------------------------------------------------ data
const S = {
  about: { name: 'Sobre mí', p: 'Quién soy, cómo trabajo y hacia dónde voy.', plain: true, arms: [['mi perfil', ['mi perfil']], ['mi enfoque', ['mi enfoque']], ['objetivos profesionales', ['objetivos profesionales']]] },
  experience: { name: 'Experiencia', p: 'Trabajo, formación y certificaciones.', cats: true, arms: [['experiencia laboral', ['Home Power Colombia']], ['formación académica', ['Ingeniería de Sistemas']], ['certificaciones', ['Google AI Essentials', 'Inglés B1', 'Cloud Foundations']]] },
  projects: { name: 'Proyectos', p: 'Cinco proyectos, cada uno con su caso.', arms: [['ia y ml', ['crispness-model', 'agent-harness']], ['juegos', ['snake-pixelart']], ['herramientas', ['heim', 'portfolio']]] },
  stack: { name: 'Habilidades', p: 'Lo que uso, agrupado por área.', cats: true, arms: [['inteligencia artificial', ['llms', 'agents', 'mcp', 'rag']], ['machine learning', ['scikit-learn', 'pandas', 'numpy', 'matplotlib']], ['backend', ['nestjs', 'odoo']], ['lenguajes', ['python', 'typescript', 'c#']], ['herramientas', ['git', 'aws', 'linux', 'unity', 'pygame', 'shell']]] },
  contact: { name: 'Contacto', p: 'Abierto a roles junior de ingeniería de software e IA. La respuesta más rápida llega por correo.', arms: [['directo', ['email', 'cv']], ['perfiles', ['github', 'linkedin']]] },
};
const GLYPHS = ['{}','=>','fn','λ','//','#','::','0x','()','[]','<>','&&','||','!=','==','++','->','$','@','%','*','/*','*/','</>',';','?.','??','...','~','|>','1','0','def','let','if','∑','Δ','∂','π','→'];
// 3: the symbols each arm is made of; the first is its mark.
const FAM = {
  about: ['@ {} () ~ λ', '=> -> |> if ?.', '→ Δ ++ ... ??'],
  experience: ['$ && ++ ; ()', 'Δ ∑ π ∂ fn', '== != # * 1'],
  projects: ['∑ ∂ λ π =>', '# ++ -> 0 1', '$ </> // && ::'],
  stack: ['λ => |> ~ ...', '∑ ∂ π Δ %', '{} @ :: () ;', 'fn def let if []', '$ && // || #'],
  contact: ['@ → ; ...', '</> # {} <>'],
};
const V = { 0: 'actual', 1: '1 fiel', 2: '2 brazos con nombre', 3: '3 un símbolo por brazo' };
const PRE = {
  0: { R: 1, sym: 1, n: 700, turns: .46, width: 1 },
  1: { R: 1.12, sym: 1.4, n: 850, turns: .5, width: 1 },
  2: { R: 1.12, sym: 1.5, n: 1100, turns: .62, width: .85 },
  3: { R: 1.12, sym: 1.75, n: 1000, turns: .62, width: .85 },
};
const DIAL = { R: ['escala de la galaxia', .8, 1.6, .02], sym: ['tamaño de símbolos', .7, 2.4, .05], n: ['símbolos por brazo', 200, 2000, 50], turns: ['vueltas del brazo', .2, 1.6, .02], width: ['ancho del brazo', .4, 1.6, .05] };
const R = 40, TAU = Math.PI * 2, MAXC = 16;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const st = { v: '2', s: 'contact', f: 'libre', cat: -1, d: { ...PRE[2] } };

// ------------------------------------------------------------------ renderer, the site's atlas
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), antialias: true });
const DPR = Math.min(devicePixelRatio, 2);
renderer.setPixelRatio(DPR); renderer.setClearColor('#07080b', 1);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .1, 3000);
await document.fonts.load('500 58px "JetBrains Mono"'); await document.fonts.load('600 40px "Instrument Sans"');
const cv = document.createElement('canvas'); cv.width = cv.height = 1024;
const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
GLYPHS.forEach((g, i) => { cx.font = `500 ${g.length > 2 ? 40 : 58}px "JetBrains Mono"`; cx.fillText(g, (i % 8) * 128 + 64, Math.floor(i / 8) * 128 + 66); });
const atlas = new THREE.CanvasTexture(cv); atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.anisotropy = 4;

const u = {
  uTime: { value: 0 }, uLive: { value: 0 }, uR: { value: R }, uArms: { value: 2 }, uReveal: { value: 0 }, uPx: { value: DPR }, uAtlas: { value: atlas },
  uSym: { value: 1 }, uLens: { value: 1 }, uWind: { value: 2.9 }, uWidth: { value: 1 }, uArmSel: { value: -1 }, uArmDim: { value: 0 }, uRes: { value: new THREE.Vector2() }, uQuiet: { value: 1 },
  uClear: { value: Array.from({ length: MAXC }, () => new THREE.Vector4(-999, 0, 1, 1)) },
  uCold: { value: new THREE.Color('#d6dfeb') }, uAcc: { value: new THREE.Color('#c8f051') }, uSig: { value: new THREE.Color('#e6ff2e') },
};
// The site's GALAXY_VS and GALAXY_FS. What changes: the arms turn as one piece instead of
// shearing (uLive 0), and a star next to a chip or a name dims.
const VS = `
  attribute float aArm, aU, aGlyph, aPhase, aSize, aCode; attribute vec3 aJit;
  uniform float uTime, uLive, uR, uArms, uReveal, uPx, uSym, uWind, uWidth, uArmSel, uArmDim, uQuiet, uLens; uniform vec2 uRes; uniform vec4 uClear[${MAXC}];
  varying float vA, vNear, vHot, vGlyph, vOn;
  void main(){
    float u = aU;
    float th = aArm * 6.28318 / uArms + u * uWind + (uLive > .5 ? uTime * .06 * (1.5 - u) : uTime * .035);
    float r = uR * (.05 + .95 * u);
    vec3 p = vec3(cos(th) * r, 0., sin(th) * r);
    p += aJit * vec3(uR * (.03 + .13 * u) * uWidth, uR * .07 * (1. - .85 * u), uR * (.03 + .13 * u) * uWidth);
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    float dist = max(-mv.z, .1);
    float rev = smoothstep(u - .06, u + .02, uReveal * 1.08);
    float tw = .72 + .28 * sin(uTime * 1.3 + aPhase);
    float on = 1. - step(.5, abs(aArm - uArmSel));
    float pulse = mix(1., on, uArmDim) * smoothstep(.035, 0., abs(fract(uTime * .2 + aArm * .37) - u));
    vNear = aCode;
    gl_PointSize = min(aSize * mix(1., uSym, aCode) * uPx * (300. / dist * uLens) * (1. + vNear * 2.4) * (1. + pulse * .8), 72. * uPx);
    vA = rev * tw * clamp(1.5 - dist / uLens / 300., .08, 1.) * mix(1., mix(.25, 1.5, on), uArmDim);
    gl_Position = projectionMatrix * mv;
    vec2 px = (gl_Position.xy / gl_Position.w * .5 + .5) * uRes;
    if (uQuiet > .5) for (int i = 0; i < ${MAXC}; i++) { if (uClear[i].x < -900.) continue; vA *= mix(.2, 1., smoothstep(.8, 1.2, length((px - uClear[i].xy) / uClear[i].zw))); }
    vHot = pulse; vGlyph = aGlyph; vOn = on * uArmDim;
  }`;
const FS = `
  uniform sampler2D uAtlas; uniform vec3 uCold, uAcc, uSig; varying float vA, vNear, vHot, vGlyph, vOn;
  void main(){
    float d = smoothstep(.5, 0., length(gl_PointCoord - .5)), c = mod(vGlyph, 8.), r = floor(vGlyph / 8.);
    float a = mix(d * d, texture2D(uAtlas, vec2((c + gl_PointCoord.x) / 8., 1. - (r + gl_PointCoord.y) / 8.)).a * .8, vNear) * vA;
    if (a < .01) discard;
    vec3 col = mix(uCold, uAcc, vNear * step(.8, fract(vGlyph * .37)) * .85);
    col = mix(col, uAcc, vOn * .55); col = mix(col, uSig, vHot);
    gl_FragColor = vec4(col, a);
  }`;
const rng = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const geo = (o) => { const g = new THREE.BufferGeometry(); for (const [k, [a, n]] of Object.entries(o)) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); return g; };
const mat = (vertexShader, fragmentShader, uniforms = {}) => new THREE.ShaderMaterial({ uniforms: { ...u, ...uniforms }, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });

/** The site's `buildGalaxy`, with the seed it uses for the section. */
function galaxy(sec, arms, n, own, rate) {
  const rnd = rng(40 + Object.keys(S).indexOf(sec)), gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  const fam = own && FAM[sec].map((f) => f.split(' ').map((g) => GLYPHS.indexOf(g)));
  const f = { arm: [], u: [], jit: [], glyph: [], phase: [], size: [], code: [] };
  for (let j = 0; j < n; j++) {
    const core = j < n * .14, code = rnd() < rate, a = j % arms;
    f.arm.push(a); f.u.push(core ? rnd() * .12 : rnd() ** .8);
    f.jit.push(gauss() * (core ? 3 : 1), gauss() * (core ? 1.6 : 1), gauss() * (core ? 3 : 1));
    const g = rnd(); f.glyph.push(fam && !core ? fam[a][g < .45 ? 0 : 1 + Math.floor(((g - .45) / .55) * (fam[a].length - 1))] : Math.floor(g * GLYPHS.length));
    f.phase.push(rnd() * TAU); f.size.push(code ? .9 + rnd() * .6 : 1 + rnd() * 1.6); f.code.push(code ? 1 : 0);
  }
  const p = new THREE.Points(geo({ position: [new Float32Array(n * 3), 3], aArm: [f.arm, 1], aU: [f.u, 1], aJit: [f.jit, 3], aGlyph: [f.glyph, 1], aPhase: [f.phase, 1], aSize: [f.size, 1], aCode: [f.code, 1] }), mat(VS, FS));
  p.frustumCulled = false; return p;
}
/** A dashed line down the middle of each arm, from the name to the arm's own. */
function spines(arms) {
  const a = [], t = []; for (let i = 0; i < arms; i++) for (let j = 0; j < 90; j++) { a.push(i, i); t.push(.14 + j / 90 * .9, .14 + (j + 1) / 90 * .9); }
  const l = new THREE.LineSegments(geo({ position: [new Float32Array(a.length * 3), 3], aArm: [a, 1], aU: [t, 1] }), mat(`
    attribute float aArm, aU; uniform float uTime, uR, uArms, uWind, uReveal, uArmSel, uArmDim, uQuiet; uniform vec2 uRes; uniform vec4 uClear[${MAXC}]; varying float vA, vU, vOn;
    void main(){ float th = aArm * 6.28318 / uArms + aU * uWind + uTime * .035, r = uR * (.05 + .95 * aU);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(cos(th) * r, 0., sin(th) * r, 1.);
      float on = 1. - step(.5, abs(aArm - uArmSel)); vOn = on * uArmDim; vU = aU;
      vA = mix(.3, mix(.1, .9, on), uArmDim) * step(aU, uReveal * 1.1);
      vec2 px = (gl_Position.xy / gl_Position.w * .5 + .5) * uRes;
      for (int i = 0; i < ${MAXC}; i++) { if (uClear[i].x < -900.) continue; vA *= smoothstep(.75, 1.1, length((px - uClear[i].xy) / uClear[i].zw)); } }`,
  `uniform vec3 uCold, uAcc; varying float vA, vU, vOn; void main(){ if (fract(vU * 60.) > .5) discard; gl_FragColor = vec4(mix(uCold, uAcc, vOn), vA); }`));
  l.frustumCulled = false; return l;
}
// the background field, as on the site
{
  const rnd = rng(3), p = [], g = [], s = [], c = [];
  for (let i = 0; i < 1100; i++) { const y = rnd() * 2 - 1, t = rnd() * TAU, q = Math.sqrt(1 - y * y), r = 120 + rnd() * 580, k = rnd() < .5; p.push(r * q * Math.cos(t), r * y, r * q * Math.sin(t)); g.push(Math.floor(rnd() * 40)); s.push(k ? 6 + rnd() * 5 : 1.4 + rnd() * 1.6); c.push(k ? 1 : 0); }
  scene.add(new THREE.Points(geo({ position: [p, 3], aGlyph: [g, 1], aSize: [s, 1], aCode: [c, 1] }), mat(`
    attribute float aGlyph, aSize, aCode; uniform float uPx; varying float vA, vNear, vGlyph, vHot, vOn;
    void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); float d = max(-mv.z, .1); gl_PointSize = min(aSize * uPx * 300. / d, 90. * uPx); vA = .42 * .8 * clamp(1.5 - d / 900., .1, 1.); vNear = aCode; vGlyph = aGlyph; vHot = 0.; vOn = 0.; gl_Position = projectionMatrix * mv; }`, FS)));
}

// ------------------------------------------------------------------ state
let pts, line, chips = [], names = [], title, time = 0, born = 0, hot = -1;
const rig = { th: .6, ph: 1.02, ox: 0, oy: 0, vt: 0, vp: 0, zoom: 1 };
const layer = document.getElementById('layer'), panel = document.getElementById('panel');
const n = () => S[st.s].arms.length;
const place = (a, x) => { const th = a * TAU / n() + x * u.uWind.value + (st.v === '0' ? time * .06 * (1.5 - x) : time * .035), r = radius() * (.05 + .95 * x); return new THREE.Vector3(Math.cos(th) * r, 0, Math.sin(th) * r); };
const el = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return e; };
function hoverArm(e, a) { e.onpointerenter = e.onfocus = () => { if (st.v !== '0') hot = a; }; e.onpointerleave = e.onblur = () => { hot = st.cat; }; }
function build() {
  if (pts) { scene.remove(pts); pts.geometry.dispose(); pts.material.dispose(); }
  if (line) { scene.remove(line); line.geometry.dispose(); line.material.dispose(); line = null; }
  pts = galaxy(st.s, n(), st.v === '0' ? 1400 : st.d.n * n(), st.v === '3', st.v > 1 ? .72 : .58); scene.add(pts);
  if (+st.v > 1) { line = spines(n()); scene.add(line); }
  layer.replaceChildren(); const s = S[st.s];
  title = el('div', 'gcore', s.name); if (st.cat >= 0) { const c = el('small', '', s.arms[st.cat][0]); title.append(c); } layer.append(title);
  // a category's name sits at the tip of its arm; crowded sections keep their category chips
  names = s.plain || (s.cats && st.cat < 0) || st.cat >= 0 ? [] : s.arms.map(([label, it], a) => {
    const big = +st.v > 1, e = el('div', big ? 'arm big' : 'arm', '');
    if (big) { const i = document.createElement('i'), k = document.createElement('small'); i.textContent = st.v === '3' ? FAM[st.s][a].split(' ')[0] : '//'; k.textContent = it.length; e.append(i, label, k); hoverArm(e, a); } else e.textContent = `// ${label}`;
    layer.append(e); return { e, a, w: e.offsetWidth, h: e.offsetHeight };
  });
  const list = s.cats && st.cat < 0 ? s.arms.map(([label, it], a) => ({ label, a, x: .58, count: it.length })) : s.arms.flatMap(([, it], a) => (st.cat >= 0 && a !== st.cat ? [] : it.map((label, k) => ({ label, a, x: .2 + (k + 1) / (it.length + 1) * .72 }))));
  chips = list.map((c) => { const e = el('button', `sys${c.count ? ' cat' : ''}`, c.label); e.type = 'button'; if (c.count) e.append(el('small', '', String(c.count))); hoverArm(e, c.a); if (c.count > 1) e.onclick = () => { st.cat = hot = c.a; build(); }; layer.append(e); return { ...c, e, w: e.offsetWidth, h: e.offsetHeight }; });
}
function side() {
  const s = S[st.s];
  panel.innerHTML = `<button class="back" type="button">← volver al inicio</button><h2>${s.name}</h2><p>${s.p}</p><ul>${s.arms.map(([k, it]) => `<li><span>${k}</span><span>${it.length}</span></li>`).join('')}</ul><div class="dials"><b>Ajustes del boceto</b>${Object.entries(DIAL).map(([k, [label, lo, hi, step]]) => `<label>${label}<input type="range" data-d="${k}" min="${lo}" max="${hi}" step="${step}" value="${st.d[k]}"><output>${st.d[k]}</output></label>`).join('')}</div>`;
  panel.querySelector('.back').onclick = () => { st.cat = hot = -1; build(); };
  for (const i of panel.querySelectorAll('input')) i.oninput = () => { st.d[i.dataset.d] = +i.value; i.nextElementSibling.textContent = i.value; if (i.dataset.d === 'n') build(); };
}
const OPT = { v: V, s: Object.fromEntries(Object.entries(S).map(([k, v]) => [k, v.name.toLowerCase()])), f: { libre: 'área libre', centro: 'al centro (como hoy)' } };
function controls() { for (const box of document.querySelectorAll('#tools div')) { const k = box.dataset.k; box.replaceChildren(...Object.entries(OPT[k]).map(([v, label]) => { const b = el('button', '', label); b.type = 'button'; b.setAttribute('aria-pressed', st[k] === v); b.onclick = () => pick(k, v); return b; })); } }
function pick(k, v) { st[k] = v; controls(); if (k === 'f') return; st.cat = hot = -1; u.uArmDim.value = 0; if (k === 'v') st.d = { ...PRE[v] }; time = born = 0; rig.th = .6; rig.ph = st.v === '0' ? 1.02 : .92; side(); build(); }
addEventListener('keydown', (e) => { if (V[e.key] && e.target.type !== 'range') pick('v', e.key); if (e.key === 'Escape') { st.cat = hot = -1; build(); } });

// ------------------------------------------------------------------ frame
let W, H, drag = null; const c = renderer.domElement;
function resize() { W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); u.uRes.value.set(W * DPR, H * DPR); } addEventListener('resize', resize); resize();
c.onpointerdown = (e) => { drag = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); };
c.onpointermove = (e) => { if (!drag) return; rig.vt = (e.clientX - drag[0]) * .005; rig.ph = Math.min(1.45, Math.max(.2, rig.ph - (e.clientY - drag[1]) * .004)); rig.th += rig.vt; drag = [e.clientX, e.clientY]; };
c.onpointerup = () => { drag = null; }; c.onwheel = (e) => { rig.zoom = Math.min(1.8, Math.max(.55, rig.zoom * (1 + e.deltaY * .001))); };
const tmp = new THREE.Vector3(), project = (v) => { tmp.copy(v).project(camera); return { x: (tmp.x * .5 + .5) * W, y: (.5 - tmp.y * .5) * H }; };
/** Moves boxes up or down until none lies on another or on the title. */
function separate(b, fixed, gap = 7) {
  const hit = (a, q) => a.x < q.x + q.w + gap && q.x < a.x + a.w + gap && a.y < q.y + q.h + gap && q.y < a.y + a.h + gap;
  for (let p = 0; p < 14; p++) for (let i = 0; i < b.length; i++) {
    for (let j = i + 1; j < b.length; j++) if (hit(b[i], b[j])) { const up = b[i].y + b[i].h / 2 <= b[j].y + b[j].h / 2, k = (up ? b[i].y + b[i].h + gap - b[j].y : b[j].y + b[j].h + gap - b[i].y) / 2; b[i].y += up ? -k : k; b[j].y += up ? k : -k; }
    if (hit(b[i], fixed)) b[i].y = b[i].y + b[i].h / 2 <= fixed.y + fixed.h / 2 ? fixed.y - gap - b[i].h : fixed.y + fixed.h + gap;
  }
}
let last = performance.now(); const fps = document.getElementById('fps');
/** The radius: the dial's, less when the sky beside the panel is narrow, so the tips stay in it. */
const radius = () => R * st.d.R * (st.v === '0' || st.f !== 'libre' ? 1 : Math.min(1, (W - (W < 768 ? 0 : 440)) / 960));
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000), S1 = W < 768 ? 0 : 440; last = now;
  if (!reduce) { time += dt; if (!drag) { rig.vt *= .94; rig.th += rig.vt + dt * .012; } } born = reduce ? 9 : born + dt;
  const k = born < .05 ? 1 : 1 - .03 ** dt, e = 1 - .002 ** dt;
  u.uTime.value = time; u.uLive.value = u.uQuiet.value = 0; if (st.v === '0') u.uLive.value = 1; else u.uQuiet.value = 1;
  u.uR.value = radius(); u.uSym.value = st.d.sym; u.uWidth.value = st.d.width; u.uWind.value = st.d.turns * TAU; u.uArms.value = n(); u.uReveal.value = 1 - (1 - Math.min(1, born / 1.3)) ** 3;
  u.uArmDim.value += ((hot >= 0 ? 1 : 0) - u.uArmDim.value) * e; if (hot >= 0) u.uArmSel.value = hot;
  rig.ox += ((st.f === 'libre' ? S1 / 2 : 0) - rig.ox) * k; rig.oy += (32 - rig.oy) * k;
  const fov = st.v === '0' ? 50 : 30, lens = Math.tan(Math.PI / 7.2) / Math.tan(fov * Math.PI / 360), r = 95 * lens * rig.zoom, s = Math.sin(rig.ph); u.uLens.value = lens; if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); } camera.position.set(r * s * Math.cos(rig.th), r * Math.cos(rig.ph), r * s * Math.sin(rig.th)); camera.lookAt(0, 0, 0); camera.setViewOffset(W, H, rig.ox, rig.oy, W, H); camera.updateMatrixWorld();
  const o = project(new THREE.Vector3()), tw = title.offsetWidth - 56, th = title.offsetHeight - 36;
  title.style.transform = `translate(${o.x - tw / 2 - 28}px,${o.y - th / 2 - 18}px)`;
  const fit = (b) => { b.x = Math.max(10, Math.min(b.x, W - S1 - b.w - 12)); b.y = Math.max(66, Math.min(b.y, H - 72 - b.h)); return b; };
  const all = [...chips.map((q) => { const p = project(place(q.a, q.x)); return fit({ q, x: p.x - 15, y: p.y - q.h / 2, w: q.w, h: q.h }); }), ...names.map((q) => { const p = project(place(q.a, st.v === '0' ? 1.1 : 1.06)); return fit({ q, name: true, x: p.x - q.w / 2, y: p.y - q.h / 2, w: q.w, h: q.h }); })];
  separate(all, { x: o.x - tw / 2, y: o.y - th / 2, w: tw, h: th });
  for (const v of u.uClear.value) v.x = -999;
  all.forEach((b, i) => {
    const q = b.q; fit(b); q.px = q.px === undefined || born < .1 ? b.y : q.px + (b.y - q.px) * e;
    q.e.style.transform = `translate(${b.x}px,${q.px}px)`; q.e.style.opacity = Math.min(1, Math.max(0, (born - .4 - i * .05) * 3)); if (b.name) q.e.classList.toggle('on', hot === q.a);
    if (i < MAXC - 1) u.uClear.value[i].set((b.x + b.w / 2) * DPR, (H - q.px - b.h / 2) * DPR, (b.w / 2 + 16) * DPR, (b.h / 2 + 13) * DPR);
  });
  u.uClear.value[MAXC - 1].set(o.x * DPR, (H - o.y) * DPR, (tw / 2 + 14) * DPR, (th / 2 + 14) * DPR);
  renderer.render(scene, camera); requestAnimationFrame(frame);
}
fps.textContent = ''; controls(); side(); build(); requestAnimationFrame(frame);
window.mock = { st, rig, pick, skip: (s) => { time += s; born = 9; }, bad() { const r = [title, ...chips.map((q) => q.e), ...names.map((q) => q.e)].map((x) => x.getBoundingClientRect()); let b = 0; r.forEach((p, i) => { if (i && (p.right > W - 440 || p.x < 0 || p.y < 50 || p.bottom > H - 60)) b++; if (i) for (let j = i + 1; j < r.length; j++) { const q = r[j]; if (p.x < q.right && q.x < p.right && p.y < q.bottom && q.y < p.bottom) b++; } }); return b; } };
})();
