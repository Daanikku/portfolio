import { describe, expect, it } from 'vitest';
import { SECTIONS } from '../../src/data/constellation';
import { buildField } from '../../src/scripts/constellation/layout';

const opts = { seed: 7, background: 1400, webs: 180 };
const members = SECTIONS.reduce((sum, s) => sum + s.n, 0);

describe('buildField', () => {
  const f = buildField(opts);

  it('places every member and the background', () => {
    expect(members).toBe(95);
    expect(f.positions.length / 3).toBe(members + opts.background);
    expect(f.glyphs.length).toBe(f.positions.length / 3);
  });

  it('leaves the centre to the name: no star sits on the origin', () => {
    for (let i = 0; i < f.positions.length / 3; i++) {
      const [x, y, z] = f.positions.slice(i * 3, i * 3 + 3) as unknown as number[];
      expect(Math.hypot(x as number, y as number, z as number)).toBeGreaterThan(0);
    }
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
