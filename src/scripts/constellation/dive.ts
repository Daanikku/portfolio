// The trip from a galaxy to one of its systems, and back (docs/mockups/ab-system-travel.html, 1B).
// The galaxy holds still and the camera dives into it, onto a star that turns out to be the
// system's sun; a wave leaves that star and turns the glyphs it crosses lime. Pure: no DOM, no three.
import type { Vec } from './layout';

/** Its length (s), in and back out. */
export const DIVE = 1.1;
export const CLIMB = 0.85;
/** A system's size inside its galaxy (a share of the one its window shows). */
export const SYSTEM_K = 0.1;
/** How far round the camera turns on the way (radians), and how much it banks. */
const TURN = 0.5;
const BANK = 0.22;

/** The camera round a point: azimuth, polar angle and distance. */
export type Orbiting = { th: number; ph: number; r: number };
/** One trip: the star it goes to and the camera's place at each end, in the galaxy's units. */
export type Dive = { star: Vec; from: Orbiting; to: Orbiting };
/** The camera on the way. `lens`: 0 for the galaxy's own, 1 for the system's. */
export type DivePose = Orbiting & { look: Vec; roll: number; lens: number };

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, t: number) => {
  const x = clamp01((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const cubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
/** Soft at both ends and brisk between, already moving within a tenth of a second. */
const cruise = (p: number) => lerp(smooth(0, 1, p), cubic(p), 0.35);

/** `end`: how the camera sees the system once there (its polar angle and distance). */
export function diveTo(star: Vec, from: Orbiting, end: { ph: number; r: number }): Dive {
  return { star, from, to: { ...end, th: from.th + TURN } };
}

/** The camera at `p` (0 over the galaxy, 1 at the system). */
export function divePose({ star, from, to }: Dive, p: number): DivePose {
  const t = clamp01(p);
  // by the same factor each moment, so the approach looks steady at every scale
  const r = Math.exp(lerp(Math.log(from.r), Math.log(to.r), cruise(t)));
  // the star slides to the middle of the screen as the rest opens up round it
  const near = 1 - (r / from.r) * (1 - smooth(0, 0.6, t));
  return {
    look: [star[0] * near, star[1] * near, star[2] * near],
    r,
    th: lerp(from.th, to.th, smooth(0, 1, t)),
    ph: lerp(from.ph, to.ph, smooth(0.35, 1, t)),
    roll: BANK * Math.sin(Math.PI * t),
    lens: smooth(0.1, 0.8, t),
  };
}

/** How much the world round the star has grown, so the system lands at its window's size. The
 * camera moves back as much, so it does not show. */
export const growAt = (p: number) => SYSTEM_K ** -smooth(0.45, 1, p);

/** What shows on the way (0 to 1). `trip`: the galaxy steps back for the star; `names`: how far its
 * names have gone; `galaxy`: what is left of it; `trail`: its stars' trails; `lime`: the wave's. */
export const diveLook = (p: number) => ({
  trip: smooth(0, 0.2, p),
  names: smooth(0, 0.12, p),
  galaxy: 1 - smooth(0.8, 0.99, p),
  trail: 0.6 * (1 - smooth(0.8, 0.99, p)) * Math.sin(Math.PI * smooth(0, 1, p)),
  lime: smooth(0, 0.08, p) * (1 - smooth(0.66, 0.92, p)),
});

/** How far from the star the wave's front is. Measured by the camera's distance `r`, so it grows
 * steadily on screen all the way in. */
export const waveAt = (p: number, r: number) => r * 0.95 * smooth(0.03, 0.78, p) ** 1.25;

// ---------------------------------------------------------------- from one system to another
/** A flight's length (s): between two systems, and between one and the whole galaxy. */
export const FLIGHT = 2.5;
export const FLIGHT_SHORT = 1.9;
/** A system's size inside its galaxy while a flight passes over it: large enough to tell. */
export const PASSED = 0.42;

/** A camera at one end of a flight or over the galaxy: half of what it sees across the point it
 * looks at (in the galaxy's units, as a logarithm), its lens (degrees) and its angles. */
export type Shot = { size: number; fov: number; th: number; ph: number };
/** One flight (docs/mockups/cc-about-travel.html, C): out of a system, over the galaxy and into
 * another. `a` and `b` are where it leaves and lands; without `out` it starts over the galaxy, and
 * without `into` it ends there. */
export type Flight = {
  a: Vec;
  b: Vec;
  out: boolean;
  into: boolean;
  start: Shot;
  over: Shot;
  end: Shot;
};

/** The way from `a` to `b` (`t` 0 to 1): it bows towards the core and rises over the disc. */
export function courseAt({ a, b }: Pick<Flight, 'a' | 'b'>, t: number): Vec {
  const lift = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 0.12;
  const at = (k: 0 | 1 | 2) => {
    const mid = (a[k] + b[k]) * 0.375 + (k === 1 ? lift : 0);
    return (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * mid + t * t * b[k];
  };
  return [at(0), at(1), at(2)];
}

/** The camera at `p` of a flight. `depth` is a dive's own `p` (0 over the galaxy, 1 at a system):
 * each half is a dive, the first one backwards. `leaving`: which of the two systems it is near. */
export function flightPose(f: Flight, p: number) {
  const t = clamp01(p);
  const both = f.out && f.into;
  const depth = both ? Math.abs(2 * t - 1) : f.into ? t : 1 - t;
  const leaving = f.out && (!f.into || t < 0.5);
  const deep = leaving ? f.start : f.end;
  const high = both ? f.over : f.into ? f.start : f.end;
  const fov = lerp(high.fov, deep.fov, smooth(0.1, 0.8, depth));
  const size = lerp(high.size, deep.size, cruise(depth));
  // between two systems it crosses while the camera is high, so both stars are in sight; with only
  // one, that star stays in the frame, narrow as it may be (like `divePose`)
  const near = 1 - Math.exp(size - high.size) * (1 - smooth(0, 0.6, depth));
  const along = both ? cubic(smooth(0.16, 0.84, t)) : f.into ? near : 1 - near;
  return {
    depth,
    leaving,
    look: courseAt(f, along),
    r: Math.exp(size) / Math.tan((fov * Math.PI) / 360),
    fov,
    th: lerp(f.start.th, f.end.th, smooth(0, 1, t)),
    ph: lerp(high.ph, deep.ph, smooth(0.1, 1, depth)),
    roll: (leaving ? -BANK : BANK) * Math.sin(Math.PI * depth),
  };
}

/** The size inside its galaxy of the system a flight leaves or lands on. */
export const passedAt = (depth: number) => PASSED * (SYSTEM_K / PASSED) ** smooth(0, 1, depth);
