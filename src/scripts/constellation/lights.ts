// The light of the orchestrator's run (run.ts), galaxy by galaxy: the packets on their way along the
// filaments and how lit each galaxy is. Pure: no DOM, no three.
import { ease } from './math';

type Packet = { i: number; start: number; dur: number; done: boolean };

/** How lit a galaxy is while the run goes, and the glow it settles back to. */
const WAITING = 0.3;
const STEADY = 0.65;

export function createLights(count: number, reduce: boolean) {
  const lit = Array.from({ length: count }, (): number => (reduce ? 1 : 0.2));
  const goal = [...lit];
  const along = lit.map(() => -1);
  const packets: Packet[] = [];
  let clock = 0;

  return {
    /** How lit each galaxy is (0 to 1). */
    lit: lit as readonly number[],
    /** How far along its filament each galaxy's packet is (0 to 1), or -1. */
    along: along as readonly number[],
    /** A run begins: what the last one left on its way is gone. */
    start() {
      packets.length = 0;
      goal.fill(WAITING);
    },
    /** A packet leaves for galaxy `i` and takes `secs`. */
    send(i: number, secs: number) {
      if (!reduce) packets.push({ i, start: clock, dur: secs, done: false });
    },
    /** Galaxy `i` is done, whether or not its packet has been drawn all the way. */
    arrive(i: number) {
      goal[i] = 1;
      const packet = packets.find((p) => p.i === i && !p.done);
      if (packet) packet.done = true;
    },
    tick(dt: number) {
      clock += dt;
      along.fill(-1);
      for (const packet of packets) {
        const { i } = packet;
        const p = (clock - packet.start) / packet.dur;
        if (p < 1) {
          along[i] = Math.max(along[i] as number, ease(Math.max(0, p)));
        } else if (!packet.done) {
          packet.done = true;
          goal[i] = Math.max(goal[i] as number, 1);
        }
      }
      for (let k = packets.length - 1; k >= 0; k--) {
        const packet = packets[k] as Packet;
        if (packet.done && clock - packet.start > 3) packets.splice(k, 1);
      }
      const k = Math.min(1, dt * (reduce ? 99 : 3));
      lit.forEach((now, i) => {
        // a lit galaxy settles back to a steady glow
        if ((goal[i] as number) >= 1 && now > 0.95) goal[i] = STEADY;
        lit[i] = now + ((goal[i] as number) - now) * k;
      });
    },
  };
}
