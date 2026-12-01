// The hero's three.js scene, ported from docs/mockups/h-orchestrated-constellation.html.
// Glyph stars, one constellation per section, the orchestrator at the origin, dispatch packets,
// a draggable orbit camera, projected HTML labels and the section panels.
import * as THREE from 'three';
import type { SectionId, TaskKey } from '../../components/types';
import { buildField, GLYPHS } from './layout';
import { planRun, type RunEvent, scheduleRun } from './run';

export type Config = {
  sections: SectionId[];
  tokens: Record<SectionId, string[]>;
  results: Record<SectionId, { out: string; tok: number; ms: number }>;
  tasks: Record<TaskKey, string>;
  text: { plan: string; agents: string; done: string };
};

export type Constellation = {
  run(task: TaskKey): void;
  fire(id: SectionId): void;
  destroy(): void;
};

const ATLAS_N = 8;
const ATLAS_CELL = 128;
const PACKETS = 3;
const HOME_R = 165;

const POINTS_VS = `
  attribute float aGlyph, aGroup, aSize, aPhase;
  uniform float uTime, uPx, uHover, uActive, uReveal;
  uniform float uLit[6];
  varying float vGlyph, vAlpha, vHi, vSig;
  void main(){
    vec4 mv = modelViewMatrix * vec4(position, 1.);
    float d = -mv.z;
    float hi = (aGroup > -.5 && (abs(aGroup - uHover) < .5 || abs(aGroup - uActive) < .5)) ? 1. : 0.;
    float tw = .78 + .22 * sin(uTime * 1.1 + aPhase);
    float rev = smoothstep(aPhase / 6.3 * .7, aPhase / 6.3 * .7 + .3, uReveal);
    gl_PointSize = min(aSize * uPx * (300. / d) * (1. + .25 * hi), 70. * uPx);
    float a = clamp(1.35 - d / 280., .07, 1.) * tw * rev;
    if (aGroup < -.5) a *= .5;
    vSig = 0.;
    if (aGroup < -2.5) { a = 1.; vSig = 1.; gl_PointSize *= 1. + .12 * sin(uTime * 3.); }
    if (aGroup > -.5) a *= mix(.28, 1., uLit[int(aGroup + .5)]);
    if (uActive > -.5 && hi < .5) a *= .3;
    vAlpha = a; vHi = hi; vGlyph = aGlyph;
    gl_Position = projectionMatrix * mv;
  }`;
const POINTS_FS = `
  uniform sampler2D uAtlas; uniform vec3 uCold, uAmber, uSig;
  varying float vGlyph, vAlpha, vHi, vSig;
  void main(){
    float c = mod(vGlyph, 8.), r = floor(vGlyph / 8.);
    vec2 uv = vec2((c + gl_PointCoord.x) / 8., 1. - (r + gl_PointCoord.y) / 8.);
    float a = texture2D(uAtlas, uv).a * vAlpha;
    if (a < .015) discard;
    gl_FragColor = vec4(mix(mix(uCold, uAmber, vHi), uSig, vSig), a);
  }`;
const LINES_VS = `
  attribute float aGroup, aAlpha; uniform float uHover, uActive, uReveal; uniform float uLit[6];
  varying float vA, vHi;
  void main(){
    vec4 mv = modelViewMatrix * vec4(position, 1.);
    float hi = (aGroup > -.5 && (abs(aGroup - uHover) < .5 || abs(aGroup - uActive) < .5)) ? 1. : 0.;
    float a = aAlpha * clamp(1.3 - (-mv.z) / 300., .1, 1.) * smoothstep(.5, 1., uReveal);
    if (aGroup > -.5) a *= mix(.3, 1., uLit[int(aGroup + .5)]);
    if (hi > .5) a = .85;
    if (uActive > -.5 && hi < .5) a *= .25;
    vA = a; vHi = hi;
    gl_Position = projectionMatrix * mv;
  }`;
const LINES_FS = `
  uniform vec3 uCold, uAmber; varying float vA, vHi;
  void main(){ gl_FragColor = vec4(mix(uCold * .8, uAmber, vHi), vA); }`;
const SPOKES_VS = `
  attribute float aGroup, aT; uniform float uRoute[6], uActive; varying float vA, vT;
  void main(){
    float r = uRoute[int(aGroup + .5)];
    vA = .07 + .55 * r; if (uActive > -.5) vA *= .2; vT = aT;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }`;
const SPOKES_FS = `
  uniform vec3 uSig, uCold; varying float vA, vT;
  void main(){ gl_FragColor = vec4(mix(uCold, uSig, step(.02, vA - .07)), vA * (1. - .6 * vT)); }`;
const PACKETS_VS = `
  attribute float aA; uniform float uPx; varying float vA;
  void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vA = aA;
    gl_PointSize = 9. * uPx * (300. / -mv.z); gl_Position = projectionMatrix * mv; }`;
const PACKETS_FS = `
  uniform vec3 uSig; varying float vA;
  void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, 0., d) * vA; if (a < .01) discard;
    gl_FragColor = vec4(uSig + .35 * smoothstep(.2, 0., d), a); }`;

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

const css = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export function startConstellation(root: HTMLElement, config: Config): Constellation {
  const hero = (root.closest('.hero') as HTMLElement | null) ?? root;
  const canvas = root.querySelector('canvas') as HTMLCanvasElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ids = config.sections;
  const $ = <T extends Element>(sel: string) => root.querySelector(sel) as T;

  // ---------------------------------------------------------------- renderer + field
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(new THREE.Color(css('--bg') || '#07080b'), 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 2000);
  const mobile = () => hero.clientWidth < 768;
  const field = buildField({
    seed: 7,
    background: mobile() ? 650 : 1400,
    webs: mobile() ? 90 : 180,
  });
  const centers = field.centers.map((c) => new THREE.Vector3(...c));
  const atlas = glyphAtlas();

  const uniforms = {
    uTime: { value: 0 },
    uPx: { value: renderer.getPixelRatio() },
    uHover: { value: -9 },
    uActive: { value: -9 },
    uReveal: { value: reduce ? 1 : 0 },
    uAtlas: { value: atlas },
    uCold: { value: new THREE.Color('#dfe6ef') },
    uAmber: { value: new THREE.Color(css('--accent') || '#ffb547') },
    uSig: { value: new THREE.Color(css('--signal') || '#ff4f1f') },
    uLit: { value: ids.map((): number => (reduce ? 1 : 0)) },
    uRoute: { value: ids.map((): number => 0) },
  };
  const material = (vertexShader: string, fragmentShader: string) =>
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(field.positions, 3));
  pg.setAttribute('aGlyph', new THREE.BufferAttribute(field.glyphs, 1));
  pg.setAttribute('aGroup', new THREE.BufferAttribute(field.groups, 1));
  pg.setAttribute('aSize', new THREE.BufferAttribute(field.sizes, 1));
  pg.setAttribute('aPhase', new THREE.BufferAttribute(field.phases, 1));
  scene.add(new THREE.Points(pg, material(POINTS_VS, POINTS_FS)));

  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.BufferAttribute(field.lines.positions, 3));
  lg.setAttribute('aGroup', new THREE.BufferAttribute(field.lines.groups, 1));
  lg.setAttribute('aAlpha', new THREE.BufferAttribute(field.lines.alpha, 1));
  scene.add(new THREE.LineSegments(lg, material(LINES_VS, LINES_FS)));

  const spokes: number[] = [];
  const spokeGroup: number[] = [];
  const spokeT: number[] = [];
  centers.forEach((c, i) => {
    spokes.push(0, 0, 0, c.x, c.y, c.z);
    spokeGroup.push(i, i);
    spokeT.push(0, 1);
  });
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(spokes, 3));
  sg.setAttribute('aGroup', new THREE.Float32BufferAttribute(spokeGroup, 1));
  sg.setAttribute('aT', new THREE.Float32BufferAttribute(spokeT, 1));
  scene.add(new THREE.LineSegments(sg, material(SPOKES_VS, SPOKES_FS)));

  const pkPos = new Float32Array(ids.length * PACKETS * 3);
  const pkAlpha = new Float32Array(ids.length * PACKETS);
  const pkGeo = new THREE.BufferGeometry();
  pkGeo.setAttribute('position', new THREE.BufferAttribute(pkPos, 3));
  pkGeo.setAttribute('aA', new THREE.BufferAttribute(pkAlpha, 1));
  scene.add(new THREE.Points(pkGeo, material(PACKETS_VS, PACKETS_FS)));

  // ---------------------------------------------------------------- camera rig
  let W = 0;
  let H = 0;
  const home = { r: HOME_R };
  const rig = {
    theta: 0.6,
    phi: 1.25,
    r: reduce ? HOME_R : 420,
    vt: 0,
    vp: 0,
    target: new THREE.Vector3(),
    ox: 0,
    oy: 0,
  };
  const goal = { r: HOME_R, target: new THREE.Vector3(), ox: 0, oy: 0 };
  let active = -1;
  let hover = -1;
  let keyHover = -1;
  // the fixed prompt dock covers the bottom of the hero: lift the scene by half its height
  const dock = () =>
    Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dock-h')) || 0;
  const homeOffset = (): [number, number] =>
    W / H < 1
      ? [0, (W < 768 ? -H * 0.06 : H * 0.12) + dock() / 2]
      : [-W * (W < 1280 ? 0.17 : 0.1), dock() / 2];

  function resize() {
    W = hero.clientWidth;
    H = hero.clientHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    home.r = W / H < 1 ? HOME_R / (W / H) ** 0.8 : HOME_R;
    if (active < 0) {
      [goal.ox, goal.oy] = homeOffset();
      goal.r = home.r;
    } else panelGoal();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(hero);
  resize();

  /** Camera goal while a panel is open; recomputed on resize so a rotation refits it. */
  function panelGoal() {
    goal.r = mobile() ? 60 : 46;
    goal.ox = mobile() ? 0 : Math.min(440, W) / 2;
    goal.oy = mobile() ? -H * 0.18 : 0;
  }

  function placeCamera() {
    const t = rig.target;
    const s = Math.sin(rig.phi);
    camera.position.set(
      t.x + rig.r * s * Math.cos(rig.theta),
      t.y + rig.r * Math.cos(rig.phi),
      t.z + rig.r * s * Math.sin(rig.theta),
    );
    camera.lookAt(t);
    camera.setViewOffset(W, H, rig.ox, rig.oy, W, H);
  }

  // ---------------------------------------------------------------- DOM: labels, tokens, results, panels
  const labels = ids.map((id) => $<HTMLAnchorElement>(`a.lbl[data-c="${id}"]`));
  const items = labels.map((l) => l.parentElement as HTMLElement);
  const panels = ids.map((id) => document.getElementById(`p-${id}`) as HTMLElement);
  const made: HTMLElement[] = [];
  const make = (tag: string, cls: string, text: string) => {
    const el = document.createElement(tag);
    el.className = cls;
    el.textContent = text;
    root.appendChild(el);
    made.push(el);
    return el;
  };
  const tokens = ids.map((id) =>
    config.tokens[id].map((word) => {
      const el = make('span', 'tok', word);
      el.setAttribute('aria-hidden', 'true');
      return el;
    }),
  );
  const tokenStars = ids.map((_, i) => {
    const m = field.members[i] ?? [];
    return config.tokens[ids[i] as SectionId].map(
      (_w, k) => new THREE.Vector3(...(m[1 + ((k * 3) % (m.length - 1))] ?? m[0] ?? [0, 0, 0])),
    );
  });
  const results = ids.map((id, i) => {
    const b = make('button', 'res', '');
    b.setAttribute('type', 'button');
    b.tabIndex = -1;
    b.setAttribute('aria-hidden', 'true');
    b.innerHTML = '<b>✓</b> ';
    b.append(`${id} · ${config.results[id].out}`);
    b.addEventListener('click', () => open(i));
    return b;
  });
  const core = $<HTMLElement>('[data-core]');
  const readout = $<HTMLElement>('[data-readout]');
  const orch = $<HTMLElement>('#orch');
  const log = $<HTMLOListElement>('#orch-log');
  const st = $<HTMLElement>('[data-st]');

  const ac = new AbortController();
  const on = <E extends Event>(el: EventTarget, type: string, fn: (e: E) => void) =>
    el.addEventListener(type, fn as EventListener, { signal: ac.signal });

  labels.forEach((l, i) => {
    on(l, 'mouseenter', () => (keyHover = i));
    on(l, 'mouseleave', () => (keyHover = -1));
    on(l, 'focus', () => (keyHover = i));
    on(l, 'blur', () => (keyHover = -1));
    on(l, 'click', (e: MouseEvent) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      open(i);
    });
  });
  for (const b of root.querySelectorAll('[data-back]')) on(b, 'click', () => close());
  on(document, 'keydown', (e: KeyboardEvent) => {
    if (e.key === 'Escape' && active > -1) close();
  });

  let closeTimer = 0;
  function open(i: number) {
    if (i < 0) return;
    clearTimeout(closeTimer);
    panels.forEach((p, k) => {
      if (k !== i) {
        p.classList.remove('open');
        p.hidden = true;
      }
    });
    active = i;
    uniforms.uActive.value = i;
    const panel = panels[i] as HTMLElement;
    panel.hidden = false;
    requestAnimationFrame(() => panel.classList.add('open'));
    hero.classList.add('is-open');
    goal.target.copy(centers[i] as THREE.Vector3);
    panelGoal();
    panel.querySelector<HTMLElement>('[data-back]')?.focus({ preventScroll: true });
  }
  function close() {
    if (active < 0) return;
    const i = active;
    const panel = panels[i] as HTMLElement;
    panel.classList.remove('open');
    closeTimer = window.setTimeout(() => (panel.hidden = true), reduce ? 0 : 550);
    hero.classList.remove('is-open');
    active = -1;
    uniforms.uActive.value = -9;
    goal.target.set(0, 0, 0);
    goal.r = home.r;
    [goal.ox, goal.oy] = homeOffset();
    labels[i]?.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- pointer
  let dragging = false;
  let moved = 0;
  let last: [number, number] = [0, 0];
  let pointer = { x: -1e4, y: -1e4 };
  const local = (e: PointerEvent) => {
    const r = hero.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  on(canvas, 'pointerdown', (e: PointerEvent) => {
    dragging = true;
    moved = 0;
    last = [e.clientX, e.clientY];
    canvas.setPointerCapture(e.pointerId);
  });
  on(canvas, 'pointermove', (e: PointerEvent) => {
    pointer = local(e);
    if (!dragging) return;
    const dx = e.clientX - last[0];
    const dy = e.clientY - last[1];
    moved += Math.abs(dx) + Math.abs(dy);
    rig.vt = dx * 0.0042;
    rig.vp = -dy * 0.0042;
    rig.theta += rig.vt;
    rig.phi = THREE.MathUtils.clamp(rig.phi + rig.vp, 0.35, 2.75);
    last = [e.clientX, e.clientY];
  });
  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    if (moved < 6 && hover > -1) open(hover);
  };
  on(canvas, 'pointerup', endDrag);
  on(canvas, 'pointercancel', endDrag);
  on(canvas, 'pointerleave', () => (pointer = { x: -1e4, y: -1e4 }));

  // ---------------------------------------------------------------- the run
  const lit = ids.map((): number => (reduce ? 1 : 0));
  const litGoal = [...lit];
  const route = ids.map((): number => 0);
  type Job = { i: number; start: number; dur: number; done: boolean };
  const jobs: Job[] = [];
  let clock = 0;
  let runNo = 410;
  let cancel = () => {};
  const line = (cls: string, html: string) => {
    const li = document.createElement('li');
    li.className = cls;
    li.innerHTML = html;
    log.appendChild(li);
    return li;
  };
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const sent: Partial<Record<SectionId, HTMLLIElement>> = {};

  function handle(e: RunEvent) {
    if (e.kind === 'plan') {
      line('plan', `${config.text.plan} → ${e.route.map((id) => `<em>${id}</em>`).join(', ')}`);
    } else if (e.kind === 'dispatch') {
      const i = ids.indexOf(e.id);
      route[i] = 1;
      sent[e.id] = line('go', `<span>↗</span><span>${e.id}</span><span>…</span><span></span>`);
      if (!reduce) jobs.push({ i, start: clock, dur: config.results[e.id].ms / 1000, done: false });
    } else if (e.kind === 'return') {
      const i = ids.indexOf(e.id);
      litGoal[i] = 1;
      route[i] = 0.45;
      const li = sent[e.id];
      if (li) {
        li.className = 'ok';
        li.innerHTML = `<span>✓</span><span>${e.id}</span><span>${(e.ms / 1000).toFixed(2)}s</span><span>${e.tok} tok</span>`;
      }
      results[i]?.classList.add('on');
      const job = jobs.find((j) => j.i === i && !j.done);
      if (job) job.done = true;
      document.dispatchEvent(new CustomEvent('agent:tokens', { detail: e.tok }));
    } else {
      orch.dataset.state = 'done';
      st.textContent = config.text.done;
      line(
        'sum',
        `${esc(config.text.done)} · ${e.agents}/${e.agents} ${esc(config.text.agents)} · ${e.tok.toLocaleString('en')} tok · ${(e.ms / 1000).toFixed(1)}s`,
      );
    }
  }

  function run(task: TaskKey) {
    cancel();
    jobs.length = 0;
    for (const b of root.querySelectorAll<HTMLButtonElement>('[data-task]'))
      b.setAttribute('aria-pressed', String(b.dataset.task === task));
    log.textContent = '';
    runNo++;
    orch.dataset.state = 'running';
    st.textContent = `run #${runNo}`;
    for (const r of results) r.classList.remove('on');
    const events = planRun(task);
    const plan = events[0];
    ids.forEach((id, i) => {
      litGoal[i] = plan?.kind === 'plan' && plan.route.includes(id) ? 0.28 : 0.12;
      route[i] = 0;
    });
    line('plan', `› ${esc(config.tasks[task])}`);
    cancel = scheduleRun(events, handle, { instant: reduce });
  }
  for (const b of root.querySelectorAll<HTMLButtonElement>('[data-task]'))
    on(b, 'click', () => run(b.dataset.task as TaskKey));

  /** One packet to a constellation, lighting it (section steps elsewhere on the page). */
  function fire(id: SectionId) {
    const i = ids.indexOf(id);
    if (i < 0) return;
    route[i] = 1;
    if (reduce) {
      litGoal[i] = 1;
      route[i] = 0.45;
    } else jobs.push({ i, start: clock, dur: 0.8, done: false });
  }

  function tickRun(dt: number) {
    clock += dt;
    const pa = pkGeo.attributes.position as THREE.BufferAttribute;
    const aa = pkGeo.attributes.aA as THREE.BufferAttribute;
    pkAlpha.fill(0);
    for (const j of jobs) {
      const p = (clock - j.start) / j.dur;
      if (p >= 1) {
        if (!j.done) {
          j.done = true;
          litGoal[j.i] = Math.max(litGoal[j.i] as number, 1);
          route[j.i] = 0.45;
        }
        continue;
      }
      const c = centers[j.i] as THREE.Vector3;
      for (let k = 0; k < PACKETS; k++) {
        const t = Math.min(1, Math.max(0, p - k * 0.08));
        const o = j.i * PACKETS + k;
        pkPos[o * 3] = c.x * t;
        pkPos[o * 3 + 1] = c.y * t;
        pkPos[o * 3 + 2] = c.z * t;
        pkAlpha[o] = t > 0 ? 1 - k * 0.3 : 0;
      }
    }
    for (let i = jobs.length - 1; i >= 0; i--)
      if (jobs[i]?.done && clock - (jobs[i] as Job).start > 3) jobs.splice(i, 1);
    pa.needsUpdate = true;
    aa.needsUpdate = true;
    const k = Math.min(1, dt * (reduce ? 99 : 4));
    ids.forEach((_, i) => {
      lit[i] = (lit[i] as number) + ((litGoal[i] as number) - (lit[i] as number)) * k;
      uniforms.uLit.value[i] = lit[i] as number;
      const r = uniforms.uRoute.value[i] as number;
      uniforms.uRoute.value[i] = r + ((route[i] as number) - r) * Math.min(1, dt * 5);
    });
  }

  // ---------------------------------------------------------------- loop
  const v = new THREE.Vector3();
  const right = new THREE.Vector3();
  const origin = new THREE.Vector3();
  const project = (p: THREE.Vector3) => {
    v.copy(p).project(camera);
    return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H, behind: v.z > 1 };
  };
  let visible = true;
  let onScreen = true;
  let raf = 0;
  let t0 = performance.now();
  const running = () => visible && onScreen;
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

  function frame(now: number) {
    raf = 0;
    const dt = Math.min((now - t0) / 1000, 0.05);
    t0 = now;
    uniforms.uTime.value += reduce ? 0 : dt;
    uniforms.uReveal.value = Math.min(1, uniforms.uReveal.value + dt * 0.55);
    if (!dragging) {
      rig.theta += rig.vt;
      rig.phi = THREE.MathUtils.clamp(rig.phi + rig.vp, 0.35, 2.75);
      rig.vt *= 0.94;
      rig.vp *= 0.94;
      if (!reduce && active < 0 && Math.abs(rig.vt) < 0.0004) rig.theta += dt * 0.035;
    }
    const k = reduce ? 1 : 1 - 0.025 ** dt;
    rig.r += (goal.r - rig.r) * k * (rig.r > 300 ? 0.55 : 1);
    rig.target.lerp(goal.target, k);
    rig.ox += (goal.ox - rig.ox) * k;
    rig.oy += (goal.oy - rig.oy) * k;
    placeCamera();
    tickRun(dt);

    right.setFromMatrixColumn(camera.matrixWorld, 0);
    let best = -1;
    let bd = Number.POSITIVE_INFINITY;
    const proj = centers.map((c, i) => {
      const p = project(c);
      const edge = project(v.copy(c).addScaledVector(right, 12));
      const rad = Math.max(56, Math.hypot(edge.x - p.x, edge.y - p.y));
      const d = Math.hypot(p.x - pointer.x, p.y - pointer.y);
      if (!p.behind && d < rad && d < bd) {
        bd = d;
        best = i;
      }
      return { ...p, rad, depth: camera.position.distanceTo(c) };
    });
    hover = keyHover > -1 ? keyHover : dragging ? -1 : best;
    canvas.style.cursor = dragging ? 'grabbing' : hover > -1 ? 'pointer' : 'grab';
    uniforms.uHover.value = hover > -1 ? hover : -9;

    proj.forEach((p, i) => {
      const s = THREE.MathUtils.clamp(190 / p.depth, mobile() ? 0.85 : 0.62, 1.7);
      const o = p.behind ? 0 : THREE.MathUtils.clamp(1.6 - p.depth / 230, 0.25, 1);
      const item = items[i] as HTMLElement;
      const label = labels[i] as HTMLElement;
      item.style.transform = `translate(${p.x}px, ${p.y - p.rad * 0.75 - 10}px)`;
      label.style.setProperty('--s', s.toFixed(3));
      label.style.setProperty('--o', o.toFixed(3));
      label.classList.toggle('hot', hover === i || active === i);
      label.classList.toggle('off', active > -1 && active !== i);
      const res = results[i] as HTMLElement;
      const rw = res.offsetWidth;
      const rx = THREE.MathUtils.clamp(p.x - rw / 2, 12, W - rw - 12);
      res.style.transform = `translate(${rx}px, ${p.y + p.rad * 0.8}px)`;
      res.style.opacity = p.behind ? '0' : '';
    });

    const show = active > -1 ? active : hover;
    const placed: { x: number; y: number; w: number }[] = [];
    tokens.forEach((list, i) => {
      list.forEach((el, kk) => {
        let lit = i === show;
        if (lit) {
          const p = project(tokenStars[i]?.[kk] as THREE.Vector3);
          const w = el.offsetWidth || 90;
          if (
            placed.some((q) => Math.abs(q.y - p.y) < 24 && p.x < q.x + q.w + 6 && q.x < p.x + w + 6)
          )
            lit = false;
          else {
            placed.push({ x: p.x, y: p.y, w });
            el.style.transform = `translate(${p.x + 10}px, ${p.y}px) translateY(-50%)`;
          }
        }
        el.classList.toggle('on', lit);
      });
    });

    const pc = project(origin);
    core.style.transform = `translate(${pc.x + 22}px, ${pc.y - 8}px)`;
    const deg = (r: number) => ((((r * 180) / Math.PI) % 360) + 360) % 360;
    readout.textContent = `run #${runNo} · ${orch.dataset.state}\nsymbols ${(field.positions.length / 3).toLocaleString('en')} · clusters ${ids.length}\nθ ${deg(rig.theta).toFixed(1)}°  φ ${deg(rig.phi).toFixed(1)}°  r ${rig.r.toFixed(0)}`;

    renderer.render(scene, camera);
    if (running()) raf = requestAnimationFrame(frame);
  }

  hero.dataset.ready = 'true';
  setRunning();
  run('intro');

  return {
    run,
    fire,
    destroy() {
      cancel();
      ac.abort();
      io.disconnect();
      ro.disconnect();
      cancelAnimationFrame(raf);
      for (const el of made) el.remove();
      renderer.dispose();
      atlas.dispose();
    },
  };
}
