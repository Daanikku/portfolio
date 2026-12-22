import { describe, expect, it } from 'vitest';
import {
  type Dive,
  diveLook,
  divePose,
  diveTo,
  type Flight,
  flightPose,
  growAt,
  passedAt,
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

describe('flightPose', () => {
  const shot = (view: number, fov: number, th: number, ph: number) => ({
    size: Math.log(view * Math.tan((fov * Math.PI) / 360)),
    fov,
    th,
    ph,
  });
  const other: [number, number, number] = [-24, 0, 9];
  const hop: Flight = {
    a: star,
    b: other,
    out: true,
    into: true,
    start: shot(9, 20, 0.4, 1.318),
    over: shot(130, 30, 1, 0.92),
    end: shot(3.6, 50, 1, 1.318),
  };
  const trips: [string, Flight][] = [
    ['system to system', hop],
    ['galaxy to system', { ...hop, a: [0, 0, 0], out: false, start: shot(165, 30, 0.4, 0.92) }],
    ['system to galaxy', { ...hop, b: [0, 0, 0], into: false, end: shot(165, 30, 0, 0.92) }],
  ];

  it.each(trips)('%s: starts and ends where the camera is, level', (_, f) => {
    for (const [p, at, place] of [
      [0, f.start, f.a],
      [1, f.end, f.b],
    ] as const) {
      const pose = flightPose(f, p);
      expect(pose.fov).toBeCloseTo(at.fov);
      expect(Math.log(pose.r * Math.tan((pose.fov * Math.PI) / 360))).toBeCloseTo(at.size);
      expect(pose.th).toBeCloseTo(at.th);
      expect(pose.ph).toBeCloseTo(at.ph);
      expect(pose.roll).toBeCloseTo(0);
      pose.look.forEach((x, i) => {
        expect(x).toBeCloseTo(place[i] as number);
      });
    }
  });

  it.each(trips)('%s: moves without a jolt', (_, f) => {
    const at = steps.map((p) => flightPose(f, p));
    for (let i = 1; i < at.length; i++) {
      const [a, b] = [at[i - 1], at[i]] as [(typeof at)[0], (typeof at)[0]];
      expect(Math.abs(Math.log(b.r / a.r))).toBeLessThan(0.2);
      expect(Math.hypot(...b.look.map((x, k) => x - (a.look[k] as number)))).toBeLessThan(5);
    }
  });

  it('changes from one system to the other over the galaxy, where neither has grown', () => {
    const { depth, r } = flightPose(hop, 0.5);
    expect(depth).toBe(0);
    expect(growAt(depth)).toBe(1);
    expect(r).toBeCloseTo(130);
    expect(flightPose(hop, 0.49).leaving).toBe(true);
    expect(flightPose(hop, 0.51).leaving).toBe(false);
  });

  it.each(trips.slice(1))('%s: keeps its star in a narrow frame', (_, f) => {
    const goal = f.into ? f.b : f.a;
    const first = Math.hypot(...goal) / Math.exp((f.into ? f.start : f.end).size);
    for (const p of steps) {
      const { look, r, fov } = flightPose(f, p);
      const off = Math.hypot(...look.map((x, k) => x - (goal[k] as number)));
      // never further out of the middle of the screen than over the galaxy, or barely
      expect(off / (r * Math.tan((fov * Math.PI) / 360))).toBeLessThan(first * 1.15);
    }
  });

  it("lands a system at its window's size", () => {
    expect(passedAt(1) * growAt(1)).toBeCloseTo(1);
  });
});
