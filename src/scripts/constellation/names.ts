// The home's texts: the name at its centre and each galaxy's, a link that follows it. They are what
// a visitor points at, with the pointer, the focus or a tool elsewhere on the page.
import * as THREE from 'three';
import type { View } from './camera';
import { GAL_R, labelScale, type Point } from './home';
import { type Box, spiral } from './layout';
import { smooth as sm } from './math';
import { createPreview } from './preview';
import type { HeroScreen } from './screen';
import type { Universe } from './universe';

const ORIGIN = new THREE.Vector3();

export type Names = ReturnType<typeof createNames>;

export function createNames(
  labels: readonly HTMLAnchorElement[],
  coreBox: HTMLElement,
  { screen, view, universe }: { screen: HeroScreen; view: View; universe: Universe },
  reduce: boolean,
) {
  const items = labels.map((l) => l.parentElement as HTMLElement);
  const preview = createPreview(items, reduce);
  /** The galaxy whose name the pointer is on, whose name has the focus, and the one a tool lights. */
  let over = -1;
  let focused = -1;
  let lit = -1;
  /** The one pointed at, however it is; none while the camera or the visitor moves it. */
  let hover = -1;
  /** Each small galaxy's disc on screen, this frame. */
  let discs: { x: number; y: number; rad: number; behind: boolean }[] = [];
  /** What the name and the labels cover, this frame. */
  let boxes: Box[] = [];
  /** The names show once the opening has brought the universe near: from afar they are a heap. */
  let landed = false;
  const tmp = new THREE.Vector3();

  labels.forEach((l, i) => {
    l.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'touch') return;
      over = i;
      screen.touched();
    });
    l.addEventListener('pointerleave', () => {
      over = -1;
    });
    l.addEventListener('focus', () => {
      focused = l.matches(':focus-visible') ? i : -1;
    });
    l.addEventListener('blur', () => {
      focused = -1;
    });
  });

  /** The galaxy under a point of the screen, or -1. */
  function at(p: Point): number {
    let best = -1;
    let bd = Number.POSITIVE_INFINITY;
    discs.forEach((disc, i) => {
      // a disc seen from above: wider than it is tall
      const d = Math.hypot(disc.x - p.x, (disc.y - p.y) * 1.4);
      if (!disc.behind && d < disc.rad && d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  }

  return {
    at,
    get hover() {
      return hover;
    },
    get boxes(): readonly Box[] {
      return boxes;
    },
    /** A tool that is pointed at lights the galaxy that uses it (-1: none does). */
    light(i: number) {
      lit = i;
    },
    /** The pointer takes over from the keyboard. */
    dropFocus() {
      focused = -1;
    },
    /** Its galaxy opens: nothing is pointed at any more. */
    letGo() {
      over = focused = -1;
    },
    /** They may have changed size (a font, a resize). */
    remeasure: preview.resize,
    focus(i: number) {
      labels[i]?.focus({ preventScroll: true });
    },
    /** `live`: whether they can be pointed at; `shown`: whether the universe is the level drawn;
     * `warp`: how far into a jump the scene is. */
    tick(o: {
      dt: number;
      time: number;
      warp: number;
      live: boolean;
      pointer: Point;
      shown: boolean;
    }) {
      const { rig, goal, camera, project, right } = view;
      discs = labels.map((_, i) => {
        const c = universe.centre(i);
        const p = project(c);
        const edge = project(tmp.copy(c).addScaledVector(right, GAL_R * universe.scale(i)));
        return { ...p, rad: Math.max(48, Math.hypot(edge.x - p.x, edge.y - p.y)) };
      });
      const pointedAt = [over, focused, lit].find((i) => i > -1) ?? at(o.pointer);
      hover = o.live ? pointedAt : -1;
      const pc = project(ORIGIN);
      const [cw, ch] = screen.core;
      const near = rig.r / Math.max(1, goal.r);
      landed ||= near < 1.15;
      const arrived = landed ? 1 : sm(1.6, 1.15, near);
      const core = { x: pc.x - cw / 2, y: pc.y - ch / 2, w: cw, h: ch };
      const names = discs.map((p, i): Box => {
        const s = labelScale(
          screen.w,
          camera.position.distanceTo(universe.centre(i)),
          universe.scale(i),
        );
        // every section reads the same: far ones are smaller, not dimmer
        const alpha = p.behind ? 0 : (1 - o.warp * 2) * arrived;
        const label = labels[i] as HTMLElement;
        const [w = 0, h = 0] = (screen.labels[i] ?? []).map((x) => x * s);
        (items[i] as HTMLElement).style.transform = `translate(${p.x}px, ${p.y}px)`;
        label.style.setProperty('--s', s.toFixed(3));
        label.style.setProperty('--o', Math.max(0, alpha).toFixed(3));
        label.classList.toggle('hot', hover === i);
        return { x: p.x - w / 2, y: p.y - h / 2, w, h };
      });
      boxes = [core, ...names];
      if (o.shown)
        preview.tick({
          dt: o.dt,
          on: hover,
          names,
          // the name's own letters: its halo gives way
          core: { x: core.x + 28, y: core.y + 18, w: cw - 56, h: ch - 36 },
          tips: (i, n) => {
            const holder = universe.holder(i);
            holder.updateMatrixWorld();
            const tips = Array.from({ length: n }, (_, a) =>
              project(holder.localToWorld(tmp.set(...spiral(a, n, 1.14, GAL_R, o.time)))),
            );
            return { centre: discs[i] as (typeof discs)[number], tips };
          },
          screen: { w: screen.w, h: screen.h },
          sky: screen.sky,
        });
      coreBox.style.transform = `translate(${pc.x}px, ${pc.y}px) translate(-50%, -50%)`;
    },
  };
}
