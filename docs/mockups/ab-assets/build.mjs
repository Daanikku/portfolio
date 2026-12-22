// Packs the sketch into one file: node docs/mockups/ab-assets/build.mjs → docs/mockups/ab-system-travel.html
// It is the site itself: the built Spanish home with drafts, and a copy of scene.ts with the trips
// of trips.src.ts.txt put in (every change is below). Nothing in src/ is touched. It patches scene.ts as
// it was before the dive was built there, so it only runs again from that commit (86dca83).
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const here = import.meta.dirname;
const root = join(here, '../../..');
const swap = (text, pairs) =>
  pairs.reduce((t, [a, b]) => {
    if (!t.includes(a)) throw new Error(`not found: ${a}`);
    return t.replace(a, () => b);
  }, text);

const work = mkdtempSync(join(root, 'docs/mockups/.ab-'));
const site = mkdtempSync(join(tmpdir(), 'ab-site-'));
let js;
try {
  execFileSync('pnpm', ['astro', 'build', '--outDir', site], { cwd: root, env: { ...process.env, PUBLIC_INCLUDE_DRAFTS: 'true' }, stdio: 'ignore' });
  cpSync(join(root, 'src'), join(work, 'src'), { recursive: true });
  const dir = join(work, 'src/scripts/constellation');
  const scene = swap(readFileSync(join(dir, 'scene.ts'), 'utf8'), [
    // galaxy points: a size that ignores the world growing, a fade, and the run of light
    ['uniform float uArmSel, uArmDim, uWind, uSpin, uZoom, uShow, uMin, uCore;', 'uniform float uArmSel, uArmDim, uWind, uSpin, uZoom, uShow, uMin, uCore, uGrow, uFade, uRun, uTrip, uWave, uLime;'],
    ['float dist = max(-mv.z, .1) / uZoom;\n    float rev', 'float dist = max(-mv.z / uGrow, .1) / uZoom;\n    float rev'],
    ['    vNear = aCode * max(uGlyph', '    pulse = mix(pulse, on * (smoothstep(.05, 0., abs(u - uRun)) + .35 * step(u, uRun)), step(-1., uRun));\n    vNear = aCode * max(uGlyph'],
    // inside the disc its dust stays fine, and what is far steps back behind the star ahead
    ['uMin * uPx * (1. + vNear * 3.), 72. * uPx);', 'uMin * uPx * (1. + vNear * 3.), mix(72., mix(9., 58., vNear), uTrip) * uPx);'],
    ['vA = uShow * mix(uCore', 'vA = uFade * mix(1., .62, uTrip * smoothstep(10., 40., dist)) * uShow * mix(uCore'],
    ['uWind: { value: ARM_WIND },', 'uWind: { value: ARM_WIND }, uGrow: { value: 1 }, uFade: { value: 1 }, uRun: { value: -9 }, uTrip: { value: 0 }, uWave: { value: -99 }, uLime: { value: 0 },'],
    // 6 · the wave: a front leaves the star, lifts and changes the glyphs it crosses, and leaves them lime
    ['    vec4 mv = modelViewMatrix * vec4(p, 1.);\n    float dist = max(-mv.z / uGrow', `    float wave = 0., done = 0.;
    if (uWave > -50.) {
      float wd = length(p.xz - uFocus.xz), band = uWave * .13 + .15;
      wave = smoothstep(band, 0., abs(wd - uWave)) * uLime;
      done = smoothstep(uWave, uWave - band, wd) * uLime;
      p.y += wave * uWave * .16;
    }
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    float dist = max(-mv.z / uGrow`],
    ['vHot = pulse; vGlyph = aGlyph;', 'if (uWave > -50.) { vA *= mix(.6, 1.15, done) + wave * 1.5; pulse *= .15; } vHot = max(pulse, max(wave, done * .62)); vGlyph = wave > .05 ? mod(aGlyph + floor(uWave * .45 + aPhase * 3.), ${GLYPHS.length}.) : aGlyph;'],
    ['    renderer.render(scene, camera);\n    if (running())', '    renderer.render(scene, camera);\n    drawLens();\n    if (running())'],
    // sprites: the belt is as small as its system
    ['uniform float uTime, uPx, uFar, uAlpha, uWarp, uZoom;', 'uniform float uTime, uPx, uFar, uAlpha, uWarp, uZoom, uGrow;'],
    ['gl_PointSize = min(aSize * uPx * (300. / dist)', 'gl_PointSize = min(aSize * uGrow * uPx * (300. / dist)'],
    ['uAlpha: { value: uniforms.alpha ?? 1 },', 'uAlpha: { value: uniforms.alpha ?? 1 }, uGrow: { value: 1 },'],
    ['    camera.lookAt(t);\n    const tan', '    camera.lookAt(t);\n    if (roll) camera.rotateZ(roll);\n    const tan'],
    ['  let planets: Planet[] = [];', '  let roll = 0;\n  let planets: Planet[] = [];'],
    ['  function openPanel(el: HTMLElement) {', `${readFileSync(join(here, 'trips.src.ts.txt'), 'utf8')}\n  function openPanel(el: HTMLElement) {`],
    ['anim = { f, dur, from, to, t: 0, done };', 'anim = { f, dur: dur / (ab.speed ?? 1), from, to, t: 0, done };'],
    // in
    ['    const swirl = swirlF(i, sys.pos.clone(), r0);\n    play(', `    kindNow = ab.kind;
    const T = TRIPS[kindNow] as (typeof TRIPS)[number];
    trip = kindNow ? tripFor(kindNow, sys, { th: rig.th, ph: rig.ph, r: r0 }) : null;
    const swirl = trip ? tripF(i, trip, T.go, T.trail) : swirlF(i, sys.pos.clone(), r0);
    play(`],
    ['if (p >= 1 - RIDE_DELAY / 1000 / WELL) open();', 'if (p >= 1 - (RIDE_DELAY / 1000 / T.go) * (ab.speed ?? 1) && ab.hold == null) open();'],
    ['      WELL,\n      0,\n      1,\n      () => {', '      T.go,\n      0,\n      1,\n      () => {\n        if (trip) tripEnd(i, 2);'],
    // and back: as it came, but never round the core again
    ['      const swirl = swirlF(i, (sys as GalaxySystem & { pos: THREE.Vector3 }).pos.clone(), r0);', `      const T = TRIPS[kindNow] as (typeof TRIPS)[number];
      const S0 = sys as GalaxySystem & { pos: THREE.Vector3 };
      if (trip && kindNow === 3) trip = tripFor(1, S0, trip.from);
      const swirl = trip ? tripF(i, trip, T.back, T.trail, true) : swirlF(i, S0.pos.clone(), r0);
      const grown = !!trip;`],
    ['          swirl(p);\n          const w = ease(sm(0.6, 1, p));', '          swirl(p);\n          const w = grown ? ease(sm(0.72, 1, p)) : ease(sm(0.6, 1, p));'],
    ['        1.5,\n        1,\n        0,\n        () => {\n          systemGroup.visible = false;', '        T.back,\n        1,\n        0,\n        () => {\n          if (grown) tripEnd(i, 1);\n          systemGroup.visible = false;'],
    ["const swirl = get(D.pts, 'uSwirl');", "const swirl = Math.max(get(D.pts, 'uSwirl'), tripFade);"],
    ['anim.t = Math.min(1, anim.t + Math.min(0.25, raw) / anim.dur);', 'anim.t = ab.hold ?? Math.min(1, anim.t + Math.min(0.25, raw) / anim.dur);'],
    ['export function startConstellation(', 'const ab = (window as any).ab;\nexport function startConstellation('],
    ['  show(0);\n  setRunning();', `  Object.assign(ab, {
    level: () => (anim ? -1 : reader.isOpen ? 2 : state.lv),
    enter: (sec: string) => enterGalaxy(ids.indexOf(sec as SectionId)),
    go: (label: string) => {
      const s = detail(state.sec).systems.find((x) => x.label === label) ?? detail(state.sec).systems[0];
      if (s) enterSystem(s);
    },
    leave: () => reader.close(),
    systems: () => detail(state.sec).systems.map((s) => s.label),
    progress: () => (anim ? anim.t : -1),
  });
  show(0);
  setRunning();`],
  ]);
  writeFileSync(join(dir, 'scene.ts'), scene);
  // a page with no server: a link is the site's own unless it names another host
  const reader = readFileSync(join(dir, 'reader.ts'), 'utf8')
    .replace('url && url.origin === location.origin', "url && !/^https?:/.test(a?.getAttribute('href') ?? '')")
    .replace('if (url.origin !== location.origin) return;', "if (/^(https?|mailto):/.test(a.getAttribute('href') ?? '')) return;");
  writeFileSync(join(dir, 'reader.ts'), reader);
  writeFileSync(join(work, 'main.ts'), `import { startConstellation } from './src/scripts/constellation/scene';
const root = document.querySelector('[data-constellation]') as HTMLElement;
document.fonts.ready.then(() => startConstellation(root, JSON.parse(root.dataset.config as string)));`);
  const pnpm = join(root, 'node_modules/.pnpm');
  const rolldown = readdirSync(pnpm).find((d) => d.startsWith('rolldown@'));
  js = execFileSync('node', [join(pnpm, rolldown, 'node_modules/rolldown/bin/cli.mjs'), join(work, 'main.ts'), '--format', 'iife', '--minify'], { encoding: 'utf8', maxBuffer: 1e8 });
  js = js.slice(js.indexOf('(function'));

  const file = (p) => readFileSync(join(site, p));
  const uri = (p) => `data:${p.endsWith('.svg') ? 'image/svg+xml' : p.endsWith('.webp') ? 'image/webp' : 'font/woff2'};base64,${file(p).toString('base64')}`;
  const seen = new Map();
  const inline = (t) => t.replace(/\/(?:icons|fonts|_astro)\/[\w.-]+\.(?:svg|woff2|webp)/g, (p) => {
    if (!existsSync(join(site, p))) return p;
    if (!seen.has(p)) seen.set(p, uri(p));
    return seen.get(p);
  });
  const css = readdirSync(join(site, '_astro')).filter((f) => f.endsWith('.css')).map((f) => file(`_astro/${f}`).toString()).join('\n');
  const main = (p) => file(p).toString().match(/<main[\s\S]*<\/main>/)[0].replace(/<script[\s\S]*?<\/script>/g, '');
  const pages = Object.fromEntries(['about', 'projects', ...readdirSync(join(site, 'es/projects'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => `projects/${d.name}`)].map((p) => [`/es/${p}/`, main(`es/${p}/index.html`)]));
  const home = file('es/index.html').toString()
    .replace(/<link[^>]*>/g, '')
    .replace(/<script[^>]*(?:src=|ld\+json)[^>]*>[\s\S]*?<\/script>/g, '')
    .replace(/<script[^>]*>(?:(?!<\/script>)[\s\S])*(?:vercel|insights)(?:(?!<\/script>)[\s\S])*<\/script>/gi, '')
    .replaceAll('href="/es/#', 'href="#');
  const shim = `<script>window.ab=Object.assign({kind:1,speed:1,hold:null},parent.abState);
history.pushState=history.replaceState=()=>{};
const PAGES=${JSON.stringify(pages).replaceAll('</script', '<\\/script')};
window.fetch=async(u)=>{const h=PAGES[String(u)];return{ok:!!h,status:h?200:404,text:async()=>h}};
addEventListener('keydown',(e)=>parent.abKey?.(e));</script>`;
  const inner = inline(home.replace('</head>', () => `<style>${css}</style>${shim}</head>`)).replace('</body>', () => `<script>${js.replaceAll('</script', '<\\/script')}</script></body>`);
  const html = readFileSync(join(here, 'travel.src.html'), 'utf8')
    .replace(/font\(([^)]+)\)/g, (_, f) => `url("${uri(`fonts/${f}`)}")`)
    .replace('/* site */', () => JSON.stringify(inner).replaceAll('<', '\\u003c'));
  writeFileSync(join(here, '../ab-system-travel.html'), html);
  console.log(`${(html.length / 1024).toFixed(0)} kB`);
} finally {
  rmSync(work, { recursive: true });
  rmSync(site, { recursive: true });
}
