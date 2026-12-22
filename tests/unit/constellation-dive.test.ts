import { describe, expect, it } from 'vitest';
import {
  type Dive,
  diveLook,
  divePose,
  diveTo,
  growAt,
  SYSTEM_K,
  waveAt,
} from '../../src/scripts/constellation/dive';

const from = { th: 0.4, ph: 0.92, r: 165 };
const star: [number, number, number] = [20, 0, -12];
const dive: Dive = diveTo(star, from, { ph: 1.318, r: 3.6 });
const steps = Array.from({ length: 101 }, (_, i) => i / 100);

describe('divePose', () => {
  it('starts where the galaxy is seen from, so nothing jumps', () => {
    const p = divePose(dive, 0);
    expect(p).toMatchObject({ roll: 0, lens: 0, th: from.th, ph: from.ph });
    expect(p.r).toBeCloseTo(from.r);
    for (const x of p.look) expect(x).toBeCloseTo(0);
  });

  it('ends on the star, level, as the window sees the system', () => {
    const p = divePose(dive, 1);
    expect(p.r).toBeCloseTo(3.6);
    expect(p.ph).toBeCloseTo(1.318);
    expect(p.th).toBeCloseTo(dive.to.th);
    expect(p.roll).toBeCloseTo(0);
    expect(p.lens).toBe(1);
    p.look.forEach((x, i) => {
      expect(x).toBeCloseTo(star[i] as number);
    });
  });

  it('only ever gets nearer, without a jolt', () => {
    const r = steps.map((p) => Math.log(divePose(dive, p).r));
    for (let i = 1; i < r.length; i++) {
      const step = (r[i - 1] as number) - (r[i] as number);
      expect(step).toBeGreaterThan(0);
      expect(step).toBeLessThan(0.12);
    }
  });

  it('stays at its ends beyond them (a trail looks back past the start)', () => {
    expect(divePose(dive, -0.1)).toEqual(divePose(dive, 0));
    expect(divePose(dive, 1.1)).toEqual(divePose(dive, 1));
  });
});

describe('growAt', () => {
  it("takes the system from its size in the galaxy to its window's", () => {
    expect(growAt(0) * SYSTEM_K).toBeCloseTo(SYSTEM_K);
    expect(growAt(1) * SYSTEM_K).toBeCloseTo(1);
  });
});

describe('the wave', () => {
  it('leaves the star and only grows, by the camera distance', () => {
    expect(waveAt(0, 165)).toBe(0);
    const share = steps.map((p) => waveAt(p, 1));
    for (let i = 1; i < share.length; i++)
      expect(share[i]).toBeGreaterThanOrEqual(share[i - 1] as number);
  });

  it('leaves no trace at either end', () => {
    expect(diveLook(0)).toEqual({ trip: 0, names: 0, galaxy: 1, trail: 0, lime: 0 });
    const end = diveLook(1);
    expect(end.galaxy).toBe(0);
    expect(end.lime).toBe(0);
    expect(end.trail).toBeCloseTo(0);
  });
});
