// Pure field generation for the hero constellation, ported from
// docs/mockups/h-orchestrated-constellation.html. No DOM, no three.js: the scene feeds these
// typed arrays straight into BufferAttributes.
import { SECTIONS } from '../../data/constellation';

export const GLYPHS: readonly string[] = [
  '{}',
  '=>',
  'fn',
  'λ',
  '//',
  '#',
  '::',
  '0x',
  '()',
  '[]',
  '<>',
  '&&',
  '||',
  '!=',
  '==',
  '++',
  '->',
  '$',
  '@',
  '%',
  '*',
  '/*',
  '*/',
  '</>',
  ';',
  '?.',
  '??',
  '...',
  '~',
  '|>',
  '1',
  '0',
  'def',
  'let',
  'if',
  '∑',
  'Δ',
  '∂',
  'π',
];
const ANCHOR = GLYPHS.indexOf('</>');
/** Group ids below 0: background (-1), chords between centres (-2). The centre has no star:
 * the name (`.core` in Constellation.astro) sits on the origin, where the spokes meet. */
export const GROUP = { background: -1, chord: -2 } as const;

type Vec = [number, number, number];

export type Field = {
  positions: Float32Array;
  glyphs: Float32Array;
  groups: Float32Array;
  sizes: Float32Array;
  phases: Float32Array;
  lines: { positions: Float32Array; groups: Float32Array; alpha: Float32Array };
  centers: Vec[];
  /** Per section; `members[i][0]` is the centre. */
  members: Vec[][];
};

const dist = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export function buildField(opts: { seed: number; background: number; webs: number }): Field {
  let seed = opts.seed;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const rs = (a: number, b: number) => a + rnd() * (b - a);
  const glyph = () => Math.floor(rnd() * (GLYPHS.length - 1));

  const pos: number[] = [];
  const gly: number[] = [];
  const grp: number[] = [];
  const size: number[] = [];
  const phase: number[] = [];
  const lpos: number[] = [];
  const lgrp: number[] = [];
  const lalpha: number[] = [];
  const centers: Vec[] = [];
  const members: Vec[][] = [];
  const star = (p: Vec, g: number, group: number, s: number, ph: number) => {
    pos.push(...p);
    gly.push(g);
    grp.push(group);
    size.push(s);
    phase.push(ph);
  };
  const line = (a: Vec, b: Vec, group: number, alpha: number) => {
    lpos.push(...a, ...b);
    lgrp.push(group, group);
    lalpha.push(alpha, alpha);
  };

  SECTIONS.forEach((section, i) => {
    // golden-angle spread on a shell flattened in y
    const k = (i + 0.5) / SECTIONS.length;
    const y = 1 - 2 * k;
    const r = Math.sqrt(1 - y * y);
    const th = i * 2.39996 + 0.6;
    const ctr: Vec = [Math.cos(th) * r * 62, y * 0.62 * 62, Math.sin(th) * r * 62];
    centers.push(ctr);
    const pts: Vec[] = [ctr];
    star(ctr, ANCHOR, i, 24, rs(0, 6.28));
    for (let j = 1; j < section.n; j++) {
      const p: Vec = [
        ctr[0] + rs(-1, 1) * rs(6, 13),
        ctr[1] + rs(-1, 1) * rs(4, 10),
        ctr[2] + rs(-1, 1) * rs(4, 9),
      ];
      pts.push(p);
      star(p, glyph(), i, rs(13, 17), rs(0, 6.28));
    }
    members.push(pts);
    // Prim's minimum spanning tree, then two chords
    const tree = [0];
    const out = pts.map((_, j) => j).slice(1);
    while (out.length) {
      let best: [number, number, number] = [0, 0, Number.POSITIVE_INFINITY];
      for (const a of tree)
        for (const b of out) {
          const d = dist(pts[a] as Vec, pts[b] as Vec);
          if (d < best[2]) best = [a, b, d];
        }
      line(pts[best[0]] as Vec, pts[best[1]] as Vec, i, 0.55);
      tree.push(best[1]);
      out.splice(out.indexOf(best[1]), 1);
    }
    for (let e = 0; e < 2; e++) {
      const a = pts[Math.floor(rnd() * pts.length)] as Vec;
      const b = pts[Math.floor(rnd() * pts.length)] as Vec;
      line(a, b, i, 0.55);
    }
  });

  const bg: Vec[] = [];
  for (let i = 0; i < opts.background; i++) {
    const rad = rs(30, 240);
    const u = rs(-1, 1);
    const t = rs(0, Math.PI * 2);
    const s = Math.sqrt(1 - u * u);
    const p: Vec = [rad * s * Math.cos(t), rad * u, rad * s * Math.sin(t)];
    bg.push(p);
    star(p, glyph(), GROUP.background, rs(4.5, 8.5), rs(0, 6.28));
  }
  // a sparse web through the field: each sampled star links to its nearest sampled neighbour
  for (let i = 0; i < opts.webs && bg.length > 1; i++) {
    const a = bg[Math.floor(rnd() * bg.length)] as Vec;
    let best: Vec | null = null;
    let bd = Number.POSITIVE_INFINITY;
    for (let t = 0; t < 120; t++) {
      const b = bg[Math.floor(rnd() * bg.length)] as Vec;
      const d = dist(a, b);
      if (d > 1 && d < bd) {
        bd = d;
        best = b;
      }
    }
    if (best && bd < 28) line(a, best, GROUP.background, 0.14);
  }
  centers.forEach((c, i) => {
    line(c, centers[(i + 1) % centers.length] as Vec, GROUP.chord, 0.1);
  });

  return {
    positions: new Float32Array(pos),
    glyphs: new Float32Array(gly),
    groups: new Float32Array(grp),
    sizes: new Float32Array(size),
    phases: new Float32Array(phase),
    lines: {
      positions: new Float32Array(lpos),
      groups: new Float32Array(lgrp),
      alpha: new Float32Array(lalpha),
    },
    centers,
    members,
  };
}
