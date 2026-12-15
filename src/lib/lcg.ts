// snake-pixelart's random generator (snake_game/lcg.py): Xn+1 = (a · Xn + c) mod m.
export const A = 1103515245;
export const C = 12345;
export const M = 32768;

/** The board's size in cells (snake_game/config.py). */
export const BOARD = { w: 29, h: 15 };

/** The next state. a · m stays under 2^53, so plain numbers are exact. */
export const next = (x: number) => (A * x + C) % M;

/** How many of the first `n` foods land on each cell, row by row, from `seed`. Each food draws
 * three numbers as the game does: its type, its column and its row. */
export function foodCounts(seed: number, n: number): number[] {
  const counts = Array.from({ length: BOARD.w * BOARD.h }, () => 0);
  let x = seed;
  const below = (limit: number) => {
    x = next(x);
    return Math.floor((x / M) * limit);
  };
  for (let i = 0; i < n; i++) {
    x = next(x); // the food's type
    const col = below(BOARD.w);
    const cell = below(BOARD.h) * BOARD.w + col;
    counts[cell] = (counts[cell] ?? 0) + 1;
  }
  return counts;
}
