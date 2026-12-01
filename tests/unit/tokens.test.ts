import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Colour tokens from docs/mockups/DECISION.md ("Inicio v2"): dark only, AA text, no violet.
const css = readFileSync('src/styles/global.css', 'utf8');
const root = css.match(/:root\s*{([^}]*)}/)?.[1] ?? '';
const t: Record<string, string> = Object.fromEntries(
  [...root.matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-f]{6,8})\b/gi)].map((m) => [m[1], m[2]]),
);

const rgb = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
const lum = (hex: string) => {
  const [r, g, b] = rgb(hex).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const hsl = (hex: string) => {
  const [r, g, b] = rgb(hex);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0 };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s };
};

describe('colour tokens', () => {
  it('match the Inicio v2 palette', () => {
    expect(t['--bg']).toBe('#07080b');
    expect(t['--accent']).toBe('#ffb547');
    expect(t['--signal']).toBe('#ff4f1f');
  });

  for (const fg of ['--fg', '--muted', '--dim', '--accent', '--signal', '--bad']) {
    for (const bg of ['--bg', '--surface', '--surface-2']) {
      it(`${fg} on ${bg} reaches 4.5:1`, () => {
        expect(contrast(t[fg] as string, t[bg] as string)).toBeGreaterThanOrEqual(4.5);
      });
    }
  }

  it('ink on the accent fill reaches 4.5:1', () => {
    expect(
      contrast(t['--on-accent'] as string, t['--accent-fill'] as string),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it('has no light theme', () => {
    expect(css).not.toContain('data-theme="light"');
  });

  it('has no violet token', () => {
    const violet = Object.entries(t).filter(([, v]) => {
      const { h, s } = hsl(v.slice(0, 7));
      return h >= 250 && h <= 290 && s > 0.25;
    });
    expect(violet).toEqual([]);
  });
});
