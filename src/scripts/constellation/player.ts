// The move that is playing (a jump, a dive, a flight, a glide, an arm that unfolds): one at a time.
// Pure: no DOM, no three.
import { RIDE_DELAY } from './reader';

type Move = {
  f: (p: number) => void;
  dur: number;
  from: number;
  to: number;
  t: number;
  done: () => void;
};

/** `step`, and `open` once, just before a move of `secs` lands: a window's line is drawn through
 * what it opens on as that comes to rest, and it then rides up into the porthole (port.ts). */
export function landing(step: (p: number) => void, secs: number, open: () => void) {
  let opened = false;
  return (p: number) => {
    step(p);
    if (opened || p < 1 - RIDE_DELAY / 1000 / secs) return;
    opened = true;
    open();
  };
}

export type Player = ReturnType<typeof createPlayer>;

export function createPlayer(reduce: boolean) {
  let now: Move | null = null;
  return {
    get moving() {
      return now !== null;
    },
    /** Whether what plays, if anything does, is on its way in and not back out. */
    get forward() {
      return now === null || now.to === 1;
    },
    /** Runs `f` from `from` to `to` over `dur` seconds, then `done`; with reduced motion, at once. */
    play(f: (p: number) => void, dur: number, from: number, to: number, done: () => void) {
      if (reduce) {
        f(to);
        done();
        return;
      }
      now = { f, dur, from, to, t: 0, done };
    },
    /** `raw`: the seconds since the last frame. Returns what to run now that the move is over. */
    tick(raw: number): (() => void) | null {
      if (!now) return null;
      const move = now;
      move.t = Math.min(1, move.t + Math.min(0.25, raw) / move.dur);
      move.f(move.from + (move.to - move.from) * move.t);
      if (move.t < 1) return null;
      now = null;
      return move.done;
    },
  };
}
