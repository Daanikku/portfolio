import { describe, expect, it } from 'vitest';
import { SECTIONS } from '../../src/data/constellation';
import { buildField, GLYPHS } from '../../src/scripts/constellation/layout';

const opts = { seed: 7, background: 1400, webs: 180 };
const members = SECTIONS.reduce((sum, s) => sum + s.n, 0);

describe('buildField', () => {
  const f = buildField(opts);

  it('places every member, the core and the background', () => {
    expect(members).toBe(95);
    expect(f.positions.length / 3).toBe(members + 1 + opts.background);
    expect(f.glyphs.length).toBe(f.positions.length / 3);
  });

  it('has exactly one core symbol, λ at the origin', () => {
    const cores = [...f.groups].flatMap((g, i) => (g === -3 ? [i] : []));
    expect(cores).toHaveLength(1);
    const i = cores[0] as number;
    expect([...f.positions.slice(i * 3, i * 3 + 3)]).toEqual([0, 0, 0]);
    expect(GLYPHS[f.glyphs[i] as number]).toBe('λ');
  });

  it('links each constellation with a spanning tree plus two chords', () => {
    SECTIONS.forEach((s, i) => {
      const verts = [...f.lines.groups].filter((g) => g === i).length;
      expect(verts / 2).toBe(s.n - 1 + 2);
    });
  });

  it('puts every centre on the 62-unit shell (flattened to 0.62 in y) and starts each member list with it', () => {
    expect(f.centers).toHaveLength(SECTIONS.length);
    f.centers.forEach((c, i) => {
      const [x, y, z] = c;
      expect(Math.hypot(x, y / 0.62, z)).toBeCloseTo(62, 6);
      expect(f.members[i]?.[0]).toEqual(c);
      expect(f.members[i]).toHaveLength(SECTIONS[i]?.n as number);
    });
  });

  it('is deterministic per seed', () => {
    expect(buildField(opts)).toEqual(f);
    expect(buildField({ ...opts, seed: 8 }).positions).not.toEqual(f.positions);
  });
});
