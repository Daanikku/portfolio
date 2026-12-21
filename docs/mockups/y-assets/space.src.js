// Sketch of the home's 3D setting. Every proposal keeps today's elements (galaxies, names, bullets,
// the centre, the filaments) and changes where they stand, how the camera turns and what is around.
import * as THREE from '../../../node_modules/three/build/three.module.js';
import { ARM_SPIN, ARM_WIND, buildGalaxy, filament, GLYPHS, labelY, PLACES, restingPlace, rng, ROUND, spiral } from '../../../src/scripts/constellation/layout.ts';

/* shaders */

// the site's own content: each section's arms and how many things it holds
const SEC = [
  { id: 'about', name: 'Sobre mí', arms: ['mi perfil', 'mi enfoque', 'objetivos profesionales'], n: 3 },
  { id: 'experience', name: 'Experiencia', arms: ['experiencia laboral', 'formación académica', 'certificaciones'], n: 5 },
  { id: 'projects', name: 'Proyectos', arms: ['crispness-model', 'agent-harness', 'snake-pixelart', 'heim', 'portfolio'], n: 5 },
  { id: 'stack', name: 'Habilidades', arms: ['inteligencia artificial', 'machine learning', 'backend', 'lenguajes', 'herramientas'], n: 19 },
  { id: 'contact', name: 'Contacto', arms: ['directo', 'perfiles'], n: 4 },
];
const NOTES = [
  'La portada de hoy. Actívale «Girar solo»: los nombres se montan y se separan de sus galaxias.',
  'La misma composición de hoy, con profundidad real. Se inclina hasta un tope y vuelve sola. Señala una galaxia: aparecen los nombres de sus brazos.',
  'Las secciones giran en una órbita alrededor de tu nombre. Siempre hay una al frente, que cuenta qué contiene. Arrastra o usa ← →.',
  'El espacio es una malla y cada sección la hunde según cuánto contiene: Habilidades pesa más que Contacto. Gira 360°.',
  'La portada es una galaxia: tu nombre es el núcleo y cada brazo lleva a una sección. La misma regla que dentro de cada sección. Gira 360°.',
];
const TAU = Math.PI * 2;
const HOME_R = 165, HOME_TH = 0.6, HOME_PH = 1.25, SWAY = 0.09, GAL_R = 25, DET_R = 45, GAL_PH = 0.92;
const ROLL = [0.16, -0.24, 0.2, -0.14, 0.12], LIFT = [0, 0.05, -0.08, 0.04, -0.03];
const FOV = 50, LONG = 30;
const tanOf = (deg) => Math.tan((deg * Math.PI) / 360);
const TAN = tanOf(FOV);
const { lerp, clamp } = THREE.MathUtils;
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
    mat(SPRITE_VS, SPRITE_FS, { uFar: { value: o.far ?? 1e4 }, uAlpha: { value: o.alpha ?? 1 } }));
  pts.frustumCulled = false;
  return pts;
};
function galaxyPoints(o) {
  const f = buildGalaxy({ codeRate: 0.34, codeSize: [1.7, 2.4], ...o });
  const pts = new THREE.Points(geo({
    position: [new Float32Array(o.n * 3), 3], aArm: [f.arm, 1], aU: [f.u, 1], aJit: [f.jitter, 3], aGlyph: [f.glyph, 1], aPhase: [f.phase, 1], aSize: [f.size, 1], aCode: [f.code, 1],
  }), mat(GALAXY_VS, GALAXY_FS, {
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
  const group = new THREE.Group(), n = sec.arms.length;
  const pts = galaxyPoints({ seed: 40 + i, n: 330 * n + 300, arms: n, R: GAL_R });
  group.add(pts); scene.add(group);
  return { sec, i, group, pts, show: 1, c: new THREE.Vector3(), k: 1, rest: new THREE.Quaternion() };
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

// ------------------------------------------------------------ what each proposal puts around
/** Thin lines in the filaments' cold tone, dimmed by the names like every other line. */
const envMat = (alpha, fade) => mat(`
  attribute float aW; uniform vec2 uRes; uniform vec4 uQuiet[${QUIET_N}]; uniform vec3 uSel; uniform float uSelK; varying float vA, vHot; varying vec3 vP;
  void main(){
    vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    vHot = uSelK * smoothstep(30., 8., length(position.xz - uSel.xz));
    vA = aW * (1. - smoothstep(${fade[0].toFixed(1)}, ${fade[1].toFixed(1)}, length(position.xz))) + vHot * .35;
    vec2 px = (gl_Position.xy / gl_Position.w * .5 + .5) * uRes;
    for (int i = 0; i < ${QUIET_N}; i++) { if (uQuiet[i].z <= 0.) break; vA *= mix(.1, 1., smoothstep(.8, 1.2, length((px - uQuiet[i].xy) / uQuiet[i].zw))); }
  }`, `
  uniform vec3 uCold, uAcc; uniform float uShow; varying float vA, vHot; varying vec3 vP;
  void main(){ gl_FragColor = vec4(mix(uCold * .75, uAcc, min(1., vHot * 1.4)), vA * ${alpha.toFixed(2)} * uShow); }`,
{ uSel: { value: new THREE.Vector3(1e4, 0, 1e4) }, uSelK: { value: 0 }, uShow: { value: 1 } });

/** Where the ring's sections stand: the order and the angles they have on today's home. */
const RING = 64, FIRST = (-78 * Math.PI) / 180;
const ringAngle = (k) => HOME_TH - Math.PI / 2 + FIRST + (k * TAU) / 5;
const ringAt = (k, r = RING) => new THREE.Vector3(Math.cos(ringAngle(k)) * r, 0, Math.sin(ringAngle(k)) * r);

// 1 · depth in front of and behind today's composition
const dioramaFar = { about: 214, experience: 238, projects: 122, stack: 128, contact: 186 };
const diorama = new THREE.Group();
function buildDiorama(view) {
  diorama.clear();
  const rnd = rng(17), p = [], g = [], s = [], k = [];
  const screen = { w: W, h: H }, sky = { top: 0, bottom: H };
  // glyphs close to the visitor, at the edges only: they never pass over a name at rest
  for (let i = 0; i < 46; i++) {
    const side = i % 2 ? 1 : -1, x = 0.5 + side * (0.42 + rnd() * 0.3), y = -0.1 + rnd() * 1.2;
    p.push(...restingPlace({ x, y, far: 48 + rnd() * 60 }, view, screen, sky));
    g.push(Math.floor(rnd() * GLYPHS.length)); s.push(2 + rnd() * 2); k.push(rnd() < 0.12 ? 1 : 0);
  }
  diorama.add(sprite(p, g, s, g.map(() => 1), k, { alpha: 0.34 }));
  // and other galaxies far behind
  for (let i = 0; i < 12; i++) {
    const o = galaxyPoints({ seed: 200 + i, n: 170, arms: 2 + (i % 3), R: 26 + rnd() * 26, min: 0.9, show: 0.55, pulse: 0, core: 1, codeRate: 0 });
    o.position.set(...restingPlace({ x: -0.1 + ((i * 0.618) % 1) * 1.2, y: 0.02 + rnd() * 0.96, far: 420 + rnd() * 420 }, view, screen, sky));
    o.rotation.set(rnd() * 2 - 1, rnd() * TAU, rnd() * 2 - 1);
    diorama.add(o);
  }
}
// 2 · the orbit the sections ride, with its divisions
const orbit = (() => {
  const p = [], w = [];
  const seg = (a, b, k) => { p.push(...a, ...b); w.push(k, k); };
  const at = (r, t) => [Math.cos(t) * r, 0, Math.sin(t) * r];
  for (const [r, n, k] of [[RING, 260, 1], [RING * 0.52, 150, 0.45], [RING * 1.62, 380, 0.4]])
    for (let j = 0; j < n; j++) seg(at(r, (j / n) * TAU), at(r, ((j + 0.55) / n) * TAU), k);
  for (let j = 0; j < 120; j++) { const t = ringAngle(0) + (j / 120) * TAU; seg(at(RING * 1.62, t), at(RING * (j % 24 ? j % 6 ? 1.64 : 1.66 : 1.7), t), j % 24 ? 0.5 : 1); }
  const o = new THREE.LineSegments(geo({ position: [p, 3], aW: [w, 1] }), envMat(0.34, [300, 400]));
  o.frustumCulled = false;
  return o;
})();
// 3 · the sheet: every section's mass is what it holds
const WELL = 16;
const wells = [];
const sink = (x, z) => {
  let y = -15 / (1 + (x * x + z * z) / 150);
  for (const [cx, cz, d] of wells) y -= d / (1 + ((x - cx) ** 2 + (z - cz) ** 2) / (WELL * WELL));
  return y;
};
order.forEach((i, k) => { const c = ringAt(k); wells.push([c.x, c.z, 2.1 * SEC[i].n ** 0.86 + 5]); });
const sheet = (() => {
  const p = [], w = [], S = 150, STEP = 7.5, D = 2.5;
  for (let a = -S; a <= S; a += STEP) for (let b = -S; b < S; b += D)
    for (const [x0, z0, x1, z1] of [[a, b, a, b + D], [b, a, b + D, a]]) {
      const y0 = sink(x0, z0), y1 = sink(x1, z1);
      p.push(x0, y0, z0, x1, y1, z1); w.push(0.8 + Math.min(2.6, -y0 / 7), 0.8 + Math.min(2.6, -y1 / 7));
    }
  const o = new THREE.LineSegments(geo({ position: [p, 3], aW: [w, 1] }), envMat(0.14, [84, 148]));
  o.frustumCulled = false;
  return o;
})();
// 4 · one galaxy whose arms end in the sections
const MOTHER_SHOW = 0.85, MOTHER = 84, AT_U = (RING / MOTHER - 0.05) / 0.95;
const TURN = ringAngle(0) - AT_U * ARM_WIND;
const mother = new THREE.Group();
mother.rotation.y = -TURN;
mother.add(galaxyPoints({ seed: 77, n: 4300, arms: 5, R: MOTHER, thick: 0.02, spin: 0, show: MOTHER_SHOW, min: 1.1, core: 0.5, codeRate: 0.3, codeSize: [1.2, 1.8] }));
// the arms end soon after their section, so it reads as where they lead
{ const u = mother.children[0].geometry.attributes.aU; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * 0.9); }
const armPath = (k, n = 48) => Array.from({ length: n + 1 }, (_, j) => {
  const u = 0.02 + (j / n) * (AT_U - 0.02), [x, , z] = spiral(k, 5, u, MOTHER, 0), v = new THREE.Vector3(x, 0, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), -TURN);
  return v.toArray();
});
const env = [null, diorama, orbit, sheet, mother];
for (const e of env) if (e) scene.add(e);

// ------------------------------------------------------------ the proposals: places and cameras
let W = 0, H = 0, ver = -1;
const sky = { top: 0, bottom: 0 };
const sizes = { core: [0, 0], labels: [], cards: [], briefs: [] };
/** `ph`: how high the camera may go. `plane`: the discs lie in one plane, so they are real objects
 * and need no turning towards the camera. */
const MODES = [
  { fov: FOV, r: HOME_R, th: HOME_TH, ph: HOME_PH, lim: [0.35, 2.75], sway: SWAY, face: true },
  { fov: FOV, r: HOME_R, th: HOME_TH, ph: HOME_PH, lim: [HOME_PH - 0.16, HOME_PH + 0.16], tilt: 0.3, sway: SWAY },
  { fov: FOV, r: HOME_R, th: ringAngle(1), ph: 1.08, lim: [0.95, 1.14], snap: true, sway: 0.035, face: true, at: 0.36 },
  { fov: LONG, r: 296, th: HOME_TH, ph: 0.92, lim: [0.66, 0.95], sway: SWAY, at: 0.4 },
  { fov: LONG, r: 292, th: HOME_TH, ph: GAL_PH, lim: [0.62, 1.12], sway: SWAY, at: 0.41 },
];
/** On a phone the plane is seen from higher up, so the ring opens round the name instead of crossing it. */
const PHONE = [null, { tilt: 0.16 }, { ph: 0.55, lim: [0.45, 0.62], at: 0.46 }, { ph: 0.3, lim: [0.22, 0.36], at: 0.5 }, { ph: 0.3, lim: [0.22, 0.36], at: 0.5 }];
const M = () => (W && W < H && PHONE[ver] ? { ...MODES[ver], ...PHONE[ver] } : MODES[ver]);
/** Further back on a narrow screen, and when the ring is seen from above and gets taller. */
function restR(ph) {
  const m = M(), tall = Math.max(1, H / W);
  if (ver < 2) return HOME_R * tall;
  if (W < H) return (H / 2) / (tanOf(m.fov) * ((0.335 * W) / RING));
  const fit = Math.max(1, (1.28 * H) / W);
  return m.r * fit * (m.snap ? 1 : 1 + 0.55 * Math.max(0, Math.cos(ph) - Math.cos(GAL_PH)));
}
const offset = () => { const m = M(); return m.at ? H / 2 - (sky.top + m.at * (sky.bottom - sky.top)) : W < H ? (H - sky.top - sky.bottom) / 2 : 38; };
function settle() {
  const oy = offset(), view = { r: restR(M().ph), th: M().th, ph: M().ph, tan: tanOf(M().fov), oy };
  const places = PLACES[W < H ? 'tall' : 'wide'], phone = W < H ? 1.3 : 1;
  for (const g of galaxies) {
    g.k = phone;
    const place = places[g.sec.id], k = order.indexOf(g.i);
    if (ver === 0) g.c.set(...restingPlace(place, view, { w: W, h: H }, sky));
    else if (ver === 1) {
      const far = lerp(place.far, dioramaFar[g.sec.id], W < H ? 0.5 : 1);
      g.c.set(...restingPlace({ ...place, far }, view, { w: W, h: H }, sky));
      g.k = phone * (far / place.far);
    } else {
      g.c.copy(ringAt(k));
      if (ver === 3) g.c.y = sink(g.c.x, g.c.z) * 0.5;
    }
    g.group.position.copy(g.c); g.group.scale.setScalar(g.k);
    g.group.quaternion.identity();
  }
  if (ver === 1) {
    // each disc is turned as it is today, once: from there on it is an object of its own
    Object.assign(rig, { th: HOME_TH, ph: HOME_PH }); place(0);
    for (const g of galaxies) { face(g, HOME_PH); g.rest.copy(g.group.quaternion); }
    buildDiorama(view);
  }
  const cs = galaxies.map((g) => g.c);
  if (ver === 3) {
    const onSheet = (path) => path.map(([x, , z]) => [x, sink(x, z) + 0.5, z]);
    drawLines(cs.map((c) => onSheet(filament([c.x, 0, c.z], 48))), []);
  } else if (ver === 4) drawLines(cs.map((_, i) => armPath(order.indexOf(i))), []);
  else drawLines(cs.map((c) => filament(c.toArray(), 48)), ver === 2 ? [] : chords.map(([a, b]) => straight(cs[a], cs[b])));
  // the long lens stands further back: the background goes with it, or its glyphs come too close
  field.scale.setScalar(M().fov === LONG ? TAN / tanOf(LONG) : 1);
  env.forEach((e, i) => { if (e) e.visible = i === ver; });
}

// ------------------------------------------------------------ camera
const rig = { th: HOME_TH, ph: HOME_PH, vt: 0, vp: 0, r: HOME_R };
let at = -1, want = 0, mix = 0, goalTh = 0;
const ORIGIN = new THREE.Vector3(), target = new THREE.Vector3();
function place(k) {
  const m = M(), g = galaxies[at];
  const r0 = restR(rig.ph), open = g ? (95 * (GAL_R * g.k)) / DET_R * (TAN / tanOf(LONG)) * Math.max(1, 960 / W) : r0;
  target.set(0, 0, 0); if (g) target.lerp(g.c, k);
  camera.fov = lerp(m.fov, LONG, k);
  const r = lerp(r0, open, k), ph = m.face || ver === 1 ? rig.ph : lerp(rig.ph, GAL_PH, k), s = Math.sin(ph);
  camera.position.set(target.x + r * s * Math.cos(rig.th), target.y + r * Math.cos(ph), target.z + r * s * Math.sin(rig.th));
  camera.lookAt(target);
  camera.aspect = W / H;
  camera.setViewOffset(W, H, 0, lerp(offset(), 20, k), W, H);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  shared.uZoom.value = TAN / tanOf(camera.fov);
}
const v = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), B = new THREE.Matrix4(), Q = new THREE.Quaternion();
const project = (p) => { v.copy(p).project(camera); return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H, behind: v.z > 1 }; };
/** As scene.ts: a disc is always seen from the height an open one is. */
function face(g, ph0) {
  Z.copy(camera.position).sub(g.group.position).normalize(); X.crossVectors(UP, Z).normalize(); Y.crossVectors(Z, X);
  const lean = clamp((ph0 - rig.ph) * 0.4, -0.2, 0.3);
  g.group.quaternion.setFromRotationMatrix(B.makeBasis(X, Y, Z))
    .multiply(Q.setFromAxisAngle(Z.set(0, 0, 1), ROLL[g.i]))
    .multiply(Q.setFromAxisAngle(X.set(1, 0, 0), Math.PI / 2 - GAL_PH + LIFT[g.i] + lean))
    .multiply(Q.setFromAxisAngle(UP, rig.th - Math.PI / 2));
}
/** Every name on screen for the camera as it is now. */
function layout(ease1) {
  const m = M(), right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), tmp = new THREE.Vector3();
  const pc = project(ORIGIN), [cw, ch] = sizes.core;
  const occupied = [{ x: pc.x - cw / 2, y: pc.y - ch / 2, w: cw, h: ch }];
  const out = galaxies.map((g, i) => {
    const p = project(g.c), e = project(tmp.copy(g.c).addScaledVector(right, GAL_R * g.k)), rad = Math.max(48, Math.hypot(e.x - p.x, e.y - p.y));
    const depth = camera.position.distanceTo(g.c), near = (depth * tanOf(m.fov)) / TAN / (ver === 1 ? g.k : 1);
    const s = W < 768 ? (m.snap ? clamp(190 / near, 0.8, 1.1) : 1) : clamp(190 / near, 0.95, 1.28);
    const [lw, lh] = sizes.labels[i], w = lw * s, h = lh * s, x = clamp(p.x, w / 2 + 8, W - w / 2 - 8);
    let y = p.y;
    if (ver === 0) { const free = labelY(x, p.y, w, h, sky, occupied); y = ease1 === 1 || g.y === undefined ? free : lerp(g.y, free, ease1); if (ease1 < 1 || g.y === undefined) g.y = y; }
    const box = { x: x - w / 2, y: y - h / 2, w, h };
    occupied.push(box);
    return { p, rad, depth, s, x, y, w, h, box };
  });
  return { pc, out, occupied };
}

// ------------------------------------------------------------ DOM
const items = [...document.querySelectorAll('#systems li')], labels = items.map((l) => l.querySelector('.lbl'));
const layer = $('.layer'), gname = $('.gname');
const arms = galaxies.map((g) => g.sec.arms.map((name) => { const el = document.createElement('span'); el.className = 'arm'; el.textContent = name; layer.append(el); return el; }));
let over = -1, hover = -1, focus = -1;
labels.forEach((l, i) => {
  l.addEventListener('click', (e) => { e.preventDefault(); open(i); });
  l.addEventListener('mouseenter', () => { over = i; }); l.addEventListener('mouseleave', () => { over = -1; });
  // tabbing through the sections turns the planetarium to each one
  l.addEventListener('focus', () => { focus = i; if (M().snap) turnTo(order.indexOf(i)); }); l.addEventListener('blur', () => { focus = -1; });
});
for (const a of document.querySelectorAll('header.bar a')) a.addEventListener('click', (e) => { e.preventDefault(); open(SEC.findIndex((s) => `#${s.id}` === a.hash)); });
function measure() {
  sky.top = bar.offsetHeight + 8; sky.bottom = dock.offsetTop - 8;
  sizes.core = [coreBox.offsetWidth, coreBox.offsetHeight];
  sizes.labels = labels.map((l) => [l.offsetWidth, l.offsetHeight]);
  sizes.cards = items.map((l) => Math.max(l.querySelector('.lbl-x').offsetWidth, l.querySelector('.brief').offsetWidth));
}
function resize() {
  W = hero.clientWidth; H = hero.clientHeight;
  renderer.setSize(W, H, false); renderer.getDrawingBufferSize(shared.uRes.value);
  measure(); settle();
}
let clock = 0, t0 = -9;
const run = () => { t0 = clock; };
function pick(k) {
  close(true);
  ver = k;
  document.documentElement.dataset.v = k;
  for (const b of document.querySelectorAll('[data-pick]')) b.setAttribute('aria-pressed', b.dataset.pick === String(k));
  $('[data-note]').textContent = NOTES[k];
  Object.assign(rig, { th: M().th, ph: M().ph, vt: 0, vp: 0 });
  goalTh = M().th; swayT = 0;
  for (const g of galaxies) g.y = undefined;
  if (W) { measure(); settle(); run(); }
}
const nearest = (th) => Math.round((th - ringAngle(0)) / (TAU / 5));
const turnTo = (k) => { const now = nearest(goalTh), d = ((k - now) % 5 + 7) % 5 - 2; goalTh = ringAngle(now + d); };
const step = (d) => { goalTh = ringAngle(nearest(goalTh) + d); };
function open(i) { if (want || i < 0) return; at = i; want = 1; gname.textContent = SEC[i].name; hero.classList.add('open'); }
function close(now) { want = 0; hero.classList.remove('open'); if (now) { mix = 0; at = -1; } }
$('.back').addEventListener('click', () => close());
$('.core-name').addEventListener('click', run);
for (const b of document.querySelectorAll('[data-pick]')) b.addEventListener('click', () => pick(Number(b.dataset.pick)));
let spin = false;
const setSpin = (on) => { spin = on; $('[data-spin]').setAttribute('aria-pressed', String(on)); };
$('[data-spin]').addEventListener('click', () => setSpin(!spin));
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') close();
  else if (/^[0-4]$/.test(e.key)) pick(Number(e.key));
  else if (e.key.toLowerCase() === 'g') setSpin(!spin);
  else if (M().snap && !want && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) step(e.key === 'ArrowRight' ? 1 : -1);
});
const pointer = { x: -1e4, y: -1e4 };
let drag = null, moved = 0, from = 0;
canvas.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; moved = 0; from = rig.th; setSpin(false); canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => {
  const b = hero.getBoundingClientRect(); pointer.x = e.clientX - b.left; pointer.y = e.clientY - b.top;
  if (!drag || want) return;
  const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; drag = [e.clientX, e.clientY]; moved += Math.abs(dx) + Math.abs(dy);
  const m = M();
  rig.vt = dx * 0.0042; rig.vp = -dy * 0.0042;
  if (m.tilt) {
    // the closer to its stop, the harder it pulls
    const pull = (off, max, d) => (Math.sign(d) === Math.sign(off) ? Math.max(0, 1 - Math.abs(off) / max) : 1);
    rig.vt *= 0.6 * pull(rig.th - m.th, m.tilt, rig.vt); rig.vp *= 0.6 * pull(rig.ph - m.ph, 0.16, rig.vp);
  } else if (m.snap) rig.vp *= 0.4;
  rig.th += rig.vt; rig.ph = clamp(rig.ph + rig.vp, ...m.lim);
});
const drop = () => {
  if (!drag) return;
  drag = null;
  if (moved < 6) { if (hover > -1) open(hover); return; }
  if (M().snap) {
    const d = rig.th - from, k = nearest(rig.th + rig.vt * 9);
    // a short drag still moves on to the next one
    goalTh = ringAngle(k === nearest(from) && Math.abs(d) > 0.16 ? k + Math.sign(d) : k);
  }
};
canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
canvas.addEventListener('pointerleave', () => { pointer.x = pointer.y = -1e4; });

// ------------------------------------------------------------ loop
let last = 0, swayT = 0, time = Number(params.get('t') ?? 0), spinT = 0, hiK = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; clock += dt;
  if (!still) time += dt;
  shared.uTime.value = time;
  const m = M(), soft = (b) => (reduce ? 1 : 1 - b ** dt);
  if (!drag && !want && mix === 0) {
    if (spin) {
      spinT += dt;
      if (m.snap) { if (spinT > 2.6) { spinT = 0; step(1); } }
      else if (m.tilt) { rig.th = m.th + Math.sin(clock * 0.9) * m.tilt * 0.95; rig.ph = m.ph + Math.sin(clock * 0.6) * 0.1; }
      else { rig.th += dt * 0.32; if (ver === 0) rig.ph += (HOME_PH - rig.ph) * soft(0.1); }
    } else if (!m.snap && !m.tilt) { rig.th += rig.vt; rig.ph = clamp(rig.ph + rig.vp, ...m.lim); }
    rig.vt *= 0.94; rig.vp *= 0.94;
    if (m.tilt && !spin) { rig.th += (m.th - rig.th) * soft(0.12); rig.ph += (m.ph - rig.ph) * soft(0.12); }
    if (m.snap) { rig.th += (goalTh - rig.th) * soft(0.02); rig.ph += (m.ph - rig.ph) * soft(0.1); }
    if (!still && !spin && Math.abs(rig.vt) < 4e-4) { const a = Math.sin(swayT * 0.16); swayT += dt; rig.th += (Math.sin(swayT * 0.16) - a) * m.sway * (m.tilt || m.snap ? 1.6 : 1); }
  }
  mix = reduce ? want : clamp(mix + (want ? dt : -dt) / 1.1, 0, 1);
  if (!want && mix === 0) at = -1;
  const k = ease(mix);
  place(k);
  ring.rotation.y = time * 0.35;
  // on a phone the one in front also grows: the high view has no perspective to do it
  if (m.snap && W < H) for (const g of galaxies) { const c = Math.cos(ringAngle(order.indexOf(g.i)) - rig.th); g.k = 1.05 + 0.6 * Math.max(0, c) ** 3; g.group.scale.setScalar(g.k); }
  for (const g of galaxies) if (m.face) face(g, m.ph);
  else if (ver === 1) g.group.quaternion.copy(g.rest);

  const { pc, out, occupied } = layout(soft(0.002));
  let best = -1, bd = 1e9;
  out.forEach((o, i) => { const d = Math.hypot(o.p.x - pointer.x, (o.p.y - pointer.y) * 1.4); if (d < o.rad && d < bd) { bd = d; best = i; } });
  hover = want || mix ? -1 : params.has('hover') ? Number(params.get('hover')) : over > -1 ? over : focus > -1 ? focus : drag ? -1 : best;
  const front = m.snap ? order[((nearest(rig.th) % 5) + 5) % 5] : -1;
  const settled = m.snap && !drag && Math.abs(goalTh - rig.th) < 0.25;
  out.forEach((o, i) => {
    const li = items[i], half = sizes.cards[i] / 2 + 8, st = li.style;
    st.transform = `translate(${o.x}px, ${o.y}px)`;
    if (ver) st.zIndex = hover === i ? 9 : 1 + Math.round(4 * (1 - clamp((o.depth - 100) / 300, 0, 1)));
    else st.zIndex = '';
    st.setProperty('--dx', `${(clamp(o.x, half, Math.max(half, W - half)) - o.x).toFixed(1)}px`);
    const low = sky.bottom - (ver > 1 ? 66 : 36) - o.y;
    st.setProperty('--dy', `${Math.max(o.h / 2 + 4, Math.min(o.rad * (m.snap ? 0.5 : 0.68), low)).toFixed(1)}px`);
    labels[i].style.setProperty('--s', o.s.toFixed(3)); labels[i].style.setProperty('--o', (1 - k).toFixed(3));
    labels[i].classList.toggle('hot', hover === i);
    li.classList.toggle('front', settled && front === i && (hover < 0 || hover === i));
  });
  coreBox.style.transform = `translate(${pc.x}px, ${pc.y}px) translate(-50%, -50%)`; coreBox.style.opacity = 1 - k;

  // the run's light, from the name to each section in turn
  const since = clock - t0, pk = U(lines).uPk.value;
  galaxies.forEach((g, i) => {
    const p = (since - 0.3 - order.indexOf(i) * 0.22) / 1.1;
    pk[i] = !still && p > 0 && p < 1 ? ease(p) : -1;
    const lit = still ? 0.65 : since > 5 ? 0.65 : clamp(0.2 + (p - 0.85) * 3, 0.2, 1) - clamp((since - 4) * 0.35, 0, 0.35);
    U(g.pts).uLit.value = Math.max(0.2, lit); U(lines).uLit.value[i] = Math.max(0.2, lit);
    g.show += ((hover > -1 && hover !== i ? 0.78 : 1.25) - g.show) * Math.min(1, dt * 6);
    U(g.pts).uShow.value = g.show * (at > -1 && at !== i ? 1 - k : 1);
    U(g.pts).uHi.value += ((hover === i ? 1 : 0) - U(g.pts).uHi.value) * Math.min(1, dt * 8);
  });
  // what surrounds them answers the pointer too
  hiK += ((hover > -1 ? 1 : 0) - hiK) * Math.min(1, dt * 7);
  if (ver === 3) { const s = U(sheet); if (hover > -1) s.uSel.value.copy(galaxies[hover].c); s.uSelK.value = hiK * (1 - k); s.uShow.value = 1 - k; }
  if (ver === 2) U(orbit).uShow.value = 1 - k;
  if (ver === 4) { const s = U(mother.children[0]); if (hover > -1) s.uArmSel.value = order.indexOf(hover); s.uArmDim.value = hiK; s.uShow.value = MOTHER_SHOW * (1 - k); }
  lines.visible = ring.visible = k < 0.5;
  arms.forEach((names, i) => {
    const g = galaxies[i], on = (ver === 1 && hover === i) || (at === i && k > 0.9);
    names.forEach((el, a) => {
      el.classList.toggle('on', on);
      if (!on) return;
      const p = project(g.group.localToWorld(new THREE.Vector3(...spiral(a, names.length, 1.12, GAL_R, time)))), w = el.offsetWidth / 2 + 10;
      // beside the row of symbols, not behind it
      if (at < 0) {
        const o = out[i], y0 = o.y + parseFloat(items[i].style.getPropertyValue('--dy')), half = items[i].querySelector('.lbl-x').offsetWidth / 2;
        if (p.y > y0 - 12 && p.y < y0 + 46 && Math.abs(p.x - o.x) < half + w) p.x = o.x + (p.x < o.x ? -1 : 1) * (half + w);
      }
      el.style.transform = `translate(${clamp(p.x, w, W - w)}px, ${clamp(p.y, sky.top + 8, sky.bottom - 8)}px) translate(-50%,-50%)`;
    });
  });
  if (at > -1) { const p = project(galaxies[at].c); gname.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%,-50%)`; gname.style.opacity = clamp(k * 3 - 2, 0, 1); } else gname.style.opacity = 0;
  const px = shared.uPx.value, boxes = at > -1 && k > 0.4 ? [{ x: W / 2 - 110, y: pc.y, w: 0, h: 0 }] : occupied;
  if (at > -1 && k > 0.4) { const p = project(galaxies[at].c), w = gname.offsetWidth - 40, h = gname.offsetHeight - 24; boxes[0] = { x: p.x - w / 2, y: p.y - h / 2, w, h }; }
  // the line that says what a section holds reads over its stars
  const said = hover > -1 ? hover : settled ? front : -1;
  if (ver > 1 && at < 0 && said > -1) { const o = out[said], st = items[said].style, w = items[said].querySelector('.brief').offsetWidth; boxes.push({ x: o.x + parseFloat(st.getPropertyValue('--dx')) - w / 2, y: o.y + parseFloat(st.getPropertyValue('--dy')) + 42, w, h: 18 }); }
  shared.uQuiet.value.forEach((q, i) => { const b = boxes[i]; if (b) q.set((b.x + b.w / 2) * px, (H - b.y - b.h / 2) * px, (b.w / 2 + (W < 600 ? 0 : 9)) * px, (b.h / 2 + (W < 600 ? -4 : 7)) * px); else q.set(0, 0, 0, 0); });
  canvas.style.cursor = drag ? 'grabbing' : hover > -1 ? 'pointer' : 'grab';
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

/** Turns the camera all the way round and counts what goes wrong with the names (for the notes). */
window.sweep = (mode) => {
  const back = ver; pick(mode);
  const m = M(), hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const n = { views: 0, namesOverlap: 0, overCentre: 0, offCore: 0, outOfSky: 0, discsOverlap: 0 };
  const phs = [m.lim[0], m.ph, m.lim[1]].map((p) => (mode ? p : clamp(p, 0.8, 1.7)));
  const ths = m.tilt ? Array.from({ length: 41 }, (_, i) => m.th + (i / 20 - 1) * m.tilt) : m.snap && !window.sweepAll ? Array.from({ length: 5 }, (_, i) => ringAngle(i)) : Array.from({ length: 180 }, (_, i) => m.th + (i * TAU) / 180);
  for (const ph of phs) for (const th of ths) {
    rig.th = th; rig.ph = ph; place(0);
    for (const g of galaxies) g.y = undefined;
    const { out, occupied } = layout(1), [core, ...ls] = occupied;
    n.views++;
    // without the transparent padding of the labels and the centre
    const slim = (b, x, y) => ({ x: b.x + x, y: b.y + y, w: b.w - 2 * x, h: b.h - 2 * y });
    const L = ls.map((b) => slim(b, 12, 10)), C = slim(core, 28, 18);
    if (L.some((a, i) => L.some((b, j) => j > i && hit(a, b)))) n.namesOverlap++;
    if (L.some((a) => hit(a, C))) n.overCentre++;
    if (out.some((o) => Math.hypot(o.x - o.p.x, o.y - o.p.y) > 12)) n.offCore++;
    if (L.some((b) => b.y < sky.top - 8 || b.y + b.h > sky.bottom + 8 || b.x < 0 || b.x + b.w > W)) n.outOfSky++;
    if (out.some((a, i) => out.some((b, j) => j > i && Math.hypot(a.p.x - b.p.x, (a.p.y - b.p.y) / 0.62) < 0.8 * (a.rad + b.rad)))) n.discsOverlap++;
  }
  pick(back);
  return n;
};
pick(clamp(Number(params.get('v') ?? 1), 0, 4));
resize();
if (params.has('th')) { rig.th = goalTh = Number(params.get('th')); }
if (params.has('spin')) setSpin(true);
document.fonts.ready.then(() => { measure(); settle(); run(); });
new ResizeObserver(resize).observe(hero);
requestAnimationFrame(frame);
