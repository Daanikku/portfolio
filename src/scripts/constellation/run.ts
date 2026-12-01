// The orchestrator's run as a pure timeline (ms from the start), ported from the mockup:
// plan at 380, dispatch with a 260 ms stagger from 700, each agent returns after its latency,
// done 900 ms after the last return.
import type { SectionId, TaskKey } from '../../components/types';
import { RESULTS, TASKS } from '../../data/constellation';

export type RunEvent =
  | { at: number; kind: 'plan'; route: SectionId[] }
  | { at: number; kind: 'dispatch'; id: SectionId }
  | { at: number; kind: 'return'; id: SectionId; tok: number; ms: number }
  | { at: number; kind: 'done'; agents: number; tok: number; ms: number };

export function planRun(task: TaskKey): RunEvent[] {
  const route = TASKS[task];
  const events: RunEvent[] = [{ at: 380, kind: 'plan', route: [...route] }];
  route.forEach((id, k) => {
    const at = 700 + k * 260;
    const { tok, ms } = RESULTS[id];
    events.push({ at, kind: 'dispatch', id }, { at: at + ms, kind: 'return', id, tok, ms });
  });
  const last = Math.max(...events.filter((e) => e.kind === 'return').map((e) => e.at));
  const tok = route.reduce((sum, id) => sum + RESULTS[id].tok, 0);
  events.push({ at: last + 900, kind: 'done', agents: route.length, tok, ms: last + 900 });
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
