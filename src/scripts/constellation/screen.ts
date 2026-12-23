// The hero as a screen: its size, what the header, the dock and an open panel leave free of it, and
// the size of the texts that have to fit there.
import type { Point, Size, Sky } from './home';
import type { Box } from './layout';

/** A pointer that is over nothing. */
export const AWAY: Point = { x: -1e4, y: -1e4 };
/** How wide a galaxy's panel is (px), where it stands beside the sky. */
const PANEL = 440;
/** What the free sky keeps clear of its edges (px). */
const SIDE = 8;

export type HeroScreen = ReturnType<typeof createScreen>;

/** `core`: the name's box; `labels`: the galaxies' names. */
export function createScreen(hero: HTMLElement, core: HTMLElement, labels: readonly HTMLElement[]) {
  const bar = document.querySelector<HTMLElement>('header.bar');
  const dock = document.querySelector<HTMLElement>('.dock');
  let w = 0;
  let h = 0;
  let coreSize: Size = [0, 0];
  let labelSizes: Size[] = [];
  /** The part of the hero that the header and the dock leave free, from top to bottom. */
  const sky: Sky = { top: 0, bottom: 0 };
  /** The part that an open panel leaves free too. */
  const stage: Box = { x: 0, y: 0, w: 0, h: 0 };
  const mobile = () => hero.clientWidth < 768;
  const dockHeight = () =>
    Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dock-h')) || 0;

  /** The texts and the sky: what a font or the dock may change on their own. */
  function measure() {
    sky.top = (bar?.offsetHeight ?? 0) + SIDE;
    // the dock is fixed over the hero; until its script shows it, the hero's own floor
    sky.bottom = (dock?.offsetHeight ? dock.offsetTop : h) - SIDE;
    coreSize = [core.offsetWidth, core.offsetHeight];
    labelSizes = labels.map((l): Size => [l.offsetWidth, l.offsetHeight]);
  }
  function measureStage() {
    const top = (bar?.offsetHeight ?? 0) + SIDE;
    const right = mobile() ? w : w - Math.min(PANEL, w);
    // on a phone the panel is a sheet, half the screen tall, on top of the dock
    const bottom = mobile()
      ? h - dockHeight() - innerHeight / 2
      : Math.min(h - dockHeight(), dock?.offsetTop || h);
    stage.x = SIDE;
    stage.y = top;
    stage.w = right - 2 * SIDE;
    stage.h = bottom - SIDE - top;
  }

  return {
    get w() {
      return w;
    },
    get h() {
      return h;
    },
    get core() {
      return coreSize;
    },
    get labels(): readonly Size[] {
      return labelSizes;
    },
    sky: sky as Readonly<Sky>,
    stage: stage as Readonly<Box>,
    mobile,
    dockHeight,
    measure,
    measureStage,
    resize() {
      w = hero.clientWidth;
      h = hero.clientHeight;
      measure();
      measureStage();
    },
    /** Whether it is taller than the window (a phone on its side), so the page scrolls. */
    get scrolls() {
      return h > innerHeight;
    },
    /** How far down the home's camera looks (px). */
    get homeOffset() {
      // upright, or taller than the window: the middle of the free sky
      return w < h || h > innerHeight
        ? (h - sky.top - sky.bottom) / 2 + (w < 600 ? 24 : 0)
        : dockHeight() / 2;
    },
    /** How far aside and down a galaxy rests, on the centre of the sky its panel leaves free (it
     * sits on the right; a sheet at the bottom on a phone). */
    get besidePanel(): [ox: number, oy: number] {
      return mobile() ? [0, h * 0.22] : [Math.min(PANEL, w) / 2, dockHeight() / 2];
    },
    /** The window's centre, where the reader window's line is drawn. */
    get centre(): [ox: number, oy: number] {
      const box = hero.getBoundingClientRect();
      return [w / 2 - (innerWidth / 2 - box.left), h / 2 - (innerHeight / 2 - box.top)];
    },
    /** A pointer's place on it. */
    local(e: { clientX: number; clientY: number }): Point {
      const box = hero.getBoundingClientRect();
      return { x: e.clientX - box.left, y: e.clientY - box.top };
    },
    /** The visitor has found out that it moves: its hint goes. */
    touched() {
      hero.dataset.touched = 'true';
    },
    /** Runs `fn` when the texts, the header or the dock change size, and once to begin with. */
    watch(fn: () => void) {
      const ro = new ResizeObserver(fn);
      for (const el of [core, bar, ...labels, dock]) if (el) ro.observe(el);
    },
  };
}
