import { describe, expect, it } from 'vitest';
import { about, KINDS, type Role, rolesByKind } from '../../src/data/about';

const role = (name: string, kind: Role[4]): Role => [name, '2026', '', { mark: 'X' }, kind];

describe('rolesByKind', () => {
  it('orders the kinds and keeps the written order inside each', () => {
    const roles = [
      role('c1', 'certs'),
      role('e', 'education'),
      role('c2', 'certs'),
      role('w', 'work'),
    ];
    expect(rolesByKind(roles).map((g) => [g.kind, g.roles.map((r) => r[0])])).toEqual([
      ['work', ['w']],
      ['education', ['e']],
      ['certs', ['c1', 'c2']],
    ]);
  });
  it('leaves out a kind with no entries', () => {
    expect(rolesByKind([role('c', 'certs')]).map((g) => g.kind)).toEqual(['certs']);
    expect(rolesByKind([])).toEqual([]);
  });
});

describe('experience', () => {
  it('has the same kinds in the same order in both locales', () => {
    const kinds = (l: 'en' | 'es') => about[l].experience.map((r) => r[4]);
    expect(kinds('es')).toEqual(kinds('en'));
    expect(rolesByKind(about.en.experience).map((g) => g.kind)).toEqual(KINDS);
  });
  it('lists the newest certificates first', () => {
    const certs = rolesByKind(about.en.experience).find((g) => g.kind === 'certs');
    const years = certs?.roles.map((r) => Number(r[1])) ?? [];
    expect(years).toEqual([...years].sort((a, b) => b - a));
  });
});
