// Packs the sketch into one file: node docs/mockups/z-assets/build.mjs → docs/mockups/z-home-diorama.html
// The look is the site's own: the shaders are cut out of scene.ts and the styles out of global.css,
// so no proposal can drift from the elements of today's home.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const here = import.meta.dirname;
const root = join(here, '../../..');
const read = (...p) => readFileSync(join(root, ...p), 'utf8');
const cut = (text, from, to) => {
  const a = text.indexOf(from);
  const b = text.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error(`not found: ${from} … ${to}`);
  return text.slice(a, b);
};

const scene = read('src/scripts/constellation/scene.ts');
const shaders = cut(scene, 'const FRAG_COMMON', '// ================================================================ helpers');
const tmp = join(here, '.diorama.tmp.js');
writeFileSync(tmp, readFileSync(join(here, 'diorama.src.js'), 'utf8').replace('/* shaders */', () => shaders));
const pnpm = join(root, 'node_modules/.pnpm');
const rolldown = readdirSync(pnpm).find((d) => d.startsWith('rolldown@'));
let js;
try {
  js = execFileSync('node', [join(pnpm, rolldown, 'node_modules/rolldown/bin/cli.mjs'), tmp, '--format', 'iife', '--minify'], { encoding: 'utf8', maxBuffer: 1e8 });
} finally {
  rmSync(tmp);
}
const code = js.slice(js.indexOf('(function'));

const css = read('src/styles/global.css');
const site = [
  cut(css, ':root {', '}') + '}',
  cut(css, 'header.bar {', '.hero {'),
  cut(css, '.hero {', '/* the warp'),
  `${cut(css, '.flash {', '}')}}`,
  cut(css, '.layer {', '/* a star system is a chip'),
  cut(css, '.layer .arm {', '/* a galaxy\'s centre'),
].join('\n');
const font = (f) => `url("data:font/woff2;base64,${readFileSync(join(root, 'public/fonts', f)).toString('base64')}")`;
const html = readFileSync(join(here, 'diorama.src.html'), 'utf8')
  .replace(/font\(([^)]+)\)/g, (_, f) => font(f))
  .replace(/icon\(([^)]+)\)/g, (_, f) => `url('data:image/svg+xml;base64,${readFileSync(join(root, 'public/icons', `${f}.svg`)).toString('base64')}')`)
  .replace('/* site */', () => site)
  .replace('<!-- build -->', () => `<script>${code.replaceAll('</script', '<\\/script')}</script>`);
writeFileSync(join(here, '../z-home-diorama.html'), html);
console.log(`${(html.length / 1024).toFixed(0)} kB`);
