// The home's camera in the visitor's hands (docs/mockups/z-home-diorama.html): a drag turns it and a
// flick keeps it going, it turns slowly on its own, comes nearer or further, and goes back to the
// opening view. Pure: no DOM, no three.
import type { HomeCam } from './home';
import { clamp, softly, TAU } from './math';

/** How fast the universe turns on its own (radians a second): a lap in six minutes. */
const TURN = 0.018;
/** The most a flick turns it (radians a frame), and how near and how far the visitor can go. */
const FLICK = 0.05;
const ZOOM: [near: number, far: number] = [0.5, 1.45];

/** The camera's angles and what each frame adds to them (radians). */
type Spin = { th: number; ph: number; vt: number; vp: number };

export type HomeTurn = ReturnType<typeof createHomeTurn>;

/** `rig`: the scene's camera, which this moves. `cam`: how it may move on this screen. */
export function createHomeTurn(rig: Spin, cam: HomeCam, reduce: boolean) {
  /** How near the visitor went: a share of the distance it rests at. */
  let zoom = 1;
  /** On its way back to the opening view. */
  let back = false;
  /** Its own slow turn: how much of it (0 to 1), and which way. */
  let turn = 0;
  let dir = 1;
  let draggedAt = 0;
  const soft = softly(reduce);

  /** Coasts after a flick and turns slowly, unless `held`; past an edge it pulls back. */
  function coast(dt: number, held: boolean) {
    const { th, lo, hi, give, yaw } = cam;
    turn += ((held ? 0 : 1) - turn) * soft(0.12, dt);
    rig.th += dt * (TURN * dir * turn + rig.vt * 60);
    rig.ph = clamp(rig.ph + rig.vp * dt * 60, lo, hi + give);
    rig.vt *= 0.32 ** dt;
    rig.vp *= 0.32 ** (2 * dt);
    if (rig.ph > hi) {
      rig.vp *= 0.8;
      rig.ph += (hi - 0.01 - rig.ph) * soft(0.01, dt);
    }
    // where there is no room for a lap it swings from side to side
    const off = rig.th - th;
    if (yaw && Math.abs(off) > yaw) {
      rig.vt *= 0.8;
      rig.th += (Math.sign(off) * (yaw - 0.005) - off) * soft(0.01, dt);
      dir = -Math.sign(off);
    }
  }

  /** Towards the opening view, the short way round. */
  function goBack(dt: number) {
    const to = cam.th + Math.round((rig.th - cam.th) / TAU) * TAU;
    rig.th += (to - rig.th) * soft(0.025, dt);
    rig.ph += (cam.ph - rig.ph) * soft(0.025, dt);
    if (Math.abs(to - rig.th) + Math.abs(cam.ph - rig.ph) < 0.002) back = false;
  }

  return {
    get zoom() {
      return zoom;
    },
    /** The screen has changed; `fresh`: to another composition, seen from its own resting view. */
    settle(next: HomeCam, fresh: boolean) {
      cam = next;
      if (fresh) zoom = 1;
    },
    zoomTo(z: number) {
      zoom = clamp(z, ...ZOOM);
      back = false;
    },
    /** Back to the opening view. */
    goHome() {
      back = true;
      zoom = 1;
      rig.vt = rig.vp = 0;
    },
    /** The visitor takes over: it no longer goes back on its own. */
    take() {
      back = false;
    },
    /** A step to one side or up or down (an arrow key). */
    nudge([x, y]: readonly [number, number]) {
      back = false;
      if (reduce) {
        rig.th += x * 0.13;
        rig.ph = clamp(rig.ph + y * 0.08, cam.lo, cam.hi);
        return;
      }
      rig.vt += x * 0.022;
      rig.vp += y * 0.014;
      if (x) dir = x;
    },
    /** Follows a drag (px): past where it tilts, or turns, it pulls back. */
    drag(dx: number, dy: number, now = performance.now()) {
      const { th, lo, hi, give, yaw } = cam;
      rig.vt = dx * 0.0046;
      rig.vp = -dy * 0.0042;
      if (rig.vp > 0) rig.vp *= Math.max(0, 1 - Math.max(0, rig.ph - hi) / give) ** 2;
      if (yaw) {
        const off = rig.th - th;
        if (off * rig.vt > 0)
          rig.vt *= Math.max(0, 1 - Math.max(0, Math.abs(off) - yaw) / give) ** 2;
      }
      rig.th += rig.vt;
      rig.ph = clamp(rig.ph + rig.vp, lo, hi + give);
      draggedAt = now;
    },
    /** A flick keeps going, up to half a lap or so; letting go after a pause stops there. */
    release(now = performance.now()) {
      const kept = !reduce && now - draggedAt < 90 ? 1 : 0;
      rig.vt = clamp(rig.vt, -FLICK, FLICK) * kept;
      rig.vp = clamp(rig.vp, -FLICK / 3, FLICK / 3) * kept;
      if (Math.abs(rig.vt) > 2e-3) dir = Math.sign(rig.vt);
    },
    /** `held`: a galaxy is pointed at, which stops it, so a name is never a moving target. */
    tick(dt: number, o: { held: boolean; dragging: boolean }) {
      if (o.dragging) turn = 0;
      else if (back) goBack(dt);
      else if (!reduce) coast(dt, o.held);
    },
    /** Whether the visitor has left the opening view (without a turn of its own, sideways too). */
    get isAway() {
      if (back) return false;
      const off = rig.th - cam.th;
      return (
        Math.abs(rig.ph - cam.ph) > 0.12 ||
        Math.abs(zoom - 1) > 0.1 ||
        (reduce && Math.abs(off - Math.round(off / TAU) * TAU) > 0.22)
      );
    },
  };
}
