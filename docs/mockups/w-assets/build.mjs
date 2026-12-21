// Packs the sketch into one file: node docs/mockups/w-assets/build.mjs → docs/mockups/w-galaxy-heads.html
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const here = import.meta.dirname;
const root = join(here, '../../..');
const pnpm = join(root, 'node_modules/.pnpm');
const rolldown = readdirSync(pnpm).find((d) => d.startsWith('rolldown@'));
const js = execFileSync('node', [join(pnpm, rolldown, 'node_modules/rolldown/bin/cli.mjs'), join(here, 'heads.src.js'), '--format', 'iife', '--minify'], { encoding: 'utf8', maxBuffer: 1e8 });
const code = js.slice(js.indexOf('(function'));
const icons = Object.fromEntries(readdirSync(join(root, 'public/icons')).filter((f) => f.endsWith('.svg')).map((f) => [f.slice(0, -4), `data:image/svg+xml;base64,${readFileSync(join(root, 'public/icons', f)).toString('base64')}`]));
const html = readFileSync(join(here, 'heads.src.html'), 'utf8')
  .replace(/url\("\.\.\/\.\.\/public\/([^"]+)"\)/g, (_, f) => `url("data:font/woff2;base64,${readFileSync(join(root, 'public', f)).toString('base64')}")`)
  .replace('<!-- build -->', () => `<script>window.ICONS=${JSON.stringify(icons)}</script>\n<script>${code.replaceAll('</script', '<\\/script')}</script>`);
writeFileSync(join(here, '../w-galaxy-heads.html'), html);
console.log(`${(html.length / 1024).toFixed(0)} kB`);
