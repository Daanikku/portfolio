// The crispness-model project's models, small enough to fit at build time so the page can draw
// their curves. They reproduce the in-sample errors in docs/content/crispness-results.md.
export type Point = readonly [x: number, y: number];
export type Model = (x: number) => number;

const mean = (v: number[]) => v.reduce((s, n) => s + n, 0) / v.length;

export function rmse(points: Point[], f: Model): number {
  return Math.sqrt(mean(points.map(([x, y]) => (y - f(x)) ** 2)));
}

/** Least squares by the normal equations, on a centred and scaled x so they stay well posed. */
export function polynomial(points: Point[], degree: number): Model {
  const xs = points.map(([x]) => x);
  const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
  const half = (Math.max(...xs) - Math.min(...xs)) / 2;
  const basis = (x: number) =>
    Array.from({ length: degree + 1 }, (_, i) => ((x - mid) / half) ** i);
  // the augmented matrix [XᵀX | Xᵀy], reduced to the identity
  const rows = basis(0).map((_, i) => [
    ...basis(0).map((_, j) =>
      points.reduce((s, [x]) => s + (basis(x)[i] ?? 0) * (basis(x)[j] ?? 0), 0),
    ),
    points.reduce((s, [x, y]) => s + y * (basis(x)[i] ?? 0), 0),
  ]);
  rows.forEach((pivot, i) => {
    const p = pivot[i] ?? 1;
    for (let j = 0; j < pivot.length; j++) pivot[j] = (pivot[j] ?? 0) / p;
    for (const row of rows) {
      if (row === pivot) continue;
      const f = row[i] ?? 0;
      for (let j = 0; j < row.length; j++) row[j] = (row[j] ?? 0) - f * (pivot[j] ?? 0);
    }
  });
  const coef = rows.map((r) => r.at(-1) ?? 0);
  return (x) => basis(x).reduce((s, b, i) => s + b * (coef[i] ?? 0), 0);
}

/** A CART regression tree: each split is the one that leaves the least squared error. */
export function tree(points: Point[], depth: number): Model {
  const sorted = [...points].sort((a, b) => a[0] - b[0]);
  const average = mean(sorted.map(([, y]) => y));
  const sse = (p: Point[]) => {
    const m = mean(p.map(([, y]) => y));
    return p.reduce((s, [, y]) => s + (y - m) ** 2, 0);
  };
  let best: { error: number; left: Point[]; right: Point[]; at: number } | undefined;
  for (let i = 1; depth > 0 && i < sorted.length; i++) {
    const [a, b] = [sorted[i - 1]?.[0] ?? 0, sorted[i]?.[0] ?? 0];
    if (a === b) continue;
    const [left, right] = [sorted.slice(0, i), sorted.slice(i)];
    const error = sse(left) + sse(right);
    if (!best || error < best.error) best = { error, left, right, at: (a + b) / 2 };
  }
  if (!best) return () => average;
  const { at } = best;
  const [low, high] = [tree(best.left, depth - 1), tree(best.right, depth - 1)];
  return (x) => (x <= at ? low(x) : high(x));
}

/** K nearest neighbours on standardised x, x² and x³, the features the project's app uses. */
export function nearest(points: Point[], k: number): Model {
  const scale = [1, 2, 3].map((e) => {
    const v = points.map(([x]) => x ** e);
    const m = mean(v);
    const sd = Math.sqrt(mean(v.map((n) => (n - m) ** 2)));
    return (x: number) => (x ** e - m) / sd;
  });
  const features = (x: number) => scale.map((s) => s(x));
  const known = points.map(([x, y]) => ({ at: features(x), y }));
  return (x) => {
    const q = features(x);
    const near = known
      .map(({ at, y }) => ({ d: at.reduce((s, v, i) => s + (v - (q[i] ?? 0)) ** 2, 0), y }))
      .sort((a, b) => a.d - b.d);
    return mean(near.slice(0, k).map((n) => n.y));
  };
}
