// node docs/mockups/bb-assets/build.mjs → docs/mockups/bb-about-nav.html (one file, nothing to load)
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('./', import.meta.url);
const pub = new URL('../../../public/', here);
const txt = (f) => readFileSync(new URL(f, here), 'utf8');
const data = (u, type) => `url("data:${type};base64,${readFileSync(u).toString('base64')}")`;
const css = txt('site.css').replace(/url\("\/fonts\/([^"]+)"\)/g, (_, f) => data(new URL(`fonts/${f}`, pub), 'font/woff2'));
const vars = [];
for (const s of ['d', 'm'])
  for (const n of ['about', 'about-low', 'profile', 'approach', 'goals'])
    vars.push(`--h-${s}-${n}:${data(new URL(`head-${s}-${n}.jpg`, here), 'image/jpeg')}`);
for (const [k, f] of [['profile', 'profile'], ['approach', 'network'], ['goals', 'compass']])
  vars.push(`--i-${k}:${data(new URL(`icons/${f}.svg`, pub), 'image/svg+xml')}`);
const doc = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>${css}</style><style>:root{${vars.join(';')}}${txt('inner.css')}</style></head><body data-v="__V__" data-t="__T__"><template>${txt('about.html')}</template><dialog class="reader port"><i class="rshade"></i><div class="rwin"><div class="rbar"><p class="crumb"></p><button class="ract" type="button" data-reader-back>← back</button><a class="ract" data-reader-page href="/">view full page ↗</a></div><div class="rport"><div class="parms"></div><span class="pl"></span><p class="pk"></p><p class="pt"></p></div><div class="rmain"><div class="rbody" tabindex="-1"></div></div></div></dialog><script>${txt('inner.js')}</script></body></html>`;
const fonts = css.match(/@font-face\s*\{[^}]*\}/g).join('\n');
const out = txt('about-nav.src.html')
  .replace('/*FONTS*/', () => fonts)
  .replace('/*DOC*/', () => JSON.stringify(doc).replaceAll('</script', '<\\/script').replaceAll('<!--', '<\\!--'));
writeFileSync(new URL('../bb-about-nav.html', here), out);
