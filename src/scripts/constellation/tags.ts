// The texts over an open galaxy or a system: its name, its categories and systems as buttons, its
// arms' names and its planets'. They follow what they name and keep clear of each other.
import * as THREE from 'three';
import type { View } from './camera';
import type { Category, Galaxy, System } from './galaxy';
import { DET_R } from './galaxy';
import type { Point } from './home';
import { type Box, column, perRow, separate, spiral } from './layout';
import type { Logos } from './logos';
import { clamp, ease, easeOut, smooth as sm, softly } from './math';
import type { HeroScreen } from './screen';
import type { Planet, StarSystem } from './system';

type Tag = {
  el: HTMLElement;
  /** Its size (px) and its current nudge up or down, off its neighbours. */
  w?: number;
  h?: number;
  dy?: number;
  /** In a column: its top on screen and the widest it may be. */
  y?: number;
  max?: number;
  /** Whether it shows, and where `unstack` or `columnOf` put it. */
  lit?: boolean;
  box?: Box;
} & (
  | { kind: 'name' }
  | { kind: 'arm'; a: number }
  | { kind: 'cat'; c: Category }
  /** `k` of `n`: its place on its arm, the order it leaves its category in. */
  | { kind: 'sys'; s: System; k: number; n: number }
  | { kind: 'planet'; p: Planet }
);
/** A tag to lay out, and the point it belongs to. */
type Chip = { t: Tag } & Point;

const ORIGIN = new THREE.Vector3();
/** Between a column's chips (px): tight, so five categories clear the name on a phone. */
const GAP = 4;
/** From a chip's left edge to its star (px). */
const PIN = 15;
/** How far (px) a star can be pointed at, off its chip. */
const REACH = 26;

/** What this frame needs to know of the rest of the scene. */
type TagsFrame = {
  dt: number;
  galaxy: Galaxy;
  /** The open category's arm, -1 while the categories show. */
  arm: number;
  /** The galaxy's clock, and how much of it has been drawn. */
  time: number;
  reveal: number;
  /** How far the names have stepped aside for a trip, and for the window's head. */
  aside: number;
  head: number;
  /** A window is open over the galaxy: nothing behind it is a link. */
  covered: boolean;
  moving: boolean;
  /** Where the pointer is, while it can pick a star on the canvas. */
  pointer: Point | null;
};

export type Tags = ReturnType<typeof createTags>;

export function createTags(
  layer: HTMLElement,
  { screen, view, logos }: { screen: HeroScreen; view: View; logos: Logos },
  on: { category(a: number): void; system(s: System): void },
  reduce: boolean,
) {
  const { project, put } = view;
  const { stage } = screen;
  const soft = softly(reduce);
  let tags: Tag[] = [];
  let crumb: HTMLElement | null = null;
  /** 0: a crowded galaxy shows its categories; 1: the open one's systems along its arm. */
  let unfolded = 0;
  /** What is pointed at by its chip (or a tool elsewhere), and by its star on the canvas. */
  let hovered = { sys: '', cat: '' };
  let picked: { sys?: System; cat?: Category } = {};
  const tmp = new THREE.Vector3();

  function add(tag: Tag) {
    layer.append(tag.el);
    tags.push(tag);
  }
  function text(tag: keyof HTMLElementTagNameMap, cls: string, content: string) {
    const el = document.createElement(tag);
    el.className = cls;
    el.textContent = content;
    return el;
  }
  /** A chip that opens something: `point` says what is pointed at while it is, or has the focus. */
  function chip(cls: string, pick: () => void, point: (is: boolean) => void) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = cls;
    el.addEventListener('click', pick);
    for (const type of ['mouseenter', 'focus']) el.addEventListener(type, () => point(true));
    for (const type of ['mouseleave', 'blur']) el.addEventListener(type, () => point(false));
    return el;
  }
  function categoryChip(c: Category) {
    const el = chip(
      'sys cat',
      () => on.category(c.a),
      (is) => {
        hovered.cat = is ? c.name : '';
      },
    );
    el.dataset.cat = c.name;
    const n = document.createElement('small');
    n.textContent = String(c.count);
    el.append(c.name, n);
    return el;
  }
  function systemChip(s: System) {
    const el = chip(
      'sys',
      () => on.system(s),
      (is) => {
        hovered.sys = is ? s.label : '';
      },
    );
    el.dataset.sys = s.label;
    el.append(text('span', 'nm', s.label));
    logos.lead(el, s.label, 'has-ic');
    return el;
  }

  /** The galaxy's name on screen, without its padding, and the crumb under it. */
  function nameBox(): Box | undefined {
    const el = tags.find((t) => t.kind === 'name')?.el;
    if (!el) return undefined;
    const c = project(ORIGIN);
    const w = el.offsetWidth - 56;
    const h = el.offsetHeight - 36;
    return { x: c.x - w / 2, y: c.y - h / 2, w, h: h / 2 + el.offsetHeight / 2 + 4 };
  }
  /** A chip's box with its star at its point, measured once. */
  function boxOf({ t, x, y }: Chip): Box {
    t.w ||= t.el.offsetWidth;
    t.h ||= t.el.offsetHeight;
    return { x: x - PIN, y: y - t.h / 2, w: t.w, h: t.h };
  }
  /** Lays chips out in a column inside the stage, in their order, however the galaxy turns. */
  function columnOf(chips: Chip[], dt: number) {
    let boxes = chips.map(boxOf);
    // a name wider than its place ends in an ellipsis
    const max = Math.floor(perRow(boxes, stage, GAP) === 2 ? (stage.w - GAP) / 2 : stage.w);
    if (chips.some(({ t }) => t.max !== max)) {
      for (const { t } of chips) {
        t.max = max;
        t.el.style.maxWidth = `${max}px`;
        t.w = 0;
      }
      boxes = chips.map(boxOf);
    }
    const k = soft(0.002, dt);
    column(boxes, stage, nameBox(), GAP).forEach((at, i) => {
      const { t } = chips[i] as Chip;
      const { w, h } = boxes[i] as Box;
      // every chip eases from one clear column to the next, so none crosses another on the way
      t.y = t.y === undefined ? at.y : t.y + (at.y - t.y) * k;
      t.box = { x: at.x, y: t.y, w, h };
      t.el.style.transform = `translate(${at.x}px, ${t.y}px)`;
    });
  }
  /** How far (px) a label from `x` to `x + w` reaches out of the stage: past its left edge (< 0)
   * or under the panel (> 0). */
  const under = (x: number, w: number) =>
    Math.max(0, x + w - stage.x - stage.w) + Math.min(0, x - stage.x);
  /** Nudges labels up or down so none lies on another or on the name, and off the panel. */
  function unstack(chips: Chip[], dt: number) {
    const boxes = chips.map((c) => {
      const box = boxOf(c);
      return { ...box, x: box.x - under(box.x, box.w) };
    });
    const name = nameBox();
    const dy = separate(boxes, name ? [name] : []);
    const k = soft(0.002, dt);
    chips.forEach(({ t, y }, i) => {
      const goal = dy[i] as number;
      t.dy = t.dy === undefined ? goal : t.dy + (goal - t.dy) * k;
      const box = boxes[i] as Box;
      t.box = { ...box, y: box.y + t.dy };
      t.el.style.transform = `translate(${box.x}px, ${y + t.dy}px) translate(0, -50%)`;
    });
  }

  /** The star under the pointer on the canvas: a category's, while they show, or a system's. */
  function pick(D: Galaxy, arm: number, at: Point): typeof picked {
    const { grouped, cats, systems, categoryOf } = D;
    let best: typeof picked = {};
    let near = REACH;
    const closer = (pos: THREE.Vector3) => {
      const p = project(pos);
      const d = Math.hypot(p.x - at.x, p.y - at.y);
      if (d >= near) return false;
      near = d;
      return true;
    };
    if (grouped && arm < 0) for (const c of cats) if (closer(c.pos)) best = { cat: c };
    for (const s of systems) {
      // a crowded galaxy: the systems on their own while its categories show, else the open
      // category's
      if (grouped && (categoryOf(s) ? s.a !== arm : arm >= 0)) continue;
      if (closer(s.pos)) best = { sys: s };
    }
    return best;
  }

  /** Focuses a chip that is only now showing: until the next frame it is still hidden, and a
   * hidden button takes no focus (with reduced motion there is no frame in between). */
  function focus(is: (t: Tag) => boolean) {
    const t = tags.find(is);
    if (!t) return;
    t.el.style.visibility = '';
    t.el.focus({ preventScroll: true });
  }

  return {
    layer,
    get picked(): Readonly<typeof picked> {
      return picked;
    },
    /** Points at a system or a category from elsewhere on the page. */
    hover(o: { sys?: string; cat?: string }) {
      hovered = { sys: o.sys ?? '', cat: o.cat ?? '' };
    },
    unfold(p: number) {
      unfolded = p;
    },
    clear() {
      layer.replaceChildren();
      tags = [];
    },
    nameGalaxy(name: string, D: Galaxy) {
      const title = text('div', 'gcore', name);
      crumb = document.createElement('small');
      title.append(crumb);
      add({ el: title, kind: 'name' });
      // a crowded galaxy names its arms on category chips; the others name them at the tips
      if (D.grouped) for (const c of D.cats) add({ el: categoryChip(c), kind: 'cat', c });
      else if (D.id !== 'about')
        D.arms.forEach(({ name }, a) => {
          add({ el: text('div', 'arm', `// ${name}`), kind: 'arm', a });
        });
      for (const s of D.systems) {
        const mates = D.systems.filter((x) => x.a === s.a);
        add({ el: systemChip(s), kind: 'sys', s, k: mates.indexOf(s), n: mates.length });
      }
    },
    namePlanets(planets: readonly Planet[]) {
      for (const p of planets) add({ el: text('div', 'planet', p.label), kind: 'planet', p });
    },
    /** The open category: the name's crumb, and which chips take focus. */
    open(D: Galaxy, a: number) {
      const name = a < 0 ? '' : (D.arms[a]?.name ?? '');
      if (crumb) crumb.textContent = name ? `/ ${name}` : '';
      for (const t of tags) {
        if (t.kind === 'cat') {
          t.el.inert = a >= 0;
          // a category of one system opens a window: it has nothing to expand
          if (!D.onlyOf(t.c.a)) t.el.setAttribute('aria-expanded', String(t.c.a === a));
        } else if (t.kind === 'sys' && D.grouped)
          // a system on its own steps aside, like the other chips, while a category is open
          t.el.inert = D.categoryOf(t.s) ? t.s.a !== a : a >= 0;
      }
    },
    focusCategory: (a: number) => focus((t) => t.kind === 'cat' && t.c.a === a),
    /** A category's first system. */
    focusFirst: (a: number) => focus((t) => t.kind === 'sys' && t.s.a === a),
    focusSystem: (label?: string) => focus((t) => t.kind === 'sys' && t.s.label === label),

    tick(f: TagsFrame) {
      const { galaxy: D, arm, reveal } = f;
      // each on its star, unless there is no room: the systems of an open category, the categories
      // and the open category's in a column, and the rest
      const spread: Chip[] = [];
      const heads: Chip[] = [];
      const listed: Chip[] = [];
      const loose: Chip[] = [];
      /** Pins a chip's star to `p`; it is still to be laid out. */
      const pin = (t: Tag, p: THREE.Vector3): Chip => {
        put(t.el, p, `translate(-${PIN}px, -50%)`);
        return { t, ...project(p) };
      };

      /** Puts a tag in its place and says how much of it shows (0 to 1). */
      const stand = (t: Exclude<Tag, { kind: 'planet' }>): number => {
        if (t.kind === 'name') {
          put(t.el, ORIGIN, 'translate(-50%, -50%)');
          if (crumb) crumb.style.opacity = unfolded.toFixed(3);
          return sm(0.3, 0.8, reveal);
        }
        if (t.kind === 'arm') {
          tmp.set(...spiral(t.a, D.count, 1.08, DET_R, f.time));
          put(t.el, tmp, 'translate(-50%, -50%)');
          t.w ||= t.el.offsetWidth;
          // an arm's name stays beside its tip and in sight, and gives way to the chips
          const at = project(tmp);
          const y = clamp(at.y, stage.y + 8, stage.y + stage.h - 8);
          loose.push({ t, x: at.x - t.w / 2 + PIN, y });
          return sm(0.8, 1, reveal);
        }
        if (t.kind === 'cat') {
          t.el.classList.toggle('hot', (hovered.cat || picked.cat?.name) === t.c.name);
          // the categories fold towards the core as the open one's systems unfold
          const chip = pin(t, tmp.copy(t.c.pos).lerp(ORIGIN, ease(unfolded) * 0.6));
          // beside its arm where there is room; a phone's sliver of sky takes a column
          if (screen.mobile() && (D.always || D.cats.length === D.arms.length)) {
            t.el.style.visibility = '';
            heads.push(chip);
          } else {
            t.y = undefined;
            loose.push(chip);
          }
          return sm(t.c.u - 0.05, t.c.u + 0.05, reveal * 1.08) * (1 - sm(0, 0.6, unfolded));
        }
        t.el.classList.toggle('hot', (hovered.sys || picked.sys?.label) === t.s.label);
        const home = D.categoryOf(t.s);
        if (!home) {
          loose.push(pin(t, t.s.pos));
          const shown = sm(t.s.u - 0.05, t.s.u + 0.05, reveal * 1.08);
          // on its own in a crowded galaxy: it fades with the chips while a category is open
          return D.grouped ? shown * (1 - sm(0, 0.6, unfolded)) : shown;
        }
        // a system of a crowded galaxy leaves its category's chip, one after another
        const turn = (t.k / Math.max(1, t.n - 1)) * 0.3;
        const q = t.s.a === arm ? sm(0.25 + turn, 0.65 + turn, unfolded) : 0;
        const chip = pin(t, tmp.lerpVectors(home.pos, t.s.pos, easeOut(q)));
        if (!D.always) {
          if (q > 0) spread.push(chip);
        } else if (t.s.a === arm) {
          // the whole category from the start: a chip that joined later would push the others
          t.el.style.visibility = '';
          listed.push(chip);
        } else t.y = undefined;
        return q;
      };

      for (const t of tags) {
        if (t.kind === 'planet') continue;
        // behind its window's head there is nothing to lay out
        if (f.covered && f.head === 1) {
          t.el.style.visibility = 'hidden';
          t.lit = false;
          continue;
        }
        const shown = stand(t) * (f.covered ? 0 : (1 - f.aside) * (1 - f.head));
        t.el.style.opacity = shown.toFixed(3);
        t.lit = shown > 0.05;
        if (shown < 0.001) t.el.style.visibility = 'hidden';
        t.el.style.pointerEvents = shown > 0.5 && !f.moving ? '' : 'none';
      }
      if (spread.length) unstack(spread, f.dt);
      if (loose.length) unstack(loose, f.dt);
      if (heads.length) columnOf(heads, f.dt);
      if (listed.length) columnOf(listed, f.dt);
      picked = f.pointer ? pick(D, arm, f.pointer) : {};
    },
    /** A planet's name follows it, and shows while it is pointed at. */
    tickPlanets({ group, hot }: Pick<StarSystem, 'group' | 'hot'>) {
      for (const t of tags) {
        if (t.kind !== 'planet') continue;
        tmp.copy(t.p.pos).multiplyScalar(group.scale.x).add(group.position);
        put(t.el, tmp, 'translate(-50%, calc(-100% - 26px))');
        t.el.classList.toggle('on', t.p === hot);
      }
    },
    /** What the ones that show cover, so the stars next to them dim. */
    get boxes(): Box[] {
      return tags.flatMap((t) => {
        const box = t.lit && (t.kind === 'name' ? nameBox() : t.box);
        return box ? [box] : [];
      });
    },
  };
}
