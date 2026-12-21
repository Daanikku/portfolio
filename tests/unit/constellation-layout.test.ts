import { describe, expect, it } from 'vitest';
import type { Arm } from '../../src/data/constellation';
import {
  armAt,
  buildGalaxy,
  CAT_U,
  categoriesOf,
  categoryOf,
  column,
  filament,
  GLYPHS,
  grouped,
  HEAD_U,
  headSpines,
  headStars,
  initials,
  labelY,
  orbitFor,
  PLACES,
  ROUND,
  restingPlace,
  separate,
  spiral,
  systemsOf,
  type Vec,
} from '../../src/scripts/constellation/layout';

const arms: Arm[] = [
  {
    name: 'retrieval',
    items: [
      { label: 'pgvector', id: 'pgvector' },
      { label: 'bm25', id: 'bm25' },
    ],
  },
  { name: 'llms', items: [{ label: 'claude', id: 'claude' }] },
  {
    name: 'code',
    items: [
      { label: 'python', id: 'python' },
      { label: 'typescript', id: 'typescript' },
    ],
  },
];

describe('spiral', () => {
  it('starts near the core and ends at the rim, flat in y', () => {
    const [x0, y0, z0] = spiral(0, 2, 0, 40, 0);
    const [x1, y1, z1] = spiral(0, 2, 1, 40, 0);
    expect(Math.hypot(x0, z0)).toBeCloseTo(2, 6);
    expect(Math.hypot(x1, z1)).toBeCloseTo(40, 6);
    expect([y0, y1]).toEqual([0, 0]);
  });

  it('spaces the arms evenly round the core', () => {
    const [ax, , az] = spiral(0, 4, 0.5, 10, 0);
    const [bx, , bz] = spiral(1, 4, 0.5, 10, 0);
    const turn = Math.atan2(bz, bx) - Math.atan2(az, ax);
    expect(Math.abs(Math.cos(turn))).toBeLessThan(1e-9);
  });

  it('turns as one piece, so the arms keep their shape however long it turns', () => {
    const angle = (u: number, t: number) => {
      const [x, , z] = spiral(0, 2, u, 10, t);
      return Math.atan2(z, x);
    };
    const turned = (u: number, t: number) => {
      const d = angle(u, t) - angle(u, 0);
      return Math.atan2(Math.sin(d), Math.cos(d));
    };
    expect(turned(0.1, 1)).toBeGreaterThan(0);
    for (const t of [1, 48, 600]) expect(turned(0.1, t)).toBeCloseTo(turned(0.9, t), 6);
  });
});

describe('restingPlace', () => {
  const view = { r: 165, th: 0.6, ph: 1.25, tan: Math.tan((25 * Math.PI) / 180), oy: 34 };
  /** Where a point shows, as three.js projects it: an ordinary look-at camera. */
  const project = (p: Vec, v: typeof view, w: number, h: number) => {
    const eye: Vec = [
      v.r * Math.sin(v.ph) * Math.cos(v.th),
      v.r * Math.cos(v.ph),
      v.r * Math.sin(v.ph) * Math.sin(v.th),
    ];
    const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const cross = (a: Vec, b: Vec): Vec => [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ];
    const unit = (a: Vec): Vec => {
      const l = Math.hypot(...a);
      return [a[0] / l, a[1] / l, a[2] / l];
    };
    const ahead = unit([-eye[0], -eye[1], -eye[2]]);
    const right = unit(cross(ahead, [0, 1, 0]));
    const up = cross(right, ahead);
    const d: Vec = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]];
    const k = h / 2 / v.tan / dot(d, ahead);
    return { x: w / 2 + dot(d, right) * k, y: h / 2 - dot(d, up) * k - v.oy, far: dot(d, ahead) };
  };

  it('shows each galaxy at its place, on a desktop and on a phone', () => {
    const sky = { top: 60, bottom: 700 };
    for (const [w, h, v, set] of [
      [1200, 800, view, PLACES.wide],
      [390, 800, { ...view, r: 338 }, PLACES.tall],
      [844, 568, view, PLACES.low],
    ] as const)
      for (const place of Object.values(set)) {
        const at = project(restingPlace(place, v, { w, h }, sky), v, w, h);
        expect(at.x).toBeCloseTo(place.x * w, 4);
        expect(at.y).toBeCloseTo(60 + place.y * 640, 4);
        expect(at.far).toBeCloseTo((place.far * v.r) / 165, 4);
      }
  });

  it('keeps the galaxies together on a very wide screen', () => {
    const at = restingPlace(
      PLACES.wide.projects,
      view,
      { w: 3440, h: 900 },
      { top: 60, bottom: 800 },
    );
    expect(project(at, view, 3440, 900).x).toBeCloseTo(1720 + 0.3 * 900 * 1.75, 4);
  });

  it('goes round every section once', () => {
    expect([...ROUND].sort()).toEqual(Object.keys(PLACES.wide).sort());
  });
});

describe('buildGalaxy', () => {
  const opts = { seed: 7, n: 400, arms: 3, codeRate: 0.6, codeSize: [1, 2] as [number, number] };
  const g = buildGalaxy(opts);

  it('is mostly code: glyphs outnumber dust at the given rate', () => {
    const code = [...g.code].filter((c) => c === 1).length / opts.n;
    expect(code).toBeGreaterThan(0.5);
    expect(code).toBeLessThan(0.7);
  });

  it('keeps every star on an arm, inside the disc, with a glyph from the atlas', () => {
    for (let j = 0; j < opts.n; j++) {
      expect(g.arm[j]).toBeLessThan(opts.arms);
      expect(g.u[j]).toBeGreaterThanOrEqual(0);
      expect(g.u[j]).toBeLessThanOrEqual(1);
      expect(g.glyph[j]).toBeLessThan(GLYPHS.length);
    }
  });

  it('is deterministic per seed', () => {
    expect(buildGalaxy(opts)).toEqual(g);
    expect(buildGalaxy({ ...opts, seed: 8 }).u).not.toEqual(g.u);
  });
});

describe('systems', () => {
  const sys = systemsOf(arms);

  it('puts each item on its arm, spread between core and rim', () => {
    expect(sys.map((s) => [s.label, s.arm, s.a])).toEqual([
      ['pgvector', 'retrieval', 0],
      ['bm25', 'retrieval', 0],
      ['claude', 'llms', 1],
      ['python', 'code', 2],
      ['typescript', 'code', 2],
    ]);
    for (const s of sys) {
      expect(s.u).toBeGreaterThan(0.2);
      expect(s.u).toBeLessThan(0.92);
    }
  });

  it('draws a filament from the origin to the galaxy', () => {
    const f = filament([60, 10, -20], 12);
    expect(f).toHaveLength(13);
    expect(f[0]).toEqual([0, 0, 0]);
    expect(f[12]?.map((v) => Math.round(v))).toEqual([60, 10, -20]);
  });
});

describe('initials', () => {
  it('stands two letters in for a missing logo', () => {
    expect(initials('crispness-model')).toBe('CM');
    expect(initials('heim')).toBe('HE');
  });
});

describe('orbitFor', () => {
  const sys = systemsOf(arms);
  const uses = { 'rag-evals': ['pgvector', 'claude'], 'triage-agent': ['claude', 'typescript'] };
  const label = (id: string) => `<${id}>`;

  it('puts the projects that use a tool in its orbit, then its own arm', () => {
    const o = orbitFor('stack', sys[0] as (typeof sys)[number], sys, uses, label);
    expect(o).toEqual([
      { label: 'rag-evals', kind: 'project' },
      { label: 'bm25', kind: 'tool' },
      { label: 'claude', kind: 'tool' },
      { label: 'python', kind: 'tool' },
    ]);
  });

  it('puts a project’s tools in its orbit', () => {
    const p = { label: 'triage-agent', id: 'triage-agent', arm: 'agents', a: 0, u: 0.5 };
    expect(orbitFor('projects', p, [p], uses, label)).toEqual([
      { label: '<claude>', kind: 'tool' },
      { label: '<typescript>', kind: 'tool' },
    ]);
  });

  it('falls back to the other systems of the galaxy, at most four', () => {
    const o = orbitFor('about', sys[2] as (typeof sys)[number], sys, uses, label);
    expect(o).toHaveLength(4);
    expect(o.every((x) => x.kind === 'item')).toBe(true);
  });
});

describe('categories', () => {
  const many = (n: number) => Array.from({ length: n }, (_, k) => ({ label: `t${k}` }));
  it('groups a galaxy with more than six systems on two arms or more', () => {
    expect(
      grouped([
        { name: 'a', items: many(4) },
        { name: 'b', items: many(3) },
      ]),
    ).toBe(true);
  });
  it('leaves a galaxy of six systems or fewer as it is', () => {
    expect(grouped(arms)).toBe(false);
    expect(
      grouped([
        { name: 'a', items: many(3) },
        { name: 'b', items: many(3) },
      ]),
    ).toBe(false);
  });
  it('never groups a single arm, however full', () => {
    expect(grouped([{ name: 'a', items: many(9) }])).toBe(false);
  });
  it('never groups a galaxy whose arms each hold one system', () => {
    expect(grouped(Array.from({ length: 8 }, (_, k) => ({ name: `a${k}`, items: many(1) })))).toBe(
      false,
    );
  });
  it('makes a category of every arm of two systems or more, halfway out, with its count', () => {
    expect(categoriesOf(arms)).toEqual([
      { name: 'retrieval', a: 0, u: CAT_U, count: 2 },
      { name: 'code', a: 2, u: CAT_U, count: 2 },
    ]);
  });
  it("finds an arm's category by its arm, none for an arm of one system", () => {
    const cats = categoriesOf(arms);
    expect(categoryOf(cats, 2)?.name).toBe('code');
    expect(categoryOf(cats, 1)).toBeUndefined();
  });
  it('can make a category of every arm, for a galaxy that always shows them', () => {
    const few = [
      { name: 'work', items: many(1) },
      { name: 'education', items: many(1) },
      { name: 'certifications', items: many(3) },
    ];
    expect(grouped(few)).toBe(false);
    expect(grouped(few, 0, 1)).toBe(true);
    expect(categoriesOf(few, 1).map((c) => [c.name, c.count])).toEqual([
      ['work', 1],
      ['education', 1],
      ['certifications', 3],
    ]);
  });
});

describe('separate', () => {
  const box = (x: number, y: number) => ({ x, y, w: 80, h: 30 });
  const clear = (
    a: { x: number; y: number; w: number; h: number },
    ay: number,
    b: typeof a,
    by: number,
  ) => a.x >= b.x + b.w || b.x >= a.x + a.w || ay >= by + b.h || by >= ay + a.h;
  it('leaves boxes that do not touch where they are', () => {
    expect(separate([box(0, 0), box(200, 0)])).toEqual([0, 0]);
  });
  it('splits two overlapping chips up and down until they clear, by the gap', () => {
    const [a, b] = separate([box(0, 0), box(10, 10)], [], 6);
    expect(a).toBeLessThan(0);
    expect(b).toBeGreaterThan(0);
    expect((b as number) + 10 - ((a as number) + 30)).toBeCloseTo(6);
  });
  it('moves a chip off a fixed box without moving the fixed one', () => {
    const name = { x: 0, y: 0, w: 120, h: 40 };
    const [d] = separate([box(20, 30)], [name], 6);
    expect(clear(box(20, 30), 30 + (d as number), name, 0)).toBe(true);
  });
  it('clears a pile of three', () => {
    const boxes = [box(0, 0), box(5, 5), box(10, 10)];
    const dy = separate(boxes);
    for (let i = 0; i < 3; i++)
      for (let j = i + 1; j < 3; j++)
        expect(
          clear(
            boxes[i] as never,
            (boxes[i]?.y ?? 0) + (dy[i] as number),
            boxes[j] as never,
            (boxes[j]?.y ?? 0) + (dy[j] as number),
          ),
        ).toBe(true);
  });
});

describe('column', () => {
  const area = { x: 0, y: 60, w: 400, h: 400 };
  const chip = (x: number, y: number, w = 120) => ({ x, y, w, h: 30 });
  const clear = (b: { x: number; y: number; w: number; h: number }[], gap: number) =>
    b.every((p, i) =>
      b
        .slice(i + 1)
        .every(
          (q) =>
            p.y + p.h + gap <= q.y + 1e-6 ||
            q.y + q.h + gap <= p.y + 1e-6 ||
            p.x + p.w <= q.x ||
            q.x + q.w <= p.x,
        ),
    );
  const placed = (boxes: ReturnType<typeof chip>[], a = area, keep?: typeof area) =>
    column(boxes, a, keep, 6).map((at, i) => ({ ...(boxes[i] as (typeof boxes)[0]), ...at }));

  it('leaves chips in order and apart where they are', () => {
    expect(column([chip(10, 80), chip(50, 200)], area, undefined, 6)).toEqual([
      { x: 10, y: 80 },
      { x: 50, y: 200 },
    ]);
  });
  it('keeps the given order when their stars turn upside down', () => {
    const ys = column([chip(0, 300), chip(0, 200), chip(0, 100)], area, undefined, 6).map(
      (p) => p.y,
    );
    expect(ys).toEqual([164, 200, 236]);
  });
  it('holds them inside the area', () => {
    expect(column([chip(-40, 0), chip(390, 900)], area, undefined, 6)).toEqual([
      { x: 0, y: 60 },
      { x: 280, y: 430 },
    ]);
  });
  it('splits round the name when one would lie on it', () => {
    const keep = { x: 100, y: 200, w: 100, h: 40 };
    const out = placed([chip(90, 190), chip(90, 215)], area, keep);
    expect(out.map((b) => b.y)).toEqual([164, 246]);
  });
  it('pairs them up when one column does not fit', () => {
    const low = { x: 0, y: 0, w: 400, h: 150 };
    const out = placed(
      Array.from({ length: 8 }, (_, i) => chip(200, 10 * i)),
      low,
    );
    expect(clear(out, 6)).toBe(true);
    expect(out.every((b) => b.y >= 0 && b.y + b.h <= 150)).toBe(true);
    expect(out.slice(0, 2).map((b) => b.x)).toEqual([0, 203]);
  });
  it('never overlaps, at any turn of the galaxy', () => {
    const keep = { x: 140, y: 230, w: 120, h: 40 };
    for (let t = 0; t < 200; t++) {
      const boxes = Array.from({ length: 8 }, (_, i) => {
        const a = t * 0.1 + i * 0.3;
        return chip(200 + 180 * Math.cos(a), 250 + 25 * i * Math.sin(a));
      });
      expect(clear(placed(boxes, area, keep), 6), `turn ${t}`).toBe(true);
    }
  });
});

describe('labelY', () => {
  const sky = { top: 80, bottom: 400 };
  const name = { x: 200, y: 200, w: 180, h: 80 };

  it('keeps the full label between the header and the task controls', () => {
    expect(labelY(100, -10, 100, 40, sky, [name])).toBe(100);
    expect(labelY(100, 500, 100, 40, sky, [name])).toBe(380);
  });

  it('uses the nearest free side of the name and accounts for adjacent links', () => {
    const link = { x: 210, y: 150, w: 100, h: 40 };
    expect(labelY(260, 222, 100, 40, sky, [name])).toBe(174);
    expect(labelY(260, 222, 100, 40, sky, [name, link])).toBe(306);
    expect(labelY(100, 222, 100, 40, sky, [name, link])).toBe(222);
  });
});

describe('the galaxy of a section head', () => {
  const R = 45;
  const f = headStars({ arms: 5, n: 1200, R, seed: 90 });
  const xz = f.u.map((_, i) => [f.position[i * 3], f.position[i * 3 + 2]] as [number, number]);

  it('is the same every time', () => {
    expect(headStars({ arms: 5, n: 1200, R, seed: 90 })).toEqual(f);
  });
  it('gives every star all its attributes', () => {
    for (const list of [f.glyph, f.seed, f.arm, f.off, f.cell])
      expect(list).toHaveLength(f.u.length);
    expect(f.position).toHaveLength(f.u.length * 3);
  });
  it('keeps the glyphs of the arms apart, so they read', () => {
    const arms = xz.filter((_, i) => (f.arm[i] as number) >= 0);
    let least = Number.POSITIVE_INFINITY;
    arms.forEach(([x, z], i) => {
      for (const [a, b] of arms.slice(i + 1)) least = Math.min(least, Math.hypot(a - x, b - z));
    });
    expect(least).toBeGreaterThanOrEqual(0.48);
  });
  it('leaves the place of each category star clear on its arm', () => {
    const near = f.u.filter((u, i) => (f.arm[i] as number) >= 0 && Math.abs(u - HEAD_U) < 0.03);
    expect(near).toHaveLength(0);
  });
  it('draws a line per arm, on the spiral', () => {
    const s = headSpines(3, R, 10);
    expect(s.u).toHaveLength(3 * 10 * 2);
    expect(s.position.slice(0, 3)).toEqual(spiral(0, 3, s.u[0] as number, R, 0));
  });
  it('finds the arm a point is on', () => {
    for (const arms of [2, 3, 5])
      for (let a = 0; a < arms; a++)
        for (const u of [0.2, 0.5, 0.9]) {
          const [x, , z] = spiral(a, arms, u, R, 0);
          expect(armAt(x, z, arms, R)).toBe(a);
        }
    expect(armAt(0.5, 0, 5, R)).toBe(-1);
    expect(armAt(R * 2, 0, 5, R)).toBe(-1);
  });
});
