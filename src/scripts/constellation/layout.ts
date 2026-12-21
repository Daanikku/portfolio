// Pure geometry for the hero's universe (docs/mockups/i-universe.html). No DOM, no three.js:
// the scene feeds these numbers and typed arrays straight into BufferAttributes, and the galaxy
// vertex shader runs the same spiral as `spiral` below.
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
/** Radius of the shell the galaxies sit on, around the name at the origin. */
export const SHELL_R = 68;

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

/** One centre per galaxy: a golden-angle spread on a shell, flattened to 0.6 in y. */
export function galaxyCenters(n: number, radius = SHELL_R): Vec[] {
  return Array.from({ length: n }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / n;
    const r = Math.sqrt(1 - y * y);
    const th = i * 2.39996 + 0.6;
    return [Math.cos(th) * r * radius, y * 0.6 * radius, Math.sin(th) * r * radius] as Vec;
  });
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

/** Chords between galaxies: a ring through them in order, plus the three across. */
export function chordPairs(n: number): [number, number][] {
  const ring = Array.from({ length: n }, (_, i) => [i, (i + 1) % n] as [number, number]);
  const across = Array.from(
    { length: Math.floor(n / 2) },
    (_, i) => [i, i + n / 2] as [number, number],
  );
  return n % 2 === 0 ? [...ring, ...across] : ring;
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
