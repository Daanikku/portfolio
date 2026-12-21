// What a galaxy holds, shown round it while it is pointed at (docs/mockups/z-home-diorama.html):
// each element, a symbol and its name, comes out of the galaxy's name to the end of its arm. The
// elements are in the page (Constellation.astro), inside their galaxy's label.
import { type Placed, type Point, ringAt, type Screen, type Size, type Sky, TILE } from './home';
import type { Box } from './layout';

/** How long they take to come out and to go back (s), and how much of it the last one waits. */
const OUT = 0.38;
const IN = 0.22;
const STAGGER = 0.35;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

type Element = { el: HTMLElement; size: Size; key: number; x: number; y: number; none: boolean };

export function createPreview(items: readonly HTMLElement[], reduce: boolean) {
  const rings = items.map((li) => ({
    out: 0,
    measured: false,
    sats: [...li.querySelectorAll<HTMLElement>('.sat')].map(
      (el): Element => ({ el, size: [TILE, TILE], key: -1, x: 0, y: 0, none: true }),
    ),
  }));

  return {
    /** The names may have changed size (a font, a resize): measured again before they next show. */
    resize() {
      for (const r of rings) r.measured = false;
    },
    /** `on`: the galaxy pointed at, or -1. `walls`: what to keep clear of, `names` first of all;
     * `tips(i, n)`: where the arms of galaxy `i` end on screen, were they `n`. */
    tick(o: {
      dt: number;
      on: number;
      names: readonly Box[];
      core: Box;
      tips: (i: number, n: number) => { centre: Point; tips: Point[] };
      screen: Screen;
      sky: Sky;
    }) {
      const { dt, on, names, core, screen, sky } = o;
      rings.forEach((ring, i) => {
        const { sats } = ring;
        if (on !== i && ring.out === 0) return;
        const own = names[i] as Box;
        const from = { x: own.x + own.w / 2, y: own.y + own.h / 2 };
        if (on === i) {
          if (!ring.measured) {
            ring.measured = true;
            for (const e of sats) {
              const name = e.el.querySelector<HTMLElement>('b');
              // a phone hides the names
              const h = name?.offsetHeight ?? 0;
              e.size = h ? [Math.max(TILE, name?.offsetWidth ?? 0), TILE + 3 + h] : [TILE, TILE];
            }
          }
          const placed = ringAt({
            ...o.tips(i, sats.length),
            sizes: sats.map((e) => e.size),
            walls: [core, ...names],
            screen,
            sky,
            keys: sats.map((e) => e.key),
          });
          // they glide from one place to the next, and start from where the first one is
          const k = reduce || ring.out < 0.05 ? 1 : 1 - 0.02 ** dt;
          sats.forEach((e, a) => {
            const p = placed[a] as Placed;
            const fresh = e.none ? 1 : k;
            e.x += (p.x - from.x - e.x) * fresh;
            e.y += (p.y - from.y - e.y) * fresh;
            e.key = p.key;
            e.none = p.none;
          });
        }
        ring.out = reduce ? Number(on === i) : clamp01(ring.out + (on === i ? dt / OUT : -dt / IN));
        sats.forEach((e, a) => {
          const q = ease(clamp01(ring.out * (1 + STAGGER) - (a / sats.length) * STAGGER));
          e.el.style.transform = `translate(${(e.x * q).toFixed(1)}px, ${(e.y * q).toFixed(1)}px) scale(${(0.5 + q / 2).toFixed(3)})`;
          e.el.style.opacity = e.none ? '0' : q.toFixed(3);
        });
      });
    },
  };
}
