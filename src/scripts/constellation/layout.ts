// Pure geometry for the hero's universe (docs/mockups/i-universe.html). No DOM, no three.js:
// the scene feeds these numbers and typed arrays straight into BufferAttributes, and the galaxy
// vertex shader runs the same spiral as `spiral` below.
import type { SectionId } from '../../components/types';
import type { Arm } from '../../data/constellation';

export const GLYPHS: readonly string[] = [
  '{}',
  '=>',
  'fn',
  'λ',
  '//',
  '#',
  '::',
  '0x',
  '()',
  '[]',
  '<>',
  '&&',
  '||',
  '!=',
  '==',
  '++',
  '->',
  '$',
  '@',
  '%',
  '*',
  '/*',
  '*/',
  '</>',
  ';',
  '?.',
  '??',
  '...',
  '~',
  '|>',
  '1',
  '0',
  'def',
  'let',
  'if',
  '∑',
  'Δ',
  '∂',
  'π',
  '→',
];

export type Vec = [number, number, number];

/** How far each arm winds from the core to its tip, in radians: half a turn. */
export const ARM_WIND = Math.PI;
/** How fast a galaxy turns (radians a second). */
export const ARM_SPIN = 0.035;

export function rng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * A point on arm `arm` of `arms`, `u` from the core (0) to the tip (1), on a disc of radius `R`
 * in the xz plane. It turns as one piece (`t` is seconds): were the inner stars faster, the arms
 * would straighten and then wind backwards, and an arm is a category, so it has to keep its shape.
 */
export function spiral(arm: number, arms: number, u: number, R: number, t: number): Vec {
  const th = (arm * Math.PI * 2) / arms + u * ARM_WIND + t * ARM_SPIN;
  const r = R * (0.05 + 0.95 * u);
  return [Math.cos(th) * r, 0, Math.sin(th) * r];
}

/** Where each galaxy rests in the sky the header and the dock leave free (a share of its width and
 * height), around the name and never behind it, and how far it is from the camera. */
export type Place = { x: number; y: number; far: number };
export const PLACES: Record<'wide' | 'tall' | 'low', Record<SectionId, Place>> = {
  wide: {
    about: { x: 0.565, y: 0.19, far: 172 },
    experience: { x: 0.235, y: 0.3, far: 186 },
    projects: { x: 0.8, y: 0.45, far: 146 },
    stack: { x: 0.225, y: 0.74, far: 146 },
    contact: { x: 0.65, y: 0.81, far: 180 },
  },
  tall: {
    about: { x: 0.73, y: 0.15, far: 172 },
    experience: { x: 0.26, y: 0.23, far: 180 },
    projects: { x: 0.73, y: 0.71, far: 156 },
    stack: { x: 0.27, y: 0.74, far: 156 },
    contact: { x: 0.56, y: 0.92, far: 172 },
  },
  // a phone on its side has no room over the name or under it: they stand beside it
  low: {
    about: { x: 0.7, y: 0.18, far: 200 },
    experience: { x: 0.17, y: 0.2, far: 200 },
    projects: { x: 0.88, y: 0.5, far: 190 },
    stack: { x: 0.24, y: 0.8, far: 190 },
    contact: { x: 0.7, y: 0.82, far: 200 },
  },
};
/** The galaxies in the order they stand round the name: the chords join each to the next. */
export const ROUND: readonly SectionId[] = ['about', 'projects', 'contact', 'stack', 'experience'];
/** A screen wider than this (times its height) keeps the galaxies together in its middle. */
const WIDEST = 1.75;

/** The home's camera at rest: its distance, angles and lens (its vertical `tan(fov / 2)`), and how
 * far down it looks (`oy`, px): the origin shows that much above the screen's middle. */
export type RestView = { r: number; th: number; ph: number; tan: number; oy: number };

/**
 * The point of the universe that shows at `place` on a screen of `w` × `h` px whose free sky goes
 * from `sky.top` to `sky.bottom`. `far` is for a camera at 165; a phone's stands further back.
 */
export function restingPlace(
  place: Place,
  view: RestView,
  screen: { w: number; h: number },
  sky: { top: number; bottom: number },
): Vec {
  const { w, h } = screen;
  const [st, ct, sp, cp] = [
    Math.sin(view.th),
    Math.cos(view.th),
    Math.sin(view.ph),
    Math.cos(view.ph),
  ];
  // the camera's own axes: where it looks, its right and its up
  const ahead: Vec = [-sp * ct, -cp, -sp * st];
  const right: Vec = [st, 0, -ct];
  const up: Vec = [-cp * ct, sp, -cp * st];
  const far = place.far * (view.r / 165);
  const px = (view.tan * far) / (h / 2);
  const x = (place.x - 0.5) * Math.min(w, h * WIDEST) * px;
  const y = (h / 2 - view.oy - sky.top - place.y * (sky.bottom - sky.top)) * px;
  return [0, 1, 2].map(
    (k) => (ahead[k] as number) * (far - view.r) + (right[k] as number) * x + (up[k] as number) * y,
  ) as Vec;
}

export type GalaxyField = {
  arm: Float32Array;
  u: Float32Array;
  jitter: Float32Array;
  glyph: Float32Array;
  phase: Float32Array;
  size: Float32Array;
  /** 1 for a star drawn as a code glyph, 0 for a point of dust. */
  code: Float32Array;
};

/** The stars of one galaxy: mostly code glyphs, a little dust, a bulge around the core. */
export function buildGalaxy(opts: {
  seed: number;
  n: number;
  arms: number;
  codeRate: number;
  codeSize: [number, number];
}): GalaxyField {
  const rnd = rng(opts.seed);
  const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  const f: GalaxyField = {
    arm: new Float32Array(opts.n),
    u: new Float32Array(opts.n),
    jitter: new Float32Array(opts.n * 3),
    glyph: new Float32Array(opts.n),
    phase: new Float32Array(opts.n),
    size: new Float32Array(opts.n),
    code: new Float32Array(opts.n),
  };
  const [lo, hi] = opts.codeSize;
  for (let j = 0; j < opts.n; j++) {
    const core = j < opts.n * 0.14;
    const code = rnd() < opts.codeRate;
    f.arm[j] = j % opts.arms;
    f.u[j] = core ? rnd() * 0.12 : rnd() ** 0.8;
    f.jitter[j * 3] = gauss() * (core ? 3 : 1);
    f.jitter[j * 3 + 1] = gauss() * (core ? 1.6 : 1);
    f.jitter[j * 3 + 2] = gauss() * (core ? 3 : 1);
    f.glyph[j] = Math.floor(rnd() * GLYPHS.length);
    f.phase[j] = rnd() * Math.PI * 2;
    f.size[j] = code ? lo + rnd() * (hi - lo) : 1 + rnd() * 1.6;
    f.code[j] = code ? 1 : 0;
  }
  return f;
}

/** How far out on its arm a category's star sits in a section window's head, and how much of the
 * arm (a share of it, each way) it keeps clear. */
export const HEAD_U = 0.5;
const HEAD_GAP = 0.03;

export type HeadField = {
  position: number[];
  glyph: number[];
  seed: number[];
  u: number[];
  /** The arm a star is on, -1 for the core. */
  arm: number[];
  /** How far a star is from the middle of its arm (or the core's), 0 to 1. */
  off: number[];
  /** Its glyph's cell (world units). */
  cell: number[];
};

/**
 * The stars of the galaxy in a section window's head: glyphs kept apart from each other, so each
 * one reads. The core is a sunflower (one glyph per golden angle); the arms follow `spiral` at
 * rest, so this galaxy lies over the one of `buildGalaxy`.
 */
export function headStars(o: { arms: number; n: number; R: number; seed: number }): HeadField {
  const rnd = rng(o.seed);
  const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  const CELL = 1.6;
  const CORE = 7.5;
  // fewer arms are wider, so a galaxy of two is no thinner than one of five
  const width = Math.min(0.7, Math.max(0.36, 2.1 / o.arms));
  const f: HeadField = { position: [], glyph: [], seed: [], u: [], arm: [], off: [], cell: [] };
  const add = (p: Vec, u: number, arm: number, off: number, cell: number) => {
    f.position.push(...p);
    f.glyph.push(Math.floor(rnd() * GLYPHS.length));
    f.seed.push(rnd());
    f.u.push(u);
    f.arm.push(arm);
    f.off.push(off);
    f.cell.push(cell);
  };
  const Q = 2;
  const grid = new Map<string, [number, number][]>();
  /** Takes the place at (x, z) if no star is within `gap` of it. */
  const take = (x: number, z: number, gap: number) => {
    const gx = Math.floor(x / Q);
    const gz = Math.floor(z / Q);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const [a, b] of grid.get(`${gx + i},${gz + j}`) ?? [])
          if (Math.hypot(a - x, b - z) < gap) return false;
    const key = `${gx},${gz}`;
    grid.set(key, [...(grid.get(key) ?? []), [x, z]]);
    return true;
  };
  const step = CELL * 0.265;
  for (let i = 0; i < (CORE / step) ** 2; i++) {
    const r = step * Math.sqrt(i + 0.4);
    const x = Math.cos(i * 2.39996) * r;
    const z = Math.sin(i * 2.39996) * r;
    take(x, z, 0);
    add([x, 2.6 * Math.exp(-((r / (CORE * 0.62)) ** 2)), z], 0, -1, (r / CORE) * 0.7, CELL);
  }
  for (let i = 0, made = 0; i < o.n * 8 && made < o.n; i++) {
    const arm = i % o.arms;
    const u = 0.08 + 0.95 * rnd() ** 0.72;
    if (Math.abs(u - HEAD_U) < HEAD_GAP) continue;
    const [sx, , sz] = spiral(arm, o.arms, u, o.R, 0);
    const d = gauss();
    const r = Math.hypot(sx, sz);
    const out = 1 + (d * (1.6 + 5.4 * u) * width * 1.5) / r;
    const loose = rnd() < 0.045 ? 7 : 0;
    const x = sx * out + gauss() * loose;
    const z = sz * out + gauss() * loose;
    const off = Math.min(1, Math.abs(d) * 1.35);
    if (Math.hypot(x, z) < CORE * 0.96) continue;
    if (!take(x, z, CELL * (0.3 + 0.12 * Math.min(1, Math.abs(d))))) continue;
    add([x, gauss() * 0.4 * (0.4 + u), z], u, arm, off, CELL * (0.72 + rnd() * 0.5));
    made++;
  }
  return f;
}

/** The middle of each arm, as line segments: their ends, how far out they are and their arm. */
export function headSpines(arms: number, R: number, segs = 160) {
  const position: number[] = [];
  const u: number[] = [];
  const arm: number[] = [];
  for (let a = 0; a < arms; a++)
    for (let j = 0; j < segs; j++)
      for (const q of [j / segs, (j + 1) / segs]) {
        const v = 0.12 + q * 0.95;
        position.push(...spiral(a, arms, v, R, 0));
        u.push(v);
        arm.push(a);
      }
  return { position, u, arm };
}

/** The arm nearest to a point of the disc (its own axes, as `spiral` at rest), -1 for none. */
export function armAt(x: number, z: number, arms: number, R: number): number {
  const u = (Math.hypot(x, z) / R - 0.05) / 0.95;
  if (u < 0.12 || u > 1.05) return -1;
  const turn = (Math.atan2(z, x) - u * ARM_WIND) / (Math.PI * 2);
  return ((Math.round(turn * arms) % arms) + arms) % arms;
}

export type GalaxySystem = { label: string; id?: string; arm: string; a: number; u: number };

/** The star systems of a galaxy: each arm's items spread from near the core to near the tip. */
export function systemsOf(arms: Arm[]): GalaxySystem[] {
  return arms.flatMap(({ name, items }, a) =>
    items.map((it, k) => ({
      label: it.label,
      ...(it.id ? { id: it.id } : {}),
      arm: name,
      a,
      u: 0.2 + ((k + 1) / (items.length + 1)) * 0.72,
    })),
  );
}

/** A galaxy with more systems than this, on two arms or more, shows its arms as categories. */
export const GROUP_LIMIT = 6;
/** The fewest systems an arm needs to be a category. */
export const CAT_MIN = 2;
/** How far out on its arm a category sits, from the core (0) to the tip (1). */
export const CAT_U = 0.58;

/**
 * Whether a galaxy is crowded enough to show its arms as categories first. A galaxy whose arms
 * all hold fewer than `min` systems has no category to show, so it stays as it is. A galaxy that
 * always shows its categories (`CATEGORISED` in src/data/constellation.ts) passes 0 and 1.
 */
export function grouped(arms: Arm[], limit = GROUP_LIMIT, min = CAT_MIN): boolean {
  return (
    arms.length >= 2 &&
    arms.reduce((n, arm) => n + arm.items.length, 0) > limit &&
    categoriesOf(arms, min).length > 0
  );
}

export type GalaxyCategory = { name: string; a: number; u: number; count: number };

/**
 * One category per arm of `min` systems or more, halfway out on it, with the number of systems
 * it holds. A smaller arm (by default, of one system) has none: its system shows on its own.
 */
export function categoriesOf(arms: Arm[], min = CAT_MIN): GalaxyCategory[] {
  return arms.flatMap(({ name, items }, a) =>
    items.length >= min ? [{ name, a, u: CAT_U, count: items.length }] : [],
  );
}

/** The category of arm `a`, if that arm has one. */
export function categoryOf<C extends { a: number }>(cats: C[], a: number): C | undefined {
  return cats.find((c) => c.a === a);
}

/** A box on screen, in px: `x`, `y` its top-left corner. */
export type Box = { x: number; y: number; w: number; h: number };

/**
 * How far to move each of `boxes` up or down (px) so that none overlaps another or one of
 * `fixed` (things that do not move, like the galaxy's name), with `gap` px between them.
 * Only vertical moves, so a chip stays beside its star; overlapping chips split the move.
 */
export function separate(boxes: Box[], fixed: Box[] = [], gap = 6, passes = 10): number[] {
  const dy = boxes.map(() => 0);
  const hit = (a: Box, ay: number, b: Box, by: number) =>
    a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && ay < by + b.h + gap && by < ay + a.h + gap;
  for (let p = 0; p < passes; p++) {
    let moved = false;
    for (let i = 0; i < boxes.length; i++) {
      const a = boxes[i] as Box;
      for (let j = i + 1; j < boxes.length; j++) {
        const b = boxes[j] as Box;
        const ay = a.y + (dy[i] as number);
        const by = b.y + (dy[j] as number);
        if (!hit(a, ay, b, by)) continue;
        // the upper one goes up, the lower one down, half the overlap each
        const up = ay + a.h / 2 <= by + b.h / 2;
        const need = up ? ay + a.h + gap - by : by + b.h + gap - ay;
        dy[i] = (dy[i] as number) + (up ? -need / 2 : need / 2);
        dy[j] = (dy[j] as number) + (up ? need / 2 : -need / 2);
        moved = true;
      }
      for (const f of fixed) {
        const ay = a.y + (dy[i] as number);
        if (!hit(a, ay, f, f.y)) continue;
        const up = ay + a.h / 2 <= f.y + f.h / 2;
        dy[i] = (dy[i] as number) + (up ? f.y - gap - (ay + a.h) : f.y + f.h + gap - ay);
        moved = true;
      }
    }
    if (!moved) break;
  }
  return dy;
}

/** A filament from the origin to `c`: a quadratic curve bowed sideways and up, `segs` long. */
export function filament(c: Vec, segs: number): Vec[] {
  const len = Math.hypot(...c);
  // sideways: c × up, normalised
  const sx = -c[2];
  const sz = c[0];
  const sl = Math.hypot(sx, sz) || 1;
  const k = (len * 0.28) / sl;
  const m: Vec = [c[0] * 0.5 + sx * k, c[1] * 0.5 + 9, c[2] * 0.5 + sz * k];
  return Array.from({ length: segs + 1 }, (_, j) => {
    // the origin's weight, (1 - t)², multiplies zero
    const t = j / segs;
    const b = 2 * (1 - t) * t;
    const d = t * t;
    return [b * m[0] + d * c[0], b * m[1] + d * c[1], b * m[2] + d * c[2]] as Vec;
  });
}

export type OrbitKind = 'project' | 'tool' | 'item';
export type Orbit = { label: string; kind: OrbitKind };

/**
 * What orbits a system: for a tool, the projects that use it, then its neighbours on the same
 * arm; for a project, its tools; otherwise the other systems of its galaxy, same arm first.
 * `uses` maps a project id to the tool ids in its stack. At most four.
 */
export function orbitFor(
  section: string,
  sys: GalaxySystem,
  systems: GalaxySystem[],
  uses: Record<string, string[]>,
  toolLabel: (id: string) => string,
): Orbit[] {
  const sib = systems
    .filter((s) => s.label !== sys.label)
    .sort((a, b) => Number(b.arm === sys.arm) - Number(a.arm === sys.arm));
  let out: Orbit[];
  if (section === 'stack' && sys.id) {
    const projects = Object.keys(uses).filter((p) => uses[p]?.includes(sys.id as string));
    out = [
      ...projects.map((p) => ({ label: p, kind: 'project' as const })),
      ...sib.map((s) => ({ label: s.label, kind: 'tool' as const })),
    ];
  } else if (section === 'projects' && sys.id && uses[sys.id]) {
    out = (uses[sys.id] as string[]).map((t) => ({ label: toolLabel(t), kind: 'tool' as const }));
  } else out = sib.map((s) => ({ label: s.label, kind: 'item' as const }));
  return out.slice(0, 4);
}

/** Two letters for a label without a logo: `crispness-model` → `CM`, `heim` → `HE`. */
export function initials(label: string): string {
  const words = label.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const two = words.length > 1 ? `${words[0]?.[0]}${words[1]?.[0]}` : (words[0] ?? '').slice(0, 2);
  return two.toUpperCase();
}

/** How many of `boxes` go side by side in `area`: one, or two when a single column is too tall. */
export function perRow(boxes: Box[], area: Box, gap = 6): 1 | 2 {
  const h = Math.max(0, ...boxes.map((b) => b.h));
  return boxes.length * (h + gap) - gap > area.h ? 2 : 1;
}

/**
 * The tops of rows `h` tall, as near to `want` as they go in that order, `step` apart or more,
 * from `lo` to a bottom of `hi`; null when they do not fit.
 */
function rowsIn(want: number[], h: number, step: number, lo: number, hi: number): number[] | null {
  const last = hi - h - (want.length - 1) * step;
  if (want.length && last < lo) return null;
  // taking each row's place off its top turns "`step` apart" into "never decreasing": rows out
  // of order pool at their mean
  const pools: { sum: number; n: number }[] = [];
  want.forEach((y, i) => {
    let pool = { sum: y - i * step, n: 1 };
    for (let top = pools.at(-1); top && top.sum / top.n > pool.sum / pool.n; top = pools.at(-1)) {
      pool = { sum: pool.sum + top.sum, n: pool.n + top.n };
      pools.pop();
    }
    pools.push(pool);
  });
  return pools
    .flatMap(({ sum, n }) => Array<number>(n).fill(sum / n))
    .map((y, i) => Math.max(lo, Math.min(y, last)) + i * step);
}

/**
 * Where `boxes` go so that none lies on another, in the order given and inside `area`: a column
 * as near to where they are as it can be, in pairs when one column is too tall. If one would lie
 * on `keep` (the galaxy's name), the column splits round it, when there is room. The order never
 * changes, so nothing swaps places as the galaxy turns.
 */
export function column(boxes: Box[], area: Box, keep?: Box, gap = 6): { x: number; y: number }[] {
  const per = perRow(boxes, area, gap);
  const h = Math.max(0, ...boxes.map((b) => b.h));
  const step = h + gap;
  const end = area.y + area.h;
  const want: number[] = [];
  for (let i = 0; i < boxes.length; i += per) {
    const row = boxes.slice(i, i + per);
    want.push(row.reduce((sum, b) => sum + b.y, 0) / row.length);
  }
  const half = (area.w + gap) / 2;
  const xs = boxes.map((b, i) =>
    per === 2 ? area.x + (i % 2) * half : Math.max(area.x, Math.min(b.x, area.x + area.w - b.w)),
  );
  const at = (tops: number[]) => xs.map((x, i) => ({ x, y: tops[Math.floor(i / per)] as number }));
  // too many even in pairs: they share the height there is
  const tight = want.length > 1 ? (area.h - h) / (want.length - 1) : 0;
  const tops =
    rowsIn(want, h, step, area.y, end) ?? want.map((_, i) => area.y + i * Math.max(0, tight));
  const onKeep =
    keep &&
    at(tops).some(
      (p, i) =>
        p.x < keep.x + keep.w + gap &&
        keep.x < p.x + (boxes[i] as Box).w + gap &&
        p.y < keep.y + keep.h + gap &&
        keep.y < p.y + h + gap,
    );
  if (!keep || !onKeep) return at(tops);
  let best = tops;
  let least = Number.POSITIVE_INFINITY;
  for (let j = 0; j <= want.length; j++) {
    const above = rowsIn(want.slice(0, j), h, step, area.y, keep.y - gap);
    const below = rowsIn(want.slice(j), h, step, keep.y + keep.h + gap, end);
    if (!above || !below) continue;
    const split = [...above, ...below];
    const moved = split.reduce((sum, y, i) => sum + Math.abs(y - (want[i] as number)), 0);
    if (moved < least) {
      least = moved;
      best = split;
    }
  }
  return at(best);
}

/** Nearest free label centre along the vertical through a projected galaxy. */
export function labelY(
  x: number,
  preferred: number,
  w: number,
  h: number,
  sky: { top: number; bottom: number },
  occupied: Box[],
): number {
  const gap = 6;
  const top = sky.top + h / 2;
  const bottom = sky.bottom - h / 2;
  const rows = occupied.filter((b) => x + w / 2 + gap > b.x && x - w / 2 - gap < b.x + b.w);
  const target = Math.max(top, Math.min(bottom, preferred));
  let up = target;
  let down = target;
  for (const b of rows.sort((a, b) => a.y - b.y)) {
    if (down + h / 2 + gap > b.y && down - h / 2 - gap < b.y + b.h) {
      down = b.y + b.h + gap + h / 2;
    }
  }
  for (const b of rows.reverse()) {
    if (up + h / 2 + gap > b.y && up - h / 2 - gap < b.y + b.h) {
      up = b.y - gap - h / 2;
    }
  }
  if (up >= top && (down > bottom || target - up < down - target)) return up;
  return down <= bottom ? down : target;
}
