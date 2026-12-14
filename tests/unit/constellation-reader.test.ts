import { describe, expect, it } from 'vitest';
import { galaxyKicker, portK } from '../../src/scripts/constellation/reader';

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

describe('galaxyKicker', () => {
  const w = { galaxy: 'galaxia', system: 'sistema', systems: 'sistemas' };
  it('counts one system in the singular', () => {
    expect(galaxyKicker(1, w)).toBe('galaxia · 1 sistema');
  });
  it('counts the rest in the plural', () => {
    expect(galaxyKicker(0, w)).toBe('galaxia · 0 sistemas');
    expect(galaxyKicker(6, w)).toBe('galaxia · 6 sistemas');
  });
});
