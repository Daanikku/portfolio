// ------------------------------------------------------------ the preview's looks (aa-home-preview.html)
// Three logos a visitor knows without a caption, at three looks; 0 is the approved sketch as it was.
const LOGOS = {
  about: ['profile', 'network', 'compass'],
  experience: ['google-icon', 'aws', 'graduation-cap'],
  projects: ['bot', 'gamepad-2', 'linux-tux'],
  stack: ['python', 'typescript', 'nestjs'],
  contact: ['mail', 'github', 'linkedin'],
};
const LOOKS = {
  0: 'El mockup que aprobaste: cuadros de 34 px, con título y hasta cinco por galaxia.',
  1: 'Tres logos sin marco, de 18 px, en la punta de los brazos. Giran con la galaxia, como si fueran sus estrellas.',
  2: 'Tres logos de 18 px sobre una órbita fina en el plano del disco. Dan la vuelta despacio y se atenúan al pasar por detrás.',
  3: 'Los cuadros del mockup aprobado, a 24 px, sin título y solo tres.',
};
const SIZE = { 1: 18, 2: 18, 3: 24 }, REACH = { 1: 1, 3: 1.14 }, ORBIT = 1.12, LAP = 48;
const NS = 'http://www.w3.org/2000/svg', pv = $('.pv'), paths = $('.pv-orbits');
const minis = SEC.map((s) => {
  const path = document.createElementNS(NS, 'path'); path.setAttribute('pathLength', '1'); paths.append(path);
  return { q: 0, path, els: LOGOS[s.id].map((name) => {
    const el = document.createElement('i');
    el.className = name; el.style.setProperty('--mono', `var(--${name === 'typescript' ? 'typescript-mono' : name})`); el.style.setProperty('--full', `var(--${name})`);
    pv.append(el);
    return { el, x: 0, y: 0, key: -1, dim: 1 };
  }) };
});
let all = params.has('all');
function setLook(n) {
  look = n; document.documentElement.dataset.look = n; $('[data-note]').textContent = LOOKS[n];
  for (const b of document.querySelectorAll('[data-look-to]')) b.setAttribute('aria-pressed', String(Number(b.dataset.lookTo) === n));
  for (const m of minis) { m.q = 0; for (const o of m.els) o.key = -1; }
}
const setAll = (on) => { all = on; $('[data-all]').setAttribute('aria-pressed', String(on)); };
const setFull = (on) => { document.documentElement.classList.toggle('full', on); $('[data-full]').setAttribute('aria-pressed', String(on)); };
for (const b of document.querySelectorAll('[data-look-to]')) b.addEventListener('click', () => setLook(Number(b.dataset.lookTo)));
$('[data-all]').addEventListener('click', () => setAll(!all));
$('[data-full]').addEventListener('click', () => setFull(!document.documentElement.classList.contains('full')));
addEventListener('keydown', (e) => {
  if (/^[0-3]$/.test(e.key)) setLook(Number(e.key));
  if (e.key.toLowerCase() === 't') setAll(!all);
  if (e.key.toLowerCase() === 'c') $('[data-full]').click();
});

const at3 = (g, a, r) => project(g.group.localToWorld(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)));
/** Each logo by its arm's end, or as near as there is room (ringAt's own rule, for a square and no name). */
function spots(g, els, size, reach, walls) {
  const c = project(g.c), pick3 = g.sec.arms === 5 ? [0, 2, 3] : [0, 1, 2], n = g.sec.arms === 5 ? 5 : 3;
  const tips = pick3.map((a) => { const p = project(g.group.localToWorld(new THREE.Vector3(...spiral(a, n, reach, GAL_R, g.t)))); return { x: p.x - c.x, y: p.y - c.y }; });
  const taken = [];
  return tips.map((t, i) => {
    let best = null;
    TURNS.forEach((d, k) => OUT.forEach((r, m) => {
      const key = k * 10 + m, cost = Math.abs(d) / 60 + (r - 1) * 2.4 - (els[i].key === key ? 0.12 : 0);
      if (best && cost >= best.cost) return;
      const w = (d * Math.PI) / 180, x = c.x + (t.x * Math.cos(w) - t.y * Math.sin(w)) * r, y = c.y + (t.x * Math.sin(w) + t.y * Math.cos(w)) * r;
      const box = { x: x - size / 2 - 6, y: y - size / 2 - 6, w: size + 12, h: size + 12 };
      if (box.x < 4 || box.x + box.w > W - 4 || box.y < sky.top || box.y + box.h > sky.bottom) return;
      if (walls.some((b) => crash(box, b)) || taken.some((b) => crash(box, b))) return;
      best = { x, y, cost, key, box, dx: x - c.x - t.x, dy: y - c.y - t.y };
    }));
    if (best) taken.push(best.box);
    return best ?? { ...c, key: -1, none: true };
  });
}
function drawMinis(dt, occupied) {
  const soft = (b) => (reduce ? 1 : 1 - b ** dt);
  minis.forEach((m, i) => {
    const on = look > 0 && at < 0 && !drag && (all || hover === i), g = galaxies[i], size = SIZE[look] ?? 18;
    m.q = clamp(m.q + ((on ? 1 : -1) * dt) / (reduce ? 1e-4 : on ? 0.45 : 0.22), 0, 1);
    if (!m.q || !look) { m.q = 0; m.path.style.opacity = 0; for (const o of m.els) o.el.style.opacity = 0; return; }
    const own = occupied[i + 1], oc = { x: own.x + own.w / 2, y: own.y + own.h / 2 }, far = camera.position.distanceTo(g.c);
    const walls = wallsOf(i, occupied);
    let to;
    if (look === 2) {
      to = m.els.map((_, a) => {
        const w = (a / 3) * TAU + (time / LAP) * TAU + i, p = at3(g, w, GAL_R * ORBIT);
        const v = g.group.localToWorld(new THREE.Vector3(Math.cos(w) * GAL_R * ORBIT, 0, Math.sin(w) * GAL_R * ORBIT));
        const depth = clamp((far - camera.position.distanceTo(v)) / (GAL_R * g.k * ORBIT), -1, 1);
        const box = { x: p.x - size / 2, y: p.y - size / 2, w: size, h: size };
        return { ...p, dim: walls.some((b) => crash(box, b)) ? 0 : 0.8 + depth * 0.2, s: 1 + depth * 0.14 };
      });
      m.path.setAttribute('d', `M${Array.from({ length: 73 }, (_, n) => { const p = at3(g, (n / 72) * TAU, GAL_R * ORBIT); return `${p.x.toFixed(1)} ${p.y.toFixed(1)}`; }).join('L')}Z`);
      m.path.style.strokeDashoffset = 1 - ease(m.q); m.path.style.opacity = m.q;
    } else {
      m.path.style.opacity = 0;
      to = spots(g, m.els, size, REACH[look], walls);
    }
    m.els.forEach((o, a) => {
      const p = to[a], k = o.key === -1 || look === 2 ? 1 : soft(0.02);
      // it stays on its arm's end whatever turns: only the step aside from it is eased
      const dx = p.dx ?? 0, dy = p.dy ?? 0;
      o.dx = lerp(o.dx ?? dx, dx, k); o.dy = lerp(o.dy ?? dy, dy, k); o.x = p.x - dx + o.dx; o.y = p.y - dy + o.dy; o.key = p.key ?? 0;
      o.dim += ((p.none ? 0 : p.dim ?? 1) - o.dim) * soft(0.01);
      const e = ease(clamp(m.q * 1.35 - (a / 3) * 0.35, 0, 1));
      o.el.style.transform = `translate(${lerp(oc.x, o.x, e).toFixed(1)}px, ${lerp(oc.y, o.y, e).toFixed(1)}px) scale(${(lerp(0.4, 1, e) * (p.s ?? 1)).toFixed(3)})`;
      o.el.style.opacity = (e * o.dim).toFixed(3);
      o.box = p.none ? null : { x: p.x - size / 2, y: p.y - size / 2, w: size, h: size };
    });
  });
}
/** Every galaxy previewed all the way round: logos over a name, over each other, off the sky, or missing. */
/** How far each logo is drawn from its arm's end now (px). */
window.offTips = () => minis.map((m) => m.els.map((o) => Math.round(Math.hypot(o.dx, o.dy))));
window.sweepMinis = () => {
  const m = M(), res = {}, was = [rig.th, rig.ph], ts = galaxies.map((g) => g.t), t = time;
  for (const n of [1, 3]) {
    const r = { views: 0, missing: 0, far: 0 };
    for (let j = 0; j < 3; j++) for (let i = 0; i < 60; i++) {
      rig.th = m.th + (i * TAU) / 60; rig.ph = lerp(m.lo, m.hi, j / 2);
      setCamera(rig.th, rig.ph, baseR() * fitAt(rig.th, rig.ph));
      for (const g of galaxies) { g.c.copy(g.home); g.group.position.copy(g.c); g.group.quaternion.copy(g.rest); g.t = ts[g.i] + i * 3.7; g.group.updateMatrixWorld(); }
      const { out, occupied } = layout(1);
      for (const g of galaxies) {
        const ps = spots(g, [{}, {}, {}], SIZE[n], REACH[n], wallsOf(g.i, occupied)), c = project(g.c); r.views++;
        r.missing += ps.filter((p) => p.none).length;
        r.far = Math.max(r.far, ...ps.map((p) => Math.round((Math.hypot(p.x - c.x, p.y - c.y) / out[g.i].rad) * 100) / 100));
      }
    }
    res[n] = r;
  }
  galaxies.forEach((g) => { g.t = ts[g.i]; }); [rig.th, rig.ph] = was; time = t;
  return res;
};
