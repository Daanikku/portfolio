// The visitor's hands on the scene: the pointer, fingers, the wheel and the keys, on whatever level
// they are. A galaxy's name is part of it, so a drag that starts on one turns the universe too.
import type { SectionId } from '../../components/types';
import { TILT, type View } from './camera';
import type { Config } from './config';
import type { Point } from './home';
import type { HomeTurn } from './home-turn';
import type { Journey } from './journey';
import { clamp } from './math';
import type { Names } from './names';
import type { Player } from './player';
import { AWAY, type HeroScreen } from './screen';
import type { Tags } from './tags';
import type { Windows } from './windows';

/** How far (px) a press moves before it is a drag and no longer a click. */
const SLOP = 6;
/** How near and how far the wheel takes the camera from a galaxy and from a system, by its distance
 * at rest. */
const REACH: Record<1 | 2, [near: number, far: number]> = { 1: [0.55, 1.8], 2: [0.5, 2] };
const ARROWS: Record<string, [x: number, y: number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

export function createInput(
  canvas: HTMLCanvasElement,
  labels: readonly HTMLAnchorElement[],
  config: Pick<Config, 'sections' | 'uses'>,
  o: {
    screen: HeroScreen;
    view: View;
    player: Player;
    turn: HomeTurn;
    names: Names;
    tags: Tags;
    journey: Journey;
    windows: Windows;
  },
) {
  const { screen, view, player, turn, names, tags, journey, windows } = o;
  const { rig, goal } = view;
  let pointer: Point = AWAY;
  let dragging = false;
  /** How far the press has moved (px), and where it was last. */
  let moved = 0;
  let last: [x: number, y: number] = [0, 0];
  /** Fingers on the home, by pointer: two of them bring it nearer or further. */
  const fingers = new Map<number, Point>();
  let pinch = 0;
  const spread = () => {
    const [a, b] = [...fingers.values()] as [Point, Point];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  function press(e: PointerEvent) {
    if (e.button > 0) return;
    screen.touched();
    dragging = true;
    moved = 0;
    last = [e.clientX, e.clientY];
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    if (journey.place.lv !== 0) return;
    turn.take();
    rig.vt = rig.vp = 0;
    fingers.set(e.pointerId, screen.local(e));
    if (fingers.size === 2) {
      pinch = spread();
      dragging = false;
    }
  }
  function move(e: PointerEvent) {
    const home = journey.place.lv === 0;
    // a finger points at nothing: on the home it only turns
    if (!home || e.pointerType !== 'touch') pointer = screen.local(e);
    if (home && e.pointerType === 'mouse') names.dropFocus();
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, screen.local(e));
    if (fingers.size === 2 && home) {
      const d = spread();
      if (d > 0) turn.zoomTo((turn.zoom * pinch) / d);
      pinch = d;
      return;
    }
    if (!dragging) return;
    const dx = e.clientX - last[0];
    const dy = e.clientY - last[1];
    moved += Math.abs(dx) + Math.abs(dy);
    if (player.moving) return;
    last = [e.clientX, e.clientY];
    if (home) {
      turn.drag(dx, dy);
      return;
    }
    rig.vt = dx * 0.0042;
    rig.vp = -dy * 0.0042;
    rig.th += rig.vt;
    rig.ph = clamp(rig.ph + rig.vp, ...TILT);
  }
  function release(e: PointerEvent) {
    fingers.delete(e.pointerId);
    if (!dragging) return;
    dragging = false;
    if (journey.place.lv === 0) turn.release();
    // a press on a name is a click on its link
    const click = e.type === 'pointerup' && moved < SLOP && e.currentTarget === canvas;
    if (!click || player.moving) return;
    if (journey.place.lv === 0) journey.enterGalaxy(names.at(screen.local(e)));
    else if (tags.picked.cat) journey.enterCategory(tags.picked.cat.a);
    else if (tags.picked.sys) journey.enterSystem(tags.picked.sys);
  }
  function wheel(e: WheelEvent) {
    if (player.moving) return;
    e.preventDefault();
    const { lv } = journey.place;
    if (lv === 0) {
      screen.touched();
      // a notch of a wheel is 8 %; a trackpad's pinch (ctrlKey) sends many small steps
      const px = e.deltaY * (e.deltaMode === 1 ? 33 : 1) * (e.ctrlKey ? 10 : 1);
      turn.zoomTo(turn.zoom * Math.exp(clamp(px, -100, 100) * 0.0008));
      return;
    }
    const [near, far] = REACH[lv].map((k) => view.rest(lv) * k) as [number, number];
    goal.r = clamp(goal.r * (1 + Math.sign(e.deltaY) * 0.08), near, far);
  }
  const grips: HTMLElement[] = [canvas, ...labels];
  for (const el of grips) {
    el.addEventListener('pointerdown', press);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('wheel', wheel);
    // from a name it may leave straight to the header: over the sky again, the canvas says where
    el.addEventListener('pointerleave', () => {
      pointer = AWAY;
    });
  }
  canvas.addEventListener('dblclick', (e) => {
    const onSky = names.at(screen.local(e)) < 0;
    if (journey.place.lv === 0 && !player.moving && onSky) turn.goHome();
  });
  labels.forEach((l, i) => {
    l.draggable = false;
    l.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      // the end of a drag is not a click (a key press, `detail` 0, always is)
      if (e.detail === 0 || moved < SLOP) journey.enterGalaxy(i);
    });
  });

  /** The home's keys: the arrows turn it and Esc undoes it, unless the visitor is typing. */
  function homeKey(e: KeyboardEvent) {
    const typing = (e.target as Element | null)?.closest?.('input, textarea, select, .dock');
    if (typing || player.moving || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape') {
      turn.goHome();
      return;
    }
    const arrow = ARROWS[e.key];
    // up and down belong to a page that scrolls (a phone on its side)
    if (!arrow || (arrow[1] && screen.scrolls)) return;
    e.preventDefault();
    screen.touched();
    turn.nudge(arrow);
  }
  document.addEventListener('keydown', (e) => {
    // with the reader window open, Esc belongs to it (the dialog closes itself)
    if (windows.isOpen) return;
    if (journey.place.lv === 0) homeKey(e);
    else if (e.key !== 'Escape') return;
    else if (windows.gliding) windows.callOff();
    else journey.back();
  });

  // A tool chip in the stack panel lights its system (inside the galaxy) or the projects galaxy.
  const projects = config.sections.indexOf('projects' satisfies SectionId);
  document.addEventListener('tool:hover', (e) => {
    const { detail: tool } = e as CustomEvent<string | null>;
    const { place } = journey;
    if (place.lv !== 1) {
      const used = tool && Object.values(config.uses).some((u) => u.includes(tool));
      names.light(used ? projects : -1);
      return;
    }
    const sys = place.galaxy.systems.find((x) => x.id && x.id === tool);
    // a tool of a closed category lights its category's chip
    const cat = sys && sys.a !== place.arm ? place.galaxy.categoryOf(sys) : undefined;
    tags.hover(cat ? { cat: cat.name } : { sys: sys?.label });
  });

  return {
    /** Where the pointer is; a finger on the home points at nothing. */
    get pointer() {
      return pointer;
    },
    get dragging() {
      return dragging;
    },
    /** Dragging for long enough to be no click. */
    get turning() {
      return dragging && moved >= SLOP;
    },
  };
}
