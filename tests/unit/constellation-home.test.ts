import { describe, expect, it } from 'vitest';
import type { SectionId } from '../../src/components/types';
import {
  boxOf,
  fitAt,
  GAL_R,
  type Home,
  labelScale,
  look,
  placesOf,
  ringAt,
  type Size,
  settleHome,
  standAt,
  TILE,
} from '../../src/scripts/constellation/home';
import { type Box, spiral, type Vec } from '../../src/scripts/constellation/layout';

const ids: SectionId[] = ['about', 'experience', 'projects', 'stack', 'contact'];
/** What surrounds each: its symbol and its name, in Spanish, as a browser measures them. */
const RINGS: Size[][] = [
  [
    [63, 54],
    [77, 54],
    [132, 67],
  ],
  [
    [132, 67],
    [132, 67],
    [106, 54],
  ],
  [
    [113, 54],
    [99, 54],
    [102, 54],
    [38, 54],
    [70, 54],
  ],
  [
    [132, 67],
    [116, 54],
    [61, 54],
    [70, 54],
    [93, 54],
  ],
  [
    [53, 54],
    [34, 54],
    [50, 54],
    [61, 54],
  ],
];
// the Spanish names, as a browser measures them (the longest of the two languages)
const LARGE: Size[] = [
  [97, 68],
  [124, 68],
  [113, 68],
  [125, 68],
  [105, 68],
];
const SMALL: Size[] = [
  [74, 68],
  [95, 68],
  [86, 68],
  [95, 68],
  [80, 68],
];
type Case = { w: number; h: number; top: number; bottom: number; window: number; core: Size };
const screen = (
  w: number,
  h: number,
  top: number,
  bottom: number,
  core: Size,
  window = h,
): Case => ({
  w,
  h,
  top,
  bottom,
  window,
  core,
});
const SCREENS: Case[] = [
  screen(1440, 900, 66, 827, [239, 151]),
  screen(1280, 800, 66, 692, [215, 140]),
  screen(1920, 1080, 66, 1007, [256, 160]),
  screen(3440, 1440, 66, 1367, [256, 160]),
  screen(1366, 768, 66, 660, [229, 147]),
  screen(1024, 768, 66, 660, [207, 128]),
  screen(1351, 640, 66, 492, [229, 147], 600),
  screen(768, 1024, 90, 916, [207, 124]),
  screen(600, 700, 90, 592, [175, 108]),
  screen(430, 932, 90, 824, [175, 108]),
  screen(390, 844, 90, 736, [175, 108]),
  screen(375, 667, 90, 559, [175, 108]),
  screen(320, 568, 91, 460, [175, 108]),
  screen(829, 640, 90, 282, [207, 124], 390),
];
const name = (c: Case) => `${c.w}×${c.h}`;
const homeOf = ({ w, h, top, bottom, window }: Case) => {
  // as screen.ts looks down: the middle of the free sky, or the dock's half on a wide screen
  const oy = w < h || h > window ? (h - top - bottom) / 2 + (w < 600 ? 24 : 0) : 0;
  return settleHome(ids, { w, h }, { top, bottom }, oy);
};
const names = (c: Case) => (c.w < 768 ? SMALL : LARGE);

const slim = (b: Box, x: number, y: number): Box => ({
  x: b.x + x,
  y: b.y + y,
  w: b.w - 2 * x,
  h: b.h - 2 * y,
});
const hit = (a: Box, b: Box) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
/** The home with the camera at (`th`, `ph`): its names and its centre, without their padding. */
function seen(c: Case, home: Home, th: number, ph: number) {
  const view = { ...home.view, th, ph, r: home.view.r * fitAt(home, th, ph, names(c)) };
  const see = look(view, home.screen);
  const at = standAt(home, th);
  const o = see([0, 0, 0]);
  const core = { x: o.x - c.core[0] / 2, y: o.y - c.core[1] / 2, w: c.core[0], h: c.core[1] };
  const boxes = at.map((p, i): Box => {
    const q = see(p);
    const s = labelScale(c.w, q.dist, home.spots[i]?.k ?? 1);
    const [w, h] = names(c)[i] as Size;
    return { x: q.x - (w * s) / 2, y: q.y - (h * s) / 2, w: w * s, h: h * s };
  });
  return { see, at, boxes, core: slim(core, 28, 18) };
}
/** Every way the camera can look, `turns` round and five heights. */
function* views(home: Home, turns: number) {
  const { th, lo, hi, yaw } = home.cam;
  for (let j = 0; j < 5; j++)
    for (let i = 0; i < turns; i++)
      yield {
        th: yaw ? th - yaw + (2 * yaw * i) / (turns - 1) : th + (i * Math.PI * 2) / turns,
        ph: lo + ((hi - lo) * j) / 4,
      };
}

describe('the home at rest', () => {
  it.each(SCREENS)('shows each galaxy at its place on $w×$h', (c) => {
    const home = homeOf(c);
    const places = placesOf(home.shape, c.w < c.h);
    const see = look(home.view, home.screen);
    const wide = Math.min(c.w, c.h * 1.75);
    for (const { id, at, k } of home.spots) {
      const p = see(at);
      expect(p.x, id).toBeCloseTo(c.w / 2 + (places[id].x - 0.5) * wide, 3);
      expect(p.y, id).toBeCloseTo(c.top + places[id].y * (c.bottom - c.top), 3);
      // near one plane, and none much larger or smaller than another
      expect(Math.abs(at[1])).toBeLessThan(4.001);
      expect(k).toBeGreaterThan(0.6);
      expect(k).toBeLessThan(1.6);
    }
    expect(standAt(home, home.cam.th).flat()).toEqual(
      home.spots.flatMap((g) => g.at.map((x) => expect.closeTo(x, 6))),
    );
  });
});

describe('the home from every side', () => {
  it.each(SCREENS)('keeps its names clear and on screen on $w×$h', (c) => {
    const home = homeOf(c);
    for (const { th, ph } of views(home, 180)) {
      const { boxes, core } = seen(c, home, th, ph);
      const where = `${name(c)} th ${th.toFixed(2)} ph ${ph.toFixed(2)}`;
      const text = boxes.map((b) => slim(b, 12, 10));
      text.forEach((b, i) => {
        expect(hit(b, core), `${ids[i]} on the centre, ${where}`).toBe(false);
        for (let j = i + 1; j < text.length; j++)
          expect(hit(b, text[j] as Box), `${ids[i]} on ${ids[j]}, ${where}`).toBe(false);
      });
      for (const b of boxes) {
        expect(b.x, where).toBeGreaterThanOrEqual(0);
        expect(b.x + b.w, where).toBeLessThanOrEqual(c.w);
        expect(b.y, where).toBeGreaterThanOrEqual(c.top - 8);
        expect(b.y + b.h, where).toBeLessThanOrEqual(c.bottom + 8);
      }
    }
  });

  it('goes round without a jump', () => {
    for (const c of SCREENS) {
      const home = homeOf(c);
      for (const { th } of views(home, 120)) {
        const [a, b] = [standAt(home, th), standAt(home, th + 0.002)];
        a.forEach((p, i) => {
          const q = b[i] as Vec;
          expect(Math.hypot(p[0] - q[0], p[2] - q[2]), name(c)).toBeLessThan(2);
        });
      }
    }
  });
});

describe('ringAt', () => {
  /** What surrounds galaxy `i`: a symbol and its name, or the symbol alone on a phone. */
  const around = (c: Case, home: Home, i: number, th: number, ph: number, t: number) => {
    const { see, at, boxes, core } = seen(c, home, th, ph);
    const p = at[i] as Vec;
    const { k = 1 } = home.spots[i] ?? {};
    const ring = RINGS[i] as Size[];
    const tips = ring.map((_, a) => {
      const [x, , z] = spiral(a, ring.length, 1.14, GAL_R * k, t);
      return see([p[0] + x, p[1], p[2] + z]);
    });
    const walls = [core, ...boxes.map((b) => slim(b, 2, 2))];
    // a phone, upright or on its side, shows the symbols alone
    const sizes = ring.map((s): Size => (c.w < 768 || c.window < 480 ? [TILE, TILE] : s));
    return {
      walls,
      sizes,
      put: (keys = tips.map(() => -1)) =>
        ringAt({ centre: see(p), tips, sizes, walls, screen: home.screen, sky: home.sky, keys }),
    };
  };

  it.each(SCREENS)('puts every element in the clear on $w×$h', (c) => {
    const home = homeOf(c);
    let t = 0;
    for (const { th, ph } of views(home, 24)) {
      t += 3.7;
      for (let i = 0; i < ids.length; i++) {
        const { put, walls, sizes } = around(c, home, i, th, ph, t);
        const at = put();
        const where = `${ids[i]} on ${name(c)}, th ${th.toFixed(2)} ph ${ph.toFixed(2)}`;
        // three at least; every one of them wherever a pointer is likely
        const shown = at.filter((p) => !p.none).length;
        expect(shown, where).toBeGreaterThanOrEqual(3);
        if (home.shape !== 'low' && home.shape !== 'slim') expect(shown, where).toBe(at.length);
        const bs = at.flatMap((p, a) => (p.none ? [] : [boxOf(p, sizes[a] as Size)]));
        bs.forEach((b, a) => {
          for (const o of [...walls, ...bs.slice(a + 1)]) expect(hit(b, o), where).toBe(false);
          expect(b.x, where).toBeGreaterThanOrEqual(0);
          expect(b.x + b.w, where).toBeLessThanOrEqual(c.w);
          expect(b.y, where).toBeGreaterThanOrEqual(c.top);
          expect(b.y + b.h, where).toBeLessThanOrEqual(c.bottom);
        });
      }
    }
  });

  it('leaves an element where it is while the galaxy turns a little', () => {
    const c = SCREENS[0] as Case;
    const home = homeOf(c);
    const first = around(c, home, 2, 0.6, 0.92, 10).put();
    const next = around(c, home, 2, 0.6, 0.92, 10.1).put(first.map((p) => p.key));
    first.forEach((p, a) => {
      const q = next[a] as (typeof next)[number];
      expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeLessThan(6);
    });
  });

  it('keeps a nearby alternative after the obstacle that forced it disappears', () => {
    const ring = {
      centre: { x: 100, y: 100 },
      tips: [{ x: 180, y: 100 }],
      sizes: [[TILE, TILE] as Size],
      screen: { w: 260, h: 200 },
      sky: { top: 0, bottom: 200 },
      keys: [-1],
    };
    const walls = [{ x: 180, y: 77, w: 1, h: 1 }];
    const [moved] = ringAt({ ...ring, walls });
    const [best] = ringAt({ ...ring, walls: [] });
    expect(moved?.none).toBe(false);
    expect(moved?.key).not.toBe(best?.key);
    const [kept] = ringAt({ ...ring, walls: [], keys: [moved?.key ?? -1] });
    expect(kept?.key).toBe(moved?.key);
  });

  it('says so when there is no room', () => {
    const at = ringAt({
      centre: { x: 50, y: 50 },
      tips: [{ x: 60, y: 50 }],
      sizes: [[90, 90]],
      walls: [{ x: 0, y: 0, w: 100, h: 100 }],
      screen: { w: 100, h: 100 },
      sky: { top: 0, bottom: 100 },
      keys: [-1],
    });
    expect(at).toEqual([{ x: 50, y: 50, key: -1, none: true }]);
  });
});
