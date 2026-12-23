// The orchestrator's run as a pure timeline (ms from the start), ported from the mockup:
// dispatch with a 260 ms stagger from 700, each agent returns after its latency, done 900 ms
// after the last return.
import type { SectionId } from '../../components/types';
import { LATENCY } from '../../data/constellation';

export type RunEvent =
  | { at: number; kind: 'dispatch'; id: SectionId; ms: number }
  | { at: number; kind: 'return'; id: SectionId }
  | { at: number; kind: 'done' };

export function planRun(route: readonly SectionId[]): RunEvent[] {
  const events: RunEvent[] = route.flatMap((id, k) => {
    const at = 700 + k * 260;
    const ms = LATENCY[id];
    return [
      { at, kind: 'dispatch', id, ms },
      { at: at + ms, kind: 'return', id },
    ];
  });
  events.push({ at: Math.max(...events.map((e) => e.at)) + 900, kind: 'done' });
  // stable sort keeps dispatch before return when they share a time
  return events.sort((a, b) => a.at - b.at);
}

/** Plays `events` through `on`; returns a cancel function. `instant` fires them all now. */
export function scheduleRun(
  events: RunEvent[],
  on: (e: RunEvent) => void,
  opts: { instant: boolean },
): () => void {
  if (opts.instant) {
    for (const e of events) on(e);
    return () => {};
  }
  const timers = events.map((e) => setTimeout(() => on(e), e.at));
  return () => {
    for (const t of timers) clearTimeout(t);
  };
}
