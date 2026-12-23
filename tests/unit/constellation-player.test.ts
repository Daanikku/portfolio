import { describe, expect, it, vi } from 'vitest';
import { createPlayer, landing } from '../../src/scripts/constellation/player';

describe('createPlayer', () => {
  it('runs a move from one end to the other and hands back what comes after', () => {
    const player = createPlayer(false);
    const seen: number[] = [];
    const done = vi.fn();
    player.play((p) => seen.push(p), 1, 1, 0, done);
    expect(player.moving).toBe(true);
    expect(player.forward).toBe(false);
    for (let i = 0; i < 3; i++) expect(player.tick(0.25)).toBeNull();
    expect(player.tick(0.25)).toBe(done);
    expect(seen).toEqual([0.75, 0.5, 0.25, 0]);
    // it is the loop's to run: the camera settles first
    expect(done).not.toHaveBeenCalled();
    expect(player.moving).toBe(false);
    expect(player.tick(0.25)).toBeNull();
  });
  it('never skips more than a quarter of a second, however long a frame took', () => {
    const player = createPlayer(false);
    let at = 0;
    player.play(
      (p) => (at = p),
      1,
      0,
      1,
      () => {},
    );
    player.tick(5);
    expect(at).toBe(0.25);
  });
  it('with reduced motion shows the end at once and never moves', () => {
    const player = createPlayer(true);
    const calls: (number | string)[] = [];
    player.play(
      (p) => calls.push(p),
      1,
      1,
      0,
      () => calls.push('done'),
    );
    expect(calls).toEqual([0, 'done']);
    expect(player.moving).toBe(false);
    expect(player.forward).toBe(true);
  });
});

describe('landing', () => {
  it('opens once, a window line (200 ms) before the move ends', () => {
    const open = vi.fn();
    const seen: number[] = [];
    const step = landing((p) => seen.push(p), 2, open);
    step(0.89);
    expect(open).not.toHaveBeenCalled();
    step(0.91);
    step(1);
    expect(open).toHaveBeenCalledTimes(1);
    expect(seen).toEqual([0.89, 0.91, 1]);
  });
  it('opens at the end of a move that only shows its last step', () => {
    const open = vi.fn();
    landing(() => {}, 0.45, open)(1);
    expect(open).toHaveBeenCalledTimes(1);
  });
});
