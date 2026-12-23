import { describe, expect, it } from 'vitest';
import type { HomeCam } from '../../src/scripts/constellation/home';
import { createHomeTurn } from '../../src/scripts/constellation/home-turn';

const wide: HomeCam = { th: 0.6, ph: 0.92, lo: 0.1, hi: 1.2, give: 0.2 };
const low: HomeCam = { th: 0.6, ph: 1.22, lo: 1.18, hi: 1.26, give: 0.06, yaw: 0.16 };
const start = (cam = wide, reduce = false) => {
  const rig = { th: cam.th, ph: cam.ph, vt: 0, vp: 0 };
  const turn = createHomeTurn(rig, cam, reduce);
  const play = (secs: number, held = false) => {
    for (let t = 0; t < secs; t += 1 / 60) turn.tick(1 / 60, { held, dragging: false });
  };
  return { rig, turn, play };
};

describe('createHomeTurn', () => {
  it('turns slowly on its own, and not while a galaxy is pointed at', () => {
    const { rig, play } = start();
    play(5);
    const turned = rig.th - wide.th;
    expect(turned).toBeGreaterThan(0.05);
    expect(turned).toBeLessThan(0.018 * 5.1);
    play(4, true);
    const held = rig.th;
    play(1, true);
    expect(rig.th - held).toBeLessThan(1e-3);
  });

  it('keeps going after a flick, but not after a pause', () => {
    const flick = start();
    flick.turn.drag(40, 0, 1000);
    flick.turn.release(1010);
    const thrown = flick.rig.th;
    flick.play(1);
    expect(flick.rig.th - thrown).toBeGreaterThan(0.5);

    const pause = start();
    pause.turn.drag(40, 0, 1000);
    pause.turn.release(1200);
    expect(pause.rig.vt).toBe(0);
  });

  it('goes on turning the way it was thrown', () => {
    const { rig, turn, play } = start();
    turn.drag(-40, 0, 1000);
    turn.release(1010);
    play(12);
    const settled = rig.th;
    play(2);
    expect(rig.th).toBeLessThan(settled);
  });

  it('never tilts past its edge and what it gives, and comes back from there', () => {
    const { rig, turn, play } = start();
    for (let i = 0; i < 200; i++) turn.drag(0, -30, i);
    expect(rig.ph).toBeGreaterThan(wide.hi);
    expect(rig.ph).toBeLessThanOrEqual(wide.hi + wide.give);
    turn.release(1e6);
    play(3);
    expect(rig.ph).toBeLessThanOrEqual(wide.hi + 1e-3);
    for (let i = 0; i < 200; i++) turn.drag(0, 30, i);
    expect(rig.ph).toBe(wide.lo);
  });

  it('swings from side to side where a lap has no room', () => {
    const { rig, play } = start(low);
    let [min, max] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
    for (let i = 0; i < 60; i++) {
      play(1);
      min = Math.min(min, rig.th);
      max = Math.max(max, rig.th);
    }
    const yaw = low.yaw as number;
    expect(max).toBeLessThan(low.th + yaw + 0.02);
    expect(min).toBeGreaterThan(low.th - yaw - 0.02);
    expect(max - min).toBeGreaterThan(yaw * 1.5);
  });

  it('comes near and goes far only so much', () => {
    const { turn } = start();
    turn.zoomTo(0.01);
    expect(turn.zoom).toBe(0.5);
    turn.zoomTo(9);
    expect(turn.zoom).toBe(1.45);
  });

  it('goes back to the opening view the short way round, unless the visitor takes over', () => {
    const { rig, turn, play } = start();
    rig.th = wide.th + Math.PI * 2 * 3 + 1;
    turn.zoomTo(0.6);
    expect(turn.isAway).toBe(true);
    turn.goHome();
    expect(turn.zoom).toBe(1);
    // on its way it is not offered again
    expect(turn.isAway).toBe(false);
    play(0.5);
    expect(rig.th).toBeGreaterThan(wide.th + Math.PI * 6 - 0.1);
    turn.take();
    const taken = rig.th;
    play(0.2, true);
    expect(Math.abs(rig.th - taken)).toBeLessThan(0.01);
  });

  it('starts over at the usual distance only on another composition', () => {
    const { turn } = start();
    turn.zoomTo(0.7);
    turn.settle(wide, false);
    expect(turn.zoom).toBe(0.7);
    turn.settle(low, true);
    expect(turn.zoom).toBe(1);
  });

  it('with reduced motion moves only when asked, and at once', () => {
    const { rig, turn, play } = start(wide, true);
    play(3);
    expect(rig).toMatchObject({ th: wide.th, ph: wide.ph });
    turn.nudge([1, 0]);
    turn.nudge([1, 0]);
    expect(rig.th).toBeCloseTo(wide.th + 0.26);
    // sideways counts too: it has no turn of its own to blame
    expect(turn.isAway).toBe(true);
    turn.goHome();
    turn.tick(0.016, { held: false, dragging: false });
    expect(rig.th).toBeCloseTo(wide.th);
    expect(turn.isAway).toBe(false);
  });
});
