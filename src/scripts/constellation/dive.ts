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
