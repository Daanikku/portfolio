import { describe, expect, it } from 'vitest';
import { isLocale, localizePath, switchLocalePath, t, tn, type UIKey } from '../../src/i18n';
import { ui } from '../../src/i18n/ui';

describe('t', () => {
  it('keeps the same keys and placeholders in both languages', () => {
    const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
    expect(Object.keys(ui.es).sort()).toEqual(Object.keys(ui.en).sort());
    for (const key of Object.keys(ui.en) as UIKey[]) {
      expect(placeholders(ui.es[key] ?? ''), key).toEqual(placeholders(ui.en[key]));
    }
  });

  it('returns the Spanish string', () => {
    expect(t('es', 'nav.projects')).toBe('Proyectos');
  });

  it('returns the English string', () => {
    expect(t('en', 'nav.projects')).toBe('Projects');
  });

  it('falls back to English when a key is missing in es', () => {
    const key = 'nav.projects' satisfies UIKey;
    const es = ui.es as Record<string, string | undefined>;
    const saved = es[key];
    delete es[key];
    try {
      expect(t('es', key)).toBe('Projects');
    } finally {
      es[key] = saved;
    }
  });
});

describe('tn', () => {
  it('counts one in the singular and the rest in the plural', () => {
    expect(tn('en', 'head.projects', 1)).toBe('1 project');
    expect(tn('en', 'head.projects', 0)).toBe('0 projects');
    expect(tn('es', 'head.tools', 19)).toBe('19 herramientas');
  });
});

describe('localizePath', () => {
  it('prefixes the locale and adds a trailing slash', () => {
    expect(localizePath('/projects', 'es')).toBe('/es/projects/');
  });

  it('maps the root to the locale home', () => {
    expect(localizePath('/', 'es')).toBe('/es/');
  });
});

describe('switchLocalePath', () => {
  it('swaps the locale of a nested path', () => {
    expect(switchLocalePath('/en/projects/rag-evals/', 'es')).toBe('/es/projects/rag-evals/');
  });

  it('swaps the locale of a home path', () => {
    expect(switchLocalePath('/en/', 'es')).toBe('/es/');
  });
});

describe('isLocale', () => {
  it('rejects unknown locales', () => {
    expect(isLocale('fr')).toBe(false);
  });
});
