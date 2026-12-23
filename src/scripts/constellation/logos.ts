// A label's logo (`icons` in the config): beside its text, or on the planet that carries it.
import * as THREE from 'three';
import type { Config } from './config';
import type { Kit } from './kit';
import { initials } from './layout';

/** A planet's canvas (px), and the box its logo may fill. */
const N = 256;
const BOX = N * 0.72;
const FONT = '600 104px "JetBrains Mono"';

const square = () => {
  const c = document.createElement('canvas');
  c.width = c.height = N;
  return c;
};

export type Logos = ReturnType<typeof createLogos>;

export function createLogos(
  config: Pick<Config, 'icons' | 'mono' | 'orgs'>,
  colors: Kit['colors'],
) {
  const mono = new Set(config.mono);
  const maps = new Map<string, THREE.CanvasTexture>();

  /** The logo for a page's text, decorative: the text names it. A `mono` one is a silhouette in the
   * accent (a CSS mask), like the hero's preview row. */
  function mark(label: string): HTMLElement | null {
    const src = config.icons[label];
    if (!src) return null;
    if (mono.has(label)) {
      const el = document.createElement('span');
      el.className = 'ic ic-mono';
      el.style.setProperty('--i', `url(${src})`);
      el.setAttribute('aria-hidden', 'true');
      return el;
    }
    const img = document.createElement('img');
    img.className = 'ic';
    img.src = src;
    img.alt = '';
    img.decoding = 'async';
    return img;
  }

  return {
    mark,
    has: (label: string) => !!config.icons[label],
    /** Puts a label's logo, if it has one, before its text. */
    lead(node: HTMLElement, label: string, cls?: string) {
      const el = mark(label);
      if (!el) return;
      node.prepend(el);
      if (cls) node.classList.add(cls);
    },
    /** A planet's logo, drawn once into a square canvas over a dark patch that keeps the orbits off
     * it. Sized by area, so a wide logo is not a tiny one; without a logo, the label's initials. */
    texture(label: string): THREE.CanvasTexture {
      const src = config.icons[label];
      const letters = config.orgs[label] ?? initials(label);
      const key = src ?? `#${letters}`;
      const known = maps.get(key);
      if (known) return known;
      const canvas = square();
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      maps.set(key, tex);
      const paint = (logo: HTMLCanvasElement) => {
        const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
        const patch = ctx.createRadialGradient(N / 2, N / 2, N * 0.34, N / 2, N / 2, N / 2);
        patch.addColorStop(0, colors.bg);
        patch.addColorStop(1, `${colors.bg}00`);
        ctx.fillStyle = patch;
        ctx.fillRect(0, 0, N, N);
        ctx.drawImage(logo, 0, 0);
        tex.needsUpdate = true;
      };
      const logo = square();
      const ctx = logo.getContext('2d') as CanvasRenderingContext2D;
      if (src) {
        const img = new Image();
        img.onload = () => {
          const iw = img.naturalWidth || 1;
          const ih = img.naturalHeight || 1;
          const k = Math.min((BOX * 0.76) / Math.sqrt(iw * ih), BOX / Math.max(iw, ih));
          ctx.drawImage(img, (N - iw * k) / 2, (N - ih * k) / 2, iw * k, ih * k);
          if (mono.has(label)) {
            ctx.globalCompositeOperation = 'source-in';
            ctx.fillStyle = colors.accent;
            ctx.fillRect(0, 0, N, N);
          }
          paint(logo);
        };
        img.src = src;
      } else {
        const write = () => {
          ctx.font = `${FONT}, monospace`;
          ctx.fillStyle = colors.fg;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(letters, N / 2, N / 2 + 6);
          paint(logo);
        };
        void document.fonts.load(FONT).then(write, write);
      }
      return tex;
    },
  };
}
