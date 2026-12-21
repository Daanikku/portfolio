import { afterEach, describe, expect, it, vi } from 'vitest';
import { SECTIONS } from '../../src/data/constellation';
import { planRun, type RunEvent, scheduleRun } from '../../src/scripts/constellation/run';

describe('planRun', () => {
  it('plans, dispatches with a 260 ms stagger and returns after each agent latency', () => {
    expect(planRun(['projects', 'stack'])).toEqual([
      { at: 380, kind: 'plan', route: ['projects', 'stack'] },
      { at: 700, kind: 'dispatch', id: 'projects' },
      { at: 960, kind: 'dispatch', id: 'stack' },
      { at: 1500, kind: 'return', id: 'stack', tok: 264, ms: 540 },
      { at: 1630, kind: 'return', id: 'projects', tok: 488, ms: 930 },
      { at: 2530, kind: 'done', agents: 2, tok: 752, ms: 2530 },
    ]);
  });

  it('routes the intro to all five agents', () => {
    const done = planRun(SECTIONS.map((s) => s.id)).at(-1);
    expect(done).toMatchObject({ kind: 'done', agents: 5, tok: 1455 });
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
    expect(seen).toEqual(['plan', 'dispatch']);
  });
});
