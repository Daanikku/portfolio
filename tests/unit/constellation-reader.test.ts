import { describe, expect, it } from 'vitest';
import { discAt, portHeight, portK } from '../../src/scripts/constellation/reader';

describe('portK', () => {
  it('closes over 200px of reading', () => {
    expect(portK(0)).toBe(0);
    expect(portK(100)).toBe(0.5);
    expect(portK(1200)).toBe(1);
  });
  it('stays open when a touch pulls the text past its top', () => {
    expect(portK(-40)).toBe(0);
  });
});

describe('discAt', () => {
  it('fits the disc to the porthole, whichever side is short', () => {
    expect(discAt(960, 300).r).toBeCloseTo(460.8);
    expect(discAt(960, 210).r).toBeCloseTo(325.5);
  });
  it('sits higher on a phone, over the name', () => {
    expect(discAt(358, 250).y).toBeLessThan(discAt(960, 300).y);
  });
});

describe('portHeight', () => {
  it('is the open height however far reading has closed it', () => {
    for (const k of [0, 0.3, 0.8]) expect(portHeight(300 - k * (300 - 64), k)).toBeCloseTo(300);
  });
});
