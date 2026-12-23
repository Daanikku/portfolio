// The lenses the scene is seen through, and how the camera frames what a window's porthole looks
// onto: a section's galaxy, centred in it, or a system close up at its right end. Pure: no DOM, no
// three.
import { HOME_LENS } from './home';
import { lerp, tanOf } from './math';
import { discAt, type Porthole, portHeight, sunAt } from './reader';

/** The usual lens (degrees), and the long one a system's porthole looks through: it flattens the
 * perspective, so the near side of an orbit does not balloon. */
export const FOV = 50;
const PORT_FOV = 20;
/** The lens the home and a galaxy are seen through: longer too, so the arm in front is not blown up out of the
 * screen. `GAL_LENS`: how much further the camera stands for the same size. */
export const GAL_FOV = HOME_LENS;
export const GAL_LENS = tanOf(FOV) / tanOf(GAL_FOV);
/** The lens (degrees) a porthole sees a galaxy through, over its own height: wide enough for the
 * near arm to come forward. */
const HEAD_FOV = 30;
/** The camera's polar angle over a galaxy, and in the porthole: a system's and a galaxy's. */
export const GAL_PH = 0.92;
export const PORT_PH = 1.318;
export const HEAD_PH = 1.24;
/** How much what a porthole shows leans on screen. */
export const LEAN = 0.2;
/** The closed porthole's badge: its centre from the porthole's left edge, and its outer orbit's
 * radius (px). The porthole's title moves right to make room (global.css, .rport). */
const BADGE_X = 40;
export const BADGE_R = 18;
/** A system's badge has its logo inside, so its orbits reach wider. */
export const BADGE_SYS_R = 23;

/** What a porthole looks onto. */
export type Subject = {
  galaxy: boolean;
  /** What its size is measured by (world units): a galaxy's disc, whose near arm runs off the
   * frame, or a system's sun, whose orbits do. */
  R: number;
  /** That size once reading has closed the porthole into its badge (px). */
  badge: number;
  /** How far the camera rests from it without a window: how large it landed. */
  rest: number;
};
/** The canvas on the page (px), and the middle of the window, which it may not share. */
export type Frame = { w: number; h: number; left: number; top: number; middle: number };
/** Where the camera is to be: its lens (degrees), its distance and its offset on screen (px). */
export type Shot = { fov: number; r: number; ox: number; oy: number };

/** Frames `what` in the porthole. Reading closes it into a badge at its left; while its window
 * opens it rides up with it, from the screen's centre if that is where it landed (`centred`). */
export function framePort(
  {
    rect,
    k,
    ride,
  }: Pick<Porthole, 'k' | 'ride'> & {
    rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;
  },
  what: Subject,
  on: Frame,
  centred: boolean,
): Shot {
  const { galaxy, R } = what;
  const at = (galaxy ? discAt : sunAt)(rect.width, rect.height);
  // the porthole's rect rides up with the window, so what it shows follows it; what landed on the
  // screen's centre drifts sideways to its place on the way
  const go = centred ? ride : 1;
  const open = lerp(on.middle, rect.left + rect.width * at.x, go);
  const x = lerp(open, rect.left + BADGE_X, k) - on.left;
  const y = rect.top + rect.height * lerp(at.y, 0.5, k) - on.top;
  // a system is seen through a long lens, from its own side
  // (a galaxy through one that is HEAD_FOV over the porthole, so its near arm comes forward)
  const wide = (tanOf(HEAD_FOV) * on.h) / portHeight(rect.height, k);
  const lens = galaxy ? Math.min(100, (Math.atan(wide) * 360) / Math.PI) : PORT_FOV;
  const own = galaxy ? GAL_FOV : FOV;
  const landed = (R * on.h) / (2 * what.rest * tanOf(own));
  const px = lerp(lerp(landed, at.r, go), what.badge, k);
  const fov = lerp(own, lens, go * (1 - k));
  return { fov, r: (R * on.h) / (2 * px * tanOf(fov)), ox: on.w / 2 - x, oy: on.h / 2 - y };
}
