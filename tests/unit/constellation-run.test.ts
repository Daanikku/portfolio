import { afterEach, describe, expect, it, vi } from 'vitest';
import { SECTIONS } from '../../src/data/constellation';
import { planRun, type RunEvent, scheduleRun } from '../../src/scripts/constellation/run';

describe('planRun', () => {
  it('dispatches with a 260 ms stagger and returns after each agent latency', () => {
    expect(planRun(['projects', 'stack'])).toEqual([
      { at: 700, kind: 'dispatch', id: 'projects', ms: 930 },
      { at: 960, kind: 'dispatch', id: 'stack', ms: 540 },
      { at: 1500, kind: 'return', id: 'stack' },
      { at: 1630, kind: 'return', id: 'projects' },
      { at: 2530, kind: 'done' },
    ]);
  });

  it('routes the intro to all five agents', () => {
    const events = planRun(SECTIONS.map((s) => s.id));
    expect(events.filter((e) => e.kind === 'return')).toHaveLength(5);
    expect(events.at(-1)?.kind).toBe('done');
  });
});

describe('scheduleRun', () => {
  afterEach(() => vi.useRealTimers());

  it('fires every event synchronously when instant', () => {
    const seen: RunEvent[] = [];
    scheduleRun(planRun(['experience', 'about', 'stack']), (e) => seen.push(e), { instant: true });
    expect(seen).toEqual(planRun(['experience', 'about', 'stack']));
  });

  it('fires nothing after cancel', () => {
    vi.useFakeTimers();
    const seen: string[] = [];
    const cancel = scheduleRun(planRun(['projects', 'stack']), (e) => seen.push(e.kind), {
      instant: false,
    });
    vi.advanceTimersByTime(800);
    cancel();
    vi.advanceTimersByTime(5000);
    expect(seen).toEqual(['dispatch']);
  });
});
