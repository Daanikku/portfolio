import { describe, expect, it } from 'vitest';
import { SAMPLES } from '../../src/data/crispness-samples';
import { contrast, rootColors } from '../../src/lib/contrast';
import { BOARD, foodCounts, M, next } from '../../src/lib/lcg';
import { nearest, polynomial, rmse, tree } from '../../src/lib/regression';

// The in-sample errors published in docs/content/crispness-results.md.
describe('crispness models', () => {
  it('has the 150 measurements at 106 temperatures', () => {
    expect(SAMPLES).toHaveLength(150);
    expect(new Set(SAMPLES.map(([x]) => x)).size).toBe(106);
  });

  it.each([
    [1, 1.302],
    [2, 1.292],
    [3, 1.05],
    [4, 1.048],
    [5, 1.046],
  ])('degree %i fits within %f dB', (degree, error) => {
    expect(rmse(SAMPLES, polynomial(SAMPLES, degree))).toBeCloseTo(error, 3);
  });

  it('the tree and the neighbours match the published errors', () => {
    expect(rmse(SAMPLES, tree(SAMPLES, 5))).toBeCloseTo(0.841, 3);
    expect(rmse(SAMPLES, nearest(SAMPLES, 3))).toBeCloseTo(0.9, 3);
  });
});

describe('snake generator', () => {
  it('visits every state before repeating: its period is m', () => {
    const seen = new Set<number>();
    for (let x = 1; !seen.has(x); x = next(x)) seen.add(x);
    expect(seen.size).toBe(M);
  });

  it('places every food on the board', () => {
    const counts = foodCounts(2026, 500);
    expect(counts).toHaveLength(BOARD.w * BOARD.h);
    expect(counts.reduce((a, b) => a + b, 0)).toBe(500);
  });
});

describe('contrast', () => {
  it('matches the WCAG extremes', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrast('#777777', '#777777')).toBe(1);
  });

  it('reads the tokens of a stylesheet', () => {
    expect(rootColors(':root { --bg: #07080b; --w: 3px; }')).toEqual({ '--bg': '#07080b' });
  });
});
