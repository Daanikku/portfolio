// node docs/mockups/cc-assets/build.mjs → docs/mockups/cc-about-travel.html (one file, nothing to load)
// The sketch is the site itself: the built home (dist/, `PUBLIC_INCLUDE_DRAFTS=true pnpm build`) in
// one file, with a copy of its scene whose `swap` is hop.src.txt. Nothing in src/ is touched.
// It needs the scene of before the flight was built (`swap`, now `fly`): the page it made is kept.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const here = import.meta.dirname;
const root = join(here, '../../..');
const read = (...p) => readFileSync(join(root, ...p), 'utf8');
const swapIn = (text, from, to) => {
  if (text.split(from).length !== 2) throw new Error(`not found once: ${from.slice(0, 80)}`);
  return text.replace(from, () => to);
};

const tmp = join(here, '.tmp');
rmSync(tmp, { recursive: true, force: true });
mkdirSync(join(tmp, 'scripts'), { recursive: true });
let js;
try {
  cpSync(join(root, 'src/scripts/constellation'), join(tmp, 'scripts/constellation'), { recursive: true });
  for (const d of ['data', 'i18n', 'site.ts']) cpSync(join(root, 'src', d), join(tmp, d), { recursive: true });
  const at = (f) => join(tmp, 'scripts/constellation', f);
  let s = readFileSync(at('scene.ts'), 'utf8');
  s = swapIn(s, 'function swap(r: Route) {', 'function cutTo(r: Route) {');
  s = swapIn(s, '  /** A link inside the window: travel on;', `${readFileSync(join(here, 'hop.src.txt'), 'utf8')}\n  /** A link inside the window: travel on;`);
  s = swapIn(s, 'tickHead(galPort, dt, raw);', 'tickHead(hopPort ?? galPort, dt, raw);');
  // framed in the sketch, the page has no address of its own: `spot` stands in for it
  s = s.replaceAll('window.location', 'location').replace(/\blocation\./g, 'spot.').replace(/\bhistory\.(push|replace)State/g, 'spot.go');
  s = swapIn(s, 'const ATLAS_N = 8;', "const spot = { hash: '#about/mi%20perfil', pathname: '/es/', search: '', go(_: unknown, __: string, url: string) { spot.hash = url.includes('#') ? url.slice(url.indexOf('#')) : ''; } };\nconst ATLAS_N = 8;");
  s = swapIn(s, "const tool = config.tools[url.searchParams.get('tool') ?? ''];", "if (url.hash) return parseHash(url.hash);\n    const tool = config.tools[url.searchParams.get('tool') ?? ''];");
  // opens on the window, without the way in
  s = swapIn(s, "  on(window, 'hashchange', fromHash);\n  fromHash();", "  on(window, 'hashchange', fromHash);\n  instant = true;\n  fromHash();\n  instant = false;");
  writeFileSync(at('scene.ts'), s);
  let r = readFileSync(at('reader.ts'), 'utf8');
  r = swapIn(r, '  fade(): void;', '  fade(): void;\n  recut(): void;\n  leave(): void;');
  r = swapIn(r, '    fade() {', `    recut: cut,
    leave() {
      dialog.classList.add('folding');
      requestAnimationFrame(track);
      foldTimer = window.setTimeout(() => {
        quiet = true;
        dialog.close();
      }, 320);
    },
    fade() {`);
  r = swapIn(r, 'if (url.origin !== location.origin) return;', '');
  writeFileSync(at('reader.ts'), r);
  writeFileSync(join(tmp, 'main.ts'), "import { bootConstellation } from './scripts/constellation/index';\nbootConstellation(document.querySelector('[data-constellation]') as HTMLElement);\n");
  const pnpm = join(root, 'node_modules/.pnpm');
  const rolldown = readdirSync(pnpm).findLast((d) => d.startsWith('rolldown@'));
  js = execFileSync('node', [join(pnpm, rolldown, 'node_modules/rolldown/bin/cli.mjs'), join(tmp, 'main.ts'), '--format', 'iife', '--minify'], { encoding: 'utf8', maxBuffer: 1e8 });
  js = js.slice(js.indexOf('(function'));
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

const uri = (path, type) => `data:${type};base64,${readFileSync(join(root, 'public', path)).toString('base64')}`;
const inline = (t) =>
  t
    .replace(/\/icons\/[\w.-]+\.svg/g, (f) => uri(f, 'image/svg+xml'))
    .replace(/\/fonts\/[\w.-]+\.woff2/g, (f) => uri(f, 'font/woff2'));
const PINS = `.hop-pins{position:absolute;inset:0;z-index:5;overflow:hidden;pointer-events:none}
.hop-pins span{position:absolute;left:0;top:0;opacity:0;white-space:nowrap;color:var(--fg);font:500 var(--fs-sm)/1.2 var(--font-mono);text-shadow:0 0 6px var(--bg),0 0 12px var(--bg)}
.hop-pins .to{color:var(--accent)}
.reader .rport .hop-pins{z-index:0}`;
let html = read('dist/es/index.html');
html = html
  .replace(/<link rel="(?:preload|icon|alternate|canonical)"[^>]*>/g, '')
  .replace(/<script type="module" src="\/_astro\/Constellation[^>]*><\/script>/, '')
  .replace(/<link rel="stylesheet" href="(\/_astro\/[^"]+)">/g, (_, f) => `<style>${read('dist', f)}</style>`);
html = inline(html).replace('</head>', () => `<style>${PINS}</style></head>`);
html = html.replace('</body>', () => `<script type="module">${js.replaceAll('</script', '<\\/script')}</script></body>`);
const fonts = inline(read('dist/_astro', readdirSync(join(root, 'dist/_astro')).find((f) => f.startsWith('BaseLayout'))).match(/@font-face\s*\{[^}]*\}/g).filter((f) => /jetbrains-mono-latin|inter-latin/.test(f)).join('\n'));
writeFileSync(join(here, '../cc-about-travel.html'), readFileSync(join(here, 'travel.src.html'), 'utf8').replace('/*FONTS*/', () => fonts).replace('/*DOC*/', () => JSON.stringify(html).replaceAll('</script', '<\\/script').replaceAll('<!--', '<\\!--')));
