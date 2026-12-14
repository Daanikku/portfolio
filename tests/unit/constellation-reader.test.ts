import { describe, expect, it } from 'vitest';
import { portK } from '../../src/scripts/constellation/reader';

describe('portK', () => {
  it('is 0 where the window opened, also at an anchor', () => {
    expect(portK(0, 0)).toBe(0);
    expect(portK(900, 900)).toBe(0);
  });
  it('closes over 200px of reading from there', () => {
    expect(portK(100, 0)).toBe(0.5);
    expect(portK(1000, 900)).toBe(0.5);
    expect(portK(1200, 900)).toBe(1);
  });
  it('stays open when scrolled above where it opened', () => {
    expect(portK(400, 900)).toBe(0);
  });
});
