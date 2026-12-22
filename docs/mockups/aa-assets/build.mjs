// Packs the sketch into one file: node docs/mockups/aa-assets/build.mjs → docs/mockups/aa-home-preview.html
// It is the approved sketch (z-assets) with other looks for the preview: every change to it is below.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const here = import.meta.dirname;
const mockups = join(here, '..');
const swap = (text, pairs) =>
  pairs.reduce((t, [a, b]) => {
    if (!t.includes(a)) throw new Error(`not found: ${a}`);
    return t.replace(a, () => b);
  }, text);

const js = swap(readFileSync(join(mockups, 'z-assets/diorama.src.js'), 'utf8'), [
  // gone from the site since; only the sketch's old "today" used it, and that one is not shown
  ['GLYPHS, labelY, PLACES', 'GLYPHS, PLACES'],
  ['labelY(x, p.y, w, h, sky, occupied)', 'p.y'],
  ['let wasLive = false,', `let look = 3;\n${readFileSync(join(here, 'preview.src.js'), 'utf8')}\nlet wasLive = false,`],
  ['(hover === i || opened)', '((look === 0 && (all || hover === i)) || opened)'],
  ['else if (/^[1-3]$/.test(e.key)) $(`[data-trip="${e.key}"]`).click();', ''],
  ['drawRings(dt, k, out, occupied);\n  let boxes', 'drawRings(dt, k, out, occupied); drawMinis(dt, occupied);\n  let boxes'],
  ['setPace(pace); setTrip(trip);', "setPace(pace); setTrip(trip); setLook(Number(params.get('look') ?? 3)); setAll(all); setFull(params.has('full'));"],
]);

const css = `
.pv,.pv-orbits{position:absolute;inset:0;z-index:4;pointer-events:none}
.pv-orbits{width:100%;height:100%;z-index:0}
.pv-orbits path{fill:none;stroke:color-mix(in srgb,var(--accent) 34%,transparent);stroke-width:1;stroke-dasharray:1;opacity:0}
.pv i{position:absolute;left:0;top:0;width:18px;height:18px;margin:-9px;opacity:0}
.pv i::before{content:"";position:absolute;inset:0;background:var(--accent);mask:var(--mono) center/contain no-repeat}
.full .pv i::before{background:var(--full) center/contain no-repeat;mask:none}
/* sin marco: una sombra del color del fondo lo separa de las estrellas */
:is([data-look="1"],[data-look="2"]) .pv i::after{content:"";position:absolute;inset:-11px;z-index:-1;background:radial-gradient(closest-side,var(--bg) 52%,transparent)}
[data-look="3"] .pv i{width:24px;height:24px;margin:-12px;background:color-mix(in srgb,var(--bg) 88%,transparent);border:1px solid color-mix(in srgb,var(--accent) 32%,transparent)}
[data-look="3"] .pv i::before{inset:4px}
/* su dibujo es ancho y fino: a la misma caja se ve la mitad de grande */
.pv i.aws::before{transform:scale(1.35)}
</style>`;
const icons = ['aws', 'graduation-cap', 'typescript'].map((n) => `--${n}:icon(${n});`).join('');
let html = readFileSync(join(mockups, 'z-assets/diorama.src.html'), 'utf8');
const strip = html.slice(html.indexOf('<div class="strip">'), html.indexOf('<div class="stage">'));
html = swap(html, [
  ['Z · Diorama para jugar', 'AA · La vista previa de la portada'],
  [html.slice(html.indexOf('<!-- Throwaway'), html.indexOf('-->') + 3), '<!-- Throwaway sketch: smaller looks for what a galaxy shows while it is pointed at. Live three.js, not production code. -->'],
  ['--profile:icon(profile)', `${icons}--profile:icon(profile)`],
  ['</style>', css],
  [strip, `<div class="strip">
  <div role="group" aria-label="Propuestas">
    <button data-look-to="0">0 · Mockup aprobado</button>
    <button data-look-to="1">1 · Logos sueltos</button>
    <button data-look-to="2">2 · En órbita</button>
    <button data-look-to="3">3 · Cuadros pequeños</button>
    <button data-full style="margin-left:auto;border:1px solid #3a4150">Color original (C)</button>
    <button data-all style="border:1px solid #3a4150">Ver todas (T)</button>
    <button data-spin style="border:1px solid #3a4150">Pausar giro (G)</button>
  </div>
  <p data-note></p>
  <div style="display:none"><button data-trip="1"></button><button data-go></button></div>
</div>
`],
  ['<div class="layer" aria-hidden="true"></div>', '<div class="layer" aria-hidden="true"></div>\n  <svg class="pv-orbits" aria-hidden="true"></svg>\n  <div class="pv" aria-hidden="true"></div>'],
]);

// z's own build packs it, from a copy beside it so its relative paths hold
const tmp = mkdtempSync(join(mockups, '.aa-'));
try {
  cpSync(join(mockups, 'z-assets/build.mjs'), join(tmp, 'build.mjs'));
  writeFileSync(join(tmp, 'build.mjs'), swap(readFileSync(join(tmp, 'build.mjs'), 'utf8'), [["'../z-home-diorama.html'", "'../aa-home-preview.html'"]]));
  writeFileSync(join(tmp, 'diorama.src.js'), js);
  writeFileSync(join(tmp, 'diorama.src.html'), html);
  console.log(execFileSync('node', [join(tmp, 'build.mjs')], { encoding: 'utf8' }).trim());
} finally {
  rmSync(tmp, { recursive: true });
}
