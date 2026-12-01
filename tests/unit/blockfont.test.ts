import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ui } from '../../src/i18n/ui';
import { GLYPHS, type Glyph, missingChars, renderBanner } from '../../src/lib/blockfont';
import { site } from '../../src/site';

// Glyphs are pixel bitmaps (`#`/`.`); renderBanner packs each 2×2 pixel cell into a quadrant char.
const QUADS = /^[ ▘▝▀▖▌▞▛▗▚▐▜▄▙▟█]*$/;
const T: Record<string, Glyph> = {
  A: ['....', '#...', '.#..', '##..', '....', '....'],
  B: ['....', '....', '..##', '##..', '.#..', '....'],
  C: ['...', '#..', '...'],
};

describe('renderBanner', () => {
  it('packs 2×2 pixel cells into quadrant characters', () => {
    // rows 1-2 → cols 0-1: TL # TR . BL . BR # = ▚ ; rows 3-4 → ## over .. = ▀
    expect(renderBanner('A', T)).toEqual([['▚ ', '▀ ']]);
  });

  it('trims rows that are empty in every glyph of the title, keeping words aligned', () => {
    // A uses rows 1-3, B rows 2-4 → band 1-4 for both words
    expect(renderBanner('A B', T)).toEqual([
      ['▚ ', '▀ '],
      [' ▄', '▜ '],
    ]);
  });

  it('pads an odd pixel width and height with blank pixels', () => {
    expect(renderBanner('C', T)).toEqual([['▘ ']]);
  });

  it('concatenates glyph cells within a word', () => {
    expect(renderBanner('AA', T)).toEqual([['▚ ▚ ', '▀ ▀ ']]);
  });

  it('keeps one height across words, and accents add rows on top', () => {
    const plain = renderBanner('Sobre mi');
    const accented = renderBanner('Sobre mí');
    expect(accented).toHaveLength(2);
    expect(new Set(accented.map((w) => w.length)).size).toBe(1);
    expect(accented[0]?.length).toBeGreaterThan(plain[0]?.length ?? 0);
  });

  it('every word row has one width and only quadrant chars', () => {
    const words = renderBanner('Una request, trazada entera');
    expect(words).toHaveLength(4);
    for (const rows of words) {
      expect(rows.length).toBeGreaterThanOrEqual(6);
      const width = rows[0]?.length;
      for (const r of rows) {
        expect(r.length).toBe(width);
        expect(r).toMatch(QUADS);
      }
    }
  });

  it('lowercase and accented input maps to the uppercase glyph', () => {
    expect(renderBanner('á')).toEqual(renderBanner('Á'));
    expect(renderBanner('evals')).toEqual(renderBanner('EVALS'));
  });

  it('unknown characters become a blank cell and do not throw', () => {
    expect(missingChars('GPT→4')).toEqual(['→']);
    expect(() => renderBanner('C++ 🚀 ✓')).not.toThrow();
    const [rows] = renderBanner('A→');
    const [a] = renderBanner('A');
    expect(rows?.[0]?.length).toBe((a?.[0]?.length ?? 0) * 2);
  });
});

describe('GLYPHS', () => {
  it('every glyph is one same-size bitmap of # and .', () => {
    const [h, w] = [GLYPHS.A?.length, GLYPHS.A?.[0]?.length];
    expect(h).toBeGreaterThan(10);
    expect(w).toBeGreaterThan(10);
    for (const [ch, g] of Object.entries(GLYPHS)) {
      expect(g.length, ch).toBe(h);
      for (const row of g) {
        expect(row.length, ch).toBe(w);
        expect(row, ch).toMatch(/^[#.]+$/);
      }
    }
  });

  it('commas and semicolons sit on the baseline, so their tail never reads as an accent below', () => {
    const lastInk = (g: Glyph | undefined) => (g ?? []).findLastIndex((r) => r.includes('#'));
    const baseline = lastInk(GLYPHS.H);
    expect(lastInk(GLYPHS[','])).toBeLessThanOrEqual(baseline);
    expect(lastInk(GLYPHS[';'])).toBeLessThanOrEqual(baseline);
  });

  it('covers the required charset', () => {
    expect(
      missingChars('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789ÁÉÍÓÚÜÑ,.;:\'’‘"“”-–!¡?¿&/()+#@%_*'),
    ).toEqual([]);
  });

  it('every title that ships renders with no missing chars', () => {
    const fromUi = Object.values(ui).flatMap((dict) =>
      Object.entries(dict)
        .filter(([k]) => /^(?!meta\.).*\.title$|^hero\.big\d$|^contact\.big\d$/.test(k))
        .map(([, v]) => v),
    );
    const root = join(process.cwd(), 'src/content');
    const mdx = readdirSync(root, { recursive: true, encoding: 'utf8' })
      .filter((f) => f.endsWith('.mdx'))
      .flatMap((f) =>
        readFileSync(join(root, f), 'utf8')
          .split('\n')
          .filter((l) => /^(title:|## )/.test(l))
          .map((l) => l.replace(/^(title:|##)\s*/, '').replace(/^['"]|['"]$/g, '')),
      );
    expect(mdx.length).toBeGreaterThan(0);
    expect(missingChars([...fromUi, ...mdx, site.name, '404.'].join(' '))).toEqual([]);
  });
});
