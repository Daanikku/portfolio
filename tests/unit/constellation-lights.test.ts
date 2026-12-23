import { describe, expect, it } from 'vitest';
import { createLights } from '../../src/scripts/constellation/lights';

const play = (lights: ReturnType<typeof createLights>, secs: number) => {
  for (let t = 0; t < secs; t += 0.05) lights.tick(0.05);
};

describe('createLights', () => {
  it('dims every galaxy as a run begins and lights the ones that are done', () => {
    const lights = createLights(3, false);
    lights.start();
    play(lights, 3);
    for (const x of lights.lit) expect(x).toBeCloseTo(0.3, 2);
    lights.arrive(1);
    lights.tick(0.05);
    play(lights, 0.6);
    expect(lights.lit[1]).toBeGreaterThan(0.8);
    expect(lights.lit[0]).toBeCloseTo(0.3, 2);
  });
  it('settles a lit galaxy back to a steady glow', () => {
    const lights = createLights(1, false);
    lights.arrive(0);
    play(lights, 6);
    expect(lights.lit[0]).toBeCloseTo(0.65, 2);
  });
  it('moves a packet along its filament only, and lights its galaxy when it gets there', () => {
    const lights = createLights(2, false);
    lights.start();
    lights.send(0, 1);
    expect(lights.along).toEqual([-1, -1]);
    const seen: number[] = [];
    for (let i = 0; i < 19; i++) {
      lights.tick(0.05);
      seen.push(lights.along[0] as number);
      expect(lights.along[1]).toBe(-1);
    }
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
    expect(seen.at(-1)).toBeGreaterThan(0.9);
    play(lights, 0.7);
    expect(lights.along[0]).toBe(-1);
    expect(lights.lit[0]).toBeGreaterThan(0.7);
  });
  it('forgets the packets on their way when it starts over', () => {
    const lights = createLights(1, false);
    lights.send(0, 1);
    lights.tick(0.2);
    lights.start();
    lights.tick(0.05);
    expect(lights.along).toEqual([-1]);
  });
  it('with reduced motion is lit from the start and sends no packets', () => {
    const lights = createLights(1, true);
    expect(lights.lit).toEqual([1]);
    lights.send(0, 1);
    lights.tick(0.05);
    expect(lights.along).toEqual([-1]);
  });
});
