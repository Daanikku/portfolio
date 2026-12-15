// Copy for the portfolio figures. The contrast ratios are computed from global.css at build time.
import homeEn from '../../assets/home-en.jpg';
import homeEs from '../../assets/home-es.jpg';
import type { Locale } from '../../i18n';

/** The text tokens, read against --surface. */
const TOKENS = ['--fg', '--accent', '--muted', '--bad', '--dim'];

const langs = (rows: [string, string, string, string][], notice: string) =>
  rows.map(([has, es, en, canonical]) => [
    { text: has, tone: 'strong' as const },
    ...[es, en].map((text) => ({
      text,
      tone: text.includes(notice) ? ('fg' as const) : ('accent' as const),
    })),
    canonical,
  ]);

const es = {
  home: {
    src: homeEs,
    alt: 'La página de inicio: las galaxias de cada sección alrededor del nombre Daniel Cardona',
  },
  load: {
    title: 'Qué recibe cada visitante',
    yes: 'sí',
    no: 'no',
    checks: [
      { ask: '¿JavaScript?', otherwise: 'HTML completo, sin animación' },
      { ask: '¿WebGL2?', otherwise: 'lista simple de enlaces' },
      { ask: '¿navegador libre?', otherwise: 'espera a que lo esté' },
    ],
    end: 'universo en three.js',
  },
  languages: {
    title: 'Una página, dos idiomas',
    cols: [
      { label: 'existe en' },
      { label: '/es/ muestra' },
      { label: '/en/ muestra' },
      { label: 'canónica' },
    ],
    rows: langs(
      [
        ['es y en', 'español', 'inglés', 'cada una, la suya'],
        ['solo en', 'inglés, con aviso', 'inglés', '/en/'],
        ['solo es', 'español', 'español, con aviso', '/es/'],
      ],
      'aviso',
    ),
  },
  contrast: {
    title: 'El contraste de cada color de texto',
    tokens: TOKENS,
    note: 'La marca es el mínimo, 4.5:1. Una prueba en la CI lo revisa en cada cambio.',
  },
  gates: {
    title: 'Lo que pasa antes de publicar',
    jobs: [
      { name: 'quality', checks: ['lint', 'tipos', 'vitest', 'build'] },
      { name: 'e2e', checks: ['con js', 'sin js', 'escritorio', 'móvil'] },
      { name: 'pr-title', checks: ['conventional commit'] },
    ],
    end: 'main',
  },
};

const en: typeof es = {
  home: {
    src: homeEn,
    alt: 'The home page: a galaxy for each section around the name Daniel Cardona',
  },
  load: {
    title: 'What each visitor gets',
    yes: 'yes',
    no: 'no',
    checks: [
      { ask: 'JavaScript?', otherwise: 'full HTML, no animation' },
      { ask: 'WebGL2?', otherwise: 'a plain list of links' },
      { ask: 'browser idle?', otherwise: 'waits until it is' },
    ],
    end: 'three.js universe',
  },
  languages: {
    title: 'One page, two languages',
    cols: [
      { label: 'exists in' },
      { label: '/es/ shows' },
      { label: '/en/ shows' },
      { label: 'canonical' },
    ],
    rows: langs(
      [
        ['es and en', 'Spanish', 'English', 'each its own'],
        ['en only', 'English, with a notice', 'English', '/en/'],
        ['es only', 'Spanish', 'Spanish, with a notice', '/es/'],
      ],
      'notice',
    ),
  },
  contrast: {
    title: 'The contrast of every text colour',
    tokens: TOKENS,
    note: 'The mark is the minimum, 4.5:1. A test in CI checks it on every change.',
  },
  gates: {
    title: 'What happens before it ships',
    jobs: [
      { name: 'quality', checks: ['lint', 'types', 'vitest', 'build'] },
      { name: 'e2e', checks: ['with js', 'without js', 'desktop', 'mobile'] },
      { name: 'pr-title', checks: ['conventional commit'] },
    ],
    end: 'main',
  },
};

export const portfolio: Record<Locale, typeof es> = { en, es };
