// Packs the sketch into one file: node docs/mockups/u-assets/build.mjs → docs/mockups/u-galaxy-arms.html
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const here = import.meta.dirname;
const root = join(here, '../../..');
const pnpm = join(root, 'node_modules/.pnpm');
const rolldown = readdirSync(pnpm).find((d) => d.startsWith('rolldown@'));
const js = execFileSync('node', [join(pnpm, rolldown, 'node_modules/rolldown/bin/cli.mjs'), join(here, 'galaxies.src.js'), '--format', 'iife', '--minify'], { encoding: 'utf8', maxBuffer: 1e8 });
const code = js.slice(js.indexOf('(function'));
const html = readFileSync(join(here, 'galaxies.src.html'), 'utf8')
  .replace(/url\("\.\.\/\.\.\/public\/([^"]+)"\)/g, (_, f) => `url("data:font/woff2;base64,${readFileSync(join(root, 'public', f)).toString('base64')}")`)
  .replace(/<!-- built from[^\n]*\n<script src="[^"]+"><\/script>/, () => `<script>${code.replaceAll('</script', '<\\/script')}</script>`);
writeFileSync(join(here, '../u-galaxy-arms.html'), html);
console.log(`${(html.length / 1024).toFixed(0)} kB`);
