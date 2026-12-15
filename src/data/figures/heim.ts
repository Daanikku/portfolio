// Copy and colours for the heim figures. The themes are the project's own tema.ini files
// (i3/.config/i3/ajustes/temas/), so their colours stay out of the site's tokens.
import type { Locale } from '../../i18n';

/** Token names as tema.ini spells them. */
export type Theme = { name: string; short: string; colors: Record<string, string> };

const theme = (name: string, short: string, hex: string): Theme => {
  const keys = ['bg', 'bg_alt', 'fg', 'dim', 'muted', 'accent', 'accent2', 'ok', 'warn', 'urgent'];
  return {
    name,
    short,
    colors: Object.fromEntries(hex.split(' ').map((h, i) => [keys[i], `#${h}`])),
  };
};

const THEMES = [
  theme(
    'Tokyo Night',
    'Tokyo Night',
    '1a1b26 24283b c0caf5 565f89 414868 7aa2f7 7dcfff 9ece6a e0af68 f7768e',
  ),
  theme(
    'Catppuccin Mocha',
    'Mocha',
    '1e1e2e 313244 cdd6f4 6c7086 45475a 89b4fa b4befe a6e3a1 f9e2af f38ba8',
  ),
  theme(
    'Gruvbox',
    'Gruvbox',
    '282828 3c3836 ebdbb2 928374 504945 d79921 fabd2f b8bb26 fe8019 fb4934',
  ),
  theme(
    'Catppuccin Latte',
    'Latte',
    'eff1f5 dce0e8 4c4f69 7c7f93 bcc0cc 1e66f5 7287fd 40a02b df8e1d d20f39',
  ),
];

const LINKS: [string, string][] = [
  ['i3/', '.config/i3'],
  ['polybar/', '.config/polybar'],
  ['rofi/', '.config/rofi'],
  ['picom/', '.config/picom'],
  ['kitty/', '.config/kitty'],
  ['tmux/', '.config/tmux'],
  ['x11/', '.Xresources'],
];

const touches = (yes: string, no: string, rows: [string, boolean, boolean][], result: string[]) => [
  ...rows.map(([what, ...on]) => [
    { text: what, tone: 'strong' as const },
    ...on.map((v) => ({ text: v ? yes : no, tone: v ? ('accent' as const) : ('dim' as const) })),
  ]),
  result.map((text, i) => ({ text, tone: i ? ('fg' as const) : ('strong' as const) })),
];

const es = {
  desk: {
    title: 'Un tema cambia todo el escritorio',
    label: 'Esquema del escritorio i3 con el tema',
    group: 'Tema',
    themes: THEMES,
    menu: 'tema',
    dry: 'no cambia nada, solo muestra qué haría',
    feeds: ['i3', 'polybar', 'rofi', 'kitty', 'dunst', 'gtk'],
  },
  install: {
    title: 'Qué toca install.sh',
    cols: [{ label: '' }, { label: 'debian mínimo' }, { label: 'equipo con escritorio' }],
    rows: touches(
      'instala',
      'no lo toca',
      [
        ['paquetes que falten', true, true],
        ['enlaces y tema de i3', true, true],
        ['Xorg y sonido', true, false],
        ['inicio de sesión (LightDM)', true, false],
        ['red (NetworkManager)', true, false],
      ],
      ['resultado', 'arranca directo en i3', 'i3 es una sesión más, el escritorio sigue ahí'],
    ),
  },
  stow: {
    title: 'Del repositorio a la carpeta personal',
    links: LINKS,
    layer: {
      name: 'equipos/<nombre>/',
      text: 'solo en ese equipo: paquetes, teclado, pantallas, copias',
    },
  },
  systems: {
    title: 'Dónde funciona',
    items: [
      { name: 'Debian 12', text: 'mínimo o con escritorio', state: 'yes' },
      { name: 'Debian 13', text: 'mínimo o con escritorio', state: 'yes' },
      { name: 'Ubuntu 22.04', text: 'solo con escritorio', state: 'yes' },
      { name: 'más nuevas', text: 'avisa «no probado»', state: 'warn' },
      { name: 'más viejas', text: 'se niega a instalar', state: 'no' },
    ],
  },
  tests: {
    title: 'Cómo lo pruebo',
    steps: [
      { name: 'pruebas', text: 'de los scripts propios' },
      { name: 'VM limpia', text: 'QEMU, Debian 12 y 13' },
      { name: 'install.sh', text: 'completo, desde cero' },
      { name: 'diagnóstico', text: 'de la sesión, solo lectura' },
    ],
  },
};

const en: typeof es = {
  desk: {
    ...es.desk,
    title: 'One theme changes the whole desktop',
    label: 'Sketch of the i3 desktop in the theme',
    group: 'Theme',
    menu: 'theme',
    dry: 'changes nothing, only shows what it would do',
  },
  install: {
    title: 'What install.sh touches',
    cols: [{ label: '' }, { label: 'minimal debian' }, { label: 'machine with a desktop' }],
    rows: touches(
      'installs',
      'left alone',
      [
        ['missing packages', true, true],
        ['i3 links and theme', true, true],
        ['Xorg and sound', true, false],
        ['login screen (LightDM)', true, false],
        ['network (NetworkManager)', true, false],
      ],
      ['result', 'boots straight into i3', 'i3 is one more session, the desktop stays'],
    ),
  },
  stow: {
    title: 'From the repository to the home folder',
    links: LINKS,
    layer: {
      name: 'equipos/<name>/',
      text: 'that machine only: packages, keyboard, displays, backups',
    },
  },
  systems: {
    title: 'Where it runs',
    items: [
      { name: 'Debian 12', text: 'minimal or with a desktop', state: 'yes' },
      { name: 'Debian 13', text: 'minimal or with a desktop', state: 'yes' },
      { name: 'Ubuntu 22.04', text: 'with a desktop only', state: 'yes' },
      { name: 'newer', text: 'warns “untested”', state: 'warn' },
      { name: 'older', text: 'refuses to install', state: 'no' },
    ],
  },
  tests: {
    title: 'How I test it',
    steps: [
      { name: 'tests', text: 'for the custom scripts' },
      { name: 'clean VM', text: 'QEMU, Debian 12 and 13' },
      { name: 'install.sh', text: 'in full, from scratch' },
      { name: 'diagnostic', text: 'of the session, read-only' },
    ],
  },
};

export const heim: Record<Locale, typeof es> = { en, es };
