// The home's geometry (docs/mockups/z-home-diorama.html): the galaxies lie near one plane round
// the name and the camera goes round them. Pure like layout.ts: no DOM, no three.js. Everything
// is worked out from the free sky of the screen, so it can be checked from every angle.
import type { SectionId } from '../../components/types';
import { type Box, PLACES, type RestView, restingPlace, type Vec } from './layout';

export type Screen = { w: number; h: number };
export type Sky = { top: number; bottom: number };
export type Size = readonly [w: number, h: number];
export type Point = { x: number; y: number };
/** The home's compositions: a landscape screen, one with little height (a laptop's window), an
 * upright one, one as narrow as a small phone, and a phone on its side. */
export type Shape = 'wide' | 'short' | 'tall' | 'slim' | 'low';

const TAU = Math.PI * 2;
const tanOf = (deg: number) => Math.tan((deg * Math.PI) / 360);
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, t: number) => {
  const x = clamp((t - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};

/** The home's lens (degrees): the one a galaxy is seen through. `PLACES` was laid out with
 * `PLACE_LENS`, from `PLACE_R`. */
export const HOME_LENS = 30;
const PLACE_LENS = 50;
const PLACE_R = 165;
/** A small galaxy's radius, before its own scale (`Spot.k`). */
export const GAL_R = 25;
/** How much larger the galaxies are on a phone, whose camera stands further. */
const TALL = 1.3;
/** A free sky shorter than this (px) has no room for galaxies over and under the name. */
const LOW_SKY = 360;
/** With less than this (px), what turns in front of the name would touch it. */
const SHORT_SKY = 600;
/** An upright screen narrower than this (px) barely fits a name beside the centre. */
const SLIM = 360;

/** The camera at rest, and how far it tilts: from `lo`, almost overhead, to `hi`, where the
 * galaxies behind would reach the name. Past it, it gives a little (`give`) and comes back.
 * `yaw`: how far it turns each way, where a whole lap has no room. */
export type HomeCam = {
  th: number;
  ph: number;
  lo: number;
  hi: number;
  give: number;
  yaw?: number;
};
/** Its distance on a landscape screen; it stands further back on an upright one. */
const HOME_R = 292;
const CAM: Record<Shape, HomeCam> = {
  wide: { th: 0.6, ph: 0.92, lo: 0.1, hi: 1.2, give: 0.2 },
  short: { th: 0.6, ph: 0.92, lo: 0.1, hi: 1.05, give: 0.15 },
  tall: { th: 0.6, ph: 0.62, lo: 0.1, hi: 0.7, give: 0.2 },
  slim: { th: 0.6, ph: 0.5, lo: 0.3, hi: 0.56, give: 0.1 },
  low: { th: 0.6, ph: 1.22, lo: 1.18, hi: 1.26, give: 0.06, yaw: 0.16 },
};
/** The oval the galaxies go round as the camera turns, where standing still they would leave the
 * screen or cross the name: its radii (a share of the free sky's height; px across), and how
 * square it is (2 an ellipse, more a rounded box). None on a landscape screen: there they stand
 * still and only the camera moves. */
type Oval = { up: number; across: (s: Screen) => number; box: number };
const OVAL: Partial<Record<Shape, Oval>> = {
  short: { up: 0.33, across: ({ w, h }) => Math.min(w, h * 1.75) * 0.36, box: 2 },
  tall: { up: 0.33, across: ({ w }) => w / 2 - 50, box: 2 },
  slim: { up: 0.3, across: ({ w }) => w / 2 - 44, box: 5 },
};
/** How far each galaxy stands off the plane, so the set has some height when it turns. */
const HEIGHT: Record<SectionId, number> = {
  about: 3,
  experience: -4,
  projects: 4,
  stack: -3,
  contact: 2,
};

/** Where a galaxy rests, and its scale. The rest is its way round an upright screen's oval: its
 * angle and distance at rest (`a`, `r`), and its angle once they stand evenly apart (`even`). */
export type Spot = { id: SectionId; at: Vec; k: number; a: number; r: number; even: number };
export type Home = {
  shape: Shape;
  cam: HomeCam;
  /** The camera at rest, on this screen. */
  view: RestView;
  screen: Screen;
  sky: Sky;
  spots: Spot[];
  /** The oval on the plane: its radius along the screen's height, how much shorter it is across,
   * and `Oval.box`. */
  oval: { long: number; squeeze: number; box: number } | null;
};

export function shapeOf({ w, h }: Screen, sky: Sky): Shape {
  if (w < h) return w < SLIM ? 'slim' : 'tall';
  const free = sky.bottom - sky.top;
  if (free < LOW_SKY) return 'low';
  return free < SHORT_SKY ? 'short' : 'wide';
}

/** What the camera `view` sees: a point of the universe → its place on screen, how far ahead it
 * is and how far away. */
export function look(view: RestView, { w, h }: Screen) {
  const [st, ct] = [Math.sin(view.th), Math.cos(view.th)];
  const [sp, cp] = [Math.sin(view.ph), Math.cos(view.ph)];
  const px = h / 2 / view.tan;
  return ([x, y, z]: Vec) => {
    const out = x * ct + z * st;
    const far = view.r - (out * sp + y * cp);
    const across = x * st - z * ct;
    const up = y * sp - out * cp;
    return {
      x: w / 2 + (across * px) / far,
      y: h / 2 - (up * px) / far - view.oy,
      far,
      dist: Math.hypot(far, across, up),
    };
  };
}

/** Where the galaxies rest on a screen of this shape. */
export const placesOf = (shape: Shape, upright: boolean) =>
  PLACES[shape === 'slim' || shape === 'low' ? shape : upright ? 'tall' : 'wide'];

/** Puts the galaxies on the plane. Each rests where its `PLACES` spot meets it, at the size it has
 * there; `oy` is how far down the camera looks (px). */
export function settleHome(ids: readonly SectionId[], screen: Screen, sky: Sky, oy: number): Home {
  const { w, h } = screen;
  const shape = shapeOf(screen, sky);
  const cam = CAM[shape];
  const back = Math.max(1, h / w);
  const view: RestView = { r: HOME_R * back, th: cam.th, ph: cam.ph, tan: tanOf(HOME_LENS), oy };
  const eye: Vec = [
    view.r * Math.sin(view.ph) * Math.cos(view.th),
    view.r * Math.cos(view.ph),
    view.r * Math.sin(view.ph) * Math.sin(view.th),
  ];
  const see = look(view, screen);
  const [s, c] = [Math.sin(view.th), Math.cos(view.th)];
  const px = (view.r * view.tan) / (h / 2);
  const upright = w < h;
  const path = OVAL[shape];
  const long = ((sky.bottom - sky.top) * (path?.up ?? 0) * px) / Math.cos(view.ph);
  const oval = path ? { long, squeeze: long / (path.across(screen) * px), box: path.box } : null;
  const squeeze = oval?.squeeze ?? 1;
  const places = placesOf(shape, upright);
  const spots = ids.map((id): Spot => {
    const place = places[id];
    const p = restingPlace({ ...place, far: PLACE_R }, view, screen, sky);
    const t = (HEIGHT[id] - eye[1]) / (p[1] - eye[1]);
    const at = eye.map((e, i) => e + ((p[i] as number) - e) * t) as Vec;
    // as large as a galaxy at the place's own distance, through the lens it was laid out with
    const size = (see(at).far * view.tan) / (place.far * back * tanOf(PLACE_LENS));
    const [x, z] = [(at[0] * s - at[2] * c) * squeeze, at[0] * c + at[2] * s];
    return {
      id,
      at,
      k: size * (upright ? TALL : 1),
      a: Math.atan2(z, x),
      r: Math.hypot(x, z),
      even: 0,
    };
  });
  // evenly apart, in the order they already stand in and turned as little as possible
  const round = [...spots].sort((p, q) => p.a - q.a);
  const step = TAU / round.length;
  const base = round.reduce((sum, g, i) => sum + g.a - i * step, 0) / round.length;
  round.forEach((g, i) => {
    g.even = base + i * step;
  });
  return { shape, cam, view, screen, sky, spots, oval };
}

/** Where each galaxy stands with the camera at `th`: still, or going round the oval that fits the
 * screen. At rest they are always at rest. */
export function standAt(home: Home, th: number): Vec[] {
  const { oval, spots, cam } = home;
  if (!oval) return spots.map((g) => g.at);
  const [s, c] = [Math.sin(th), Math.cos(th)];
  const d = th - cam.th;
  const w = smooth(0.05, 0.75, Math.abs(d - Math.round(d / TAU) * TAU));
  return spots.map((g) => {
    const a = lerp(g.a, g.even, w) - d;
    const r = lerp(g.r, oval.long, w);
    const [u, v] = [Math.cos(a), Math.sin(a)];
    const n = lerp(2, oval.box, w);
    const out = r * (Math.abs(u) ** n + Math.abs(v) ** n) ** (-1 / n);
    const x = (u * out) / oval.squeeze;
    const z = v * out;
    return [s * x + c * z, g.at[1], -c * x + s * z];
  });
}

/** A name's scale: larger on a galaxy that is nearer. `dist` is the camera's, `k` the galaxy's. */
export const labelScale = (w: number, dist: number, k: number) =>
  w < 768 ? 1 : clamp((190 * k * tanOf(PLACE_LENS)) / (dist * tanOf(HOME_LENS)), 0.95, 1.28);

/** How much further back than at rest the camera stands at (`th`, `ph`) so that every name, and
 * most of every disc, stays in the free sky. `labels` are the names' sizes (px). */
export function fitAt(home: Home, th: number, ph: number, labels: readonly Size[]): number {
  const { screen, sky, spots, view } = home;
  const at = standAt(home, th);
  const px = screen.h / 2 / view.tan;
  for (let f = 1; f < 2.6; f += 0.02) {
    const see = look({ ...view, th, ph, r: view.r * f }, screen);
    const fits = spots.every(({ k }, i) => {
      const p = see(at[i] as Vec);
      const s = labelScale(screen.w, p.dist, k) / 2;
      const [lw, lh] = labels[i] ?? [0, 0];
      const disc = ((GAL_R * k * px) / p.dist) * Math.max(0.6, Math.cos(ph));
      return (
        p.x - lw * s > 4 &&
        p.x + lw * s < screen.w - 4 &&
        p.y - lh * s > sky.top - 6 &&
        p.y + lh * s < sky.bottom + 6 &&
        p.y + disc * 0.86 < sky.bottom + 14 &&
        p.y - disc * 0.8 > sky.top - 10
      );
    });
    if (fits) return f;
  }
  return 2.6;
}

/** The side of an element's symbol (px); its name goes under it. */
export const TILE = 34;
/** Where an element of a previewed galaxy goes: the centre of its symbol, which of the places
 * looked at it is (`key`, to stay there while it is as good as any), and whether there was none. */
export type Placed = Point & { key: number; none: boolean };
const GAP = 6;
/** The places looked at, best first: round the galaxy from the arm's own end, and further out. */
const TRIES = Array.from({ length: 61 }, (_, i) => (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 6)
  .flatMap((turn, i) =>
    [1, 1.12, 1.26, 1.42, 1.6, 1.8, 2.05, 2.3].map((out, j) => ({
      key: i * 8 + j,
      turn: (turn * Math.PI) / 180,
      out,
      cost: Math.abs(turn) / 60 + (out - 1) * 2.4,
    })),
  )
  .sort((a, b) => a.cost - b.cost);
const crosses = (a: Box, b: Box, gap = 0) =>
  a.x - gap < b.x + b.w && b.x < a.x + a.w + gap && a.y - gap < b.y + b.h && b.y < a.y + a.h + gap;
/** What an element covers: its symbol, centred on `p`, and its name under it. */
export const boxOf = (p: Point, [w, h]: Size): Box => ({
  x: p.x - w / 2,
  y: p.y - TILE / 2,
  w,
  h,
});

/** Places what surrounds a previewed galaxy, one element at each arm's end (`tips`) or as near to
 * it as there is room: off the names and the centre (`walls`), off each other and on screen. */
export function ringAt(o: {
  centre: Point;
  tips: readonly Point[];
  sizes: readonly Size[];
  walls: readonly Box[];
  screen: Screen;
  sky: Sky;
  /** Each one's last place (`Placed.key`), -1 for none. */
  keys: readonly number[];
}): Placed[] {
  const { centre: c, tips, sizes, walls, screen, sky, keys } = o;
  const n = tips.length;
  // the disc as the screen sees it, near enough
  const rx = Math.max(60, ...tips.map((p) => Math.abs(p.x - c.x)));
  const ry = Math.max(46, ...tips.map((p) => Math.abs(p.y - c.y)));
  let best: { sum: number; at: Placed[] } | null = null;
  // whoever goes first gets the best place, so each has its turn at it
  for (let first = 0; first < n; first++) {
    const at: Placed[] = [];
    const taken: Box[] = [];
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const a = (first + i) % n;
      const size = sizes[a] as Size;
      const tip = tips[a] as Point;
      const from = Math.atan2((tip.y - c.y) / ry, (tip.x - c.x) / rx);
      const place = (t: (typeof TRIES)[number]): Point | null => {
        const p = {
          x: c.x + Math.cos(from + t.turn) * rx * t.out,
          y: c.y + Math.sin(from + t.turn) * ry * t.out - (size[1] - TILE) / 2,
        };
        const b = boxOf(p, size);
        const seen =
          b.x >= 8 && b.x + b.w <= screen.w - 8 && b.y >= sky.top && b.y + b.h <= sky.bottom;
        const free = (w: Box) => !crosses(b, w, GAP);
        return seen && walls.every(free) && taken.every(free) ? p : null;
      };
      let pick: (Placed & { cost: number }) | null = null;
      for (const t of TRIES) {
        const p = place(t);
        if (!p) continue;
        pick = { ...p, key: t.key, none: false, cost: t.cost };
        break;
      }
      // it keeps its last place while another is hardly better, so it does not hop between two
      const last = TRIES.find((t) => t.key === keys[a]);
      if (last && pick && last.key !== pick.key && last.cost - 0.12 < pick.cost) {
        const p = place(last);
        if (p) pick = { ...p, key: last.key, none: false, cost: last.cost - 0.12 };
      }
      if (pick) taken.push(boxOf(pick, size));
      sum += pick?.cost ?? 20;
      at[a] = pick ?? { ...c, key: -1, none: true };
    }
    if (!best || sum < best.sum - 0.05) best = { sum, at };
  }
  return best?.at ?? [];
}
