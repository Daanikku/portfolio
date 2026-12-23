// The curves the scene's modules share.
export const TAU = Math.PI * 2;
export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 up to `a` and 1 from `b`, soft at both ends. */
export const smooth = (a: number, b: number, t: number) => {
  const x = clamp01((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
/** Cubic, in and out. */
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
/** Fast at first, soft at the end. */
export const easeOut = (t: number) => 1 - (1 - t) ** 3;
/** How much of the way to a goal a frame of `dt` seconds goes, so that `left` of it (0 to 1) is
 * still to go after one second; all of it with reduced motion. */
export const softly = (reduce: boolean) => (left: number, dt: number) =>
  reduce ? 1 : 1 - left ** dt;
/** Half of what a lens of `deg` degrees sees across, one unit away. */
export const tanOf = (deg: number) => Math.tan((deg * Math.PI) / 360);
