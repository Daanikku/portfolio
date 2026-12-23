// The head of a section's window: its galaxy seen in the porthole (galaxy-head.ts), with a star and
// a name on each arm (docs/mockups/w-galaxy-heads.html, 5). The level's own galaxy fades into it as
// the window opens, and back.
import * as THREE from 'three';
import type { View } from './camera';
import { DET_R, type Galaxies, type Galaxy } from './galaxy';
import { createGalaxyHead, type GalaxyHead } from './galaxy-head';
import type { Point } from './home';
import type { Kit } from './kit';
import { ARM_SPIN, armAt, type Box, HEAD_U, spiral } from './layout';
import { clamp, lerp, softly } from './math';
import { LEAN } from './port';
import type { Porthole } from './reader';
import type { HeroScreen } from './screen';

type Arm = { a: number; el: HTMLElement; name: HTMLElement; w: number; h: number; box?: Box };

export type SectionHead = ReturnType<typeof createSectionHead>;

/** `dialog`: the reader window, whose porthole holds the arms' names. */
export function createSectionHead(
  dialog: HTMLElement,
  kit: Kit,
  { screen, view, galaxies }: { screen: HeroScreen; view: View; galaxies: Galaxies },
  reduce: boolean,
) {
  const namesEl = dialog.querySelector('[data-port-arms]') as HTMLElement;
  const titleEl = dialog.querySelector('[data-port-title]') as HTMLElement;
  const { group } = galaxies;
  const soft = softly(reduce);
  const made = new Map<number, GalaxyHead>();
  /** The section whose head is on, if one is. */
  let on: { galaxy: Galaxy; stars: GalaxyHead } | null = null;
  /** 0: the level's own galaxy; 1: the head's. */
  let mix = 0;
  let arms: Arm[] = [];
  /** The arm that was pointed at last, and how lit it is. */
  let lit = -1;
  let hot = 0;
  /** The section's name: its right edge and its top, in the porthole of width `w`. */
  let title = { w: 0, right: 0, top: 0 };
  const ray = new THREE.Raycaster();
  const disc = new THREE.Plane();
  const tmp = new THREE.Vector3();

  function starsOf({ i, count }: Galaxy): GalaxyHead {
    let head = made.get(i);
    if (!head) {
      head = createGalaxyHead(kit, { arms: count, R: DET_R, seed: 90 + i });
      made.set(i, head);
    }
    return head;
  }

  function clear() {
    if (on) {
      on.galaxy.stars.material.uniforms.uShow.value = 1;
      on.stars.group.removeFromParent();
    }
    on = null;
    mix = hot = 0;
    arms = [];
    lit = -1;
    group.quaternion.identity();
    namesEl.replaceChildren();
  }

  /** The arm of the head's galaxy under the pointer, or whose name is; -1 for none. */
  function pointed(port: Porthole, { x, y }: Point): number {
    if (x < -1e3 || port.k > 0.1 || port.ride < 1) return -1;
    const near = arms.find(
      ({ box: b }) => b && x > b.x - 8 && x < b.x + b.w + 8 && y > b.y - 8 && y < b.y + b.h + 8,
    );
    if (near) return near.a;
    ray.setFromCamera(
      new THREE.Vector2((x / screen.w) * 2 - 1, 1 - (y / screen.h) * 2),
      view.camera,
    );
    disc.normal.set(0, 1, 0).applyQuaternion(group.quaternion);
    if (!ray.ray.intersectPlane(disc, tmp)) return -1;
    tmp.applyQuaternion(group.quaternion.clone().invert());
    const turn = galaxies.time * ARM_SPIN;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    return armAt(tmp.x * c + tmp.z * s, tmp.z * c - tmp.x * s, arms.length, DET_R);
  }

  /** Puts a star and its name on each arm, inside the porthole and clear of the section's name. */
  function placeNames({ rect, k }: Porthole, left: number, top: number, arm: number) {
    if (k === 0 && title.w !== rect.width) {
      const range = document.createRange();
      range.selectNodeContents(titleEl);
      const right = range.getBoundingClientRect().right - rect.left;
      title = { w: rect.width, right, top: titleEl.offsetTop - 34 };
      for (const x of arms) [x.w, x.h] = [x.name.offsetWidth, x.name.offsetHeight];
    }
    const seen = clamp((mix - 0.55) * 3, 0, 1) * Math.max(0, 1 - k * 2.5);
    namesEl.style.opacity = seen.toFixed(3);
    const { th } = view.rig;
    for (const x of arms) {
      tmp.set(...spiral(x.a, arms.length, HEAD_U, DET_R, galaxies.time));
      // -1 on the far side of the core, 1 on the near one
      const near = (tmp.x * Math.cos(th) + tmp.z * Math.sin(th)) / tmp.length();
      const p = view.project(tmp.applyQuaternion(group.quaternion));
      const [px, py] = [p.x - left, p.y - top];
      const nameTop = clamp(py - 15 - x.h, 8, Math.max(8, rect.height - x.h - 8));
      const inside = clamp(px - x.w / 2, 10, Math.max(10, rect.width - x.w - 12));
      // never on the section's name: beside it
      const low = clamp((nameTop + x.h - title.top) / 16, 0, 1);
      const nameLeft = lerp(inside, Math.max(inside, title.right + 14), low);
      x.box = { x: nameLeft + left, y: nameTop + top, w: x.w, h: x.h };
      x.el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
      x.name.style.transform = `translate(${(nameLeft - px).toFixed(1)}px, ${(nameTop - py).toFixed(1)}px)`;
      x.el.style.opacity = lerp(0.62, 1, near * 0.5 + 0.5).toFixed(3);
      x.el.classList.toggle('on', x.a === arm);
    }
  }

  return {
    clear,
    get mix() {
      return mix;
    },
    /** What its arms' names cover, once they are the ones that show. */
    get boxes(): Box[] {
      return arms.flatMap((x) => (x.w && x.box) || []);
    },
    /** Back to the level's own galaxy at once. */
    drop() {
      mix = 0;
    },
    build(galaxy: Galaxy) {
      if (on?.galaxy === galaxy) return;
      clear();
      const stars = starsOf(galaxy);
      stars.group.visible = false;
      group.add(stars.group);
      on = { galaxy, stars };
      title.w = 0;
      arms = galaxy.arms.map((arm, a) => {
        const el = document.createElement('div');
        el.className = 'parm';
        const name = document.createElement('span');
        name.textContent = arm.name;
        // an arm of the projects is one project: there is nothing to count
        if (arm.items.length > 1 && galaxy.id !== 'projects') {
          const n = document.createElement('small');
          n.textContent = String(arm.items.length);
          name.append(n);
        }
        el.append(document.createElement('i'), name);
        return { a, el, name, w: 0, h: 0 };
      });
      namesEl.replaceChildren(...arms.map((x) => x.el));
    },
    /** `port`: the porthole, if a section's window is open. `centred`: the galaxy landed in the
     * middle of the screen, so it fades with the window's ride. `resting`: over the galaxy, with
     * nothing under way. `dt` is capped, `raw` is not. */
    tick(o: {
      port: Porthole | null;
      dt: number;
      raw: number;
      pointer: Point;
      centred: boolean;
      resting: boolean;
    }) {
      if (!on) return;
      const { port } = o;
      const { galaxy, stars } = on;
      const goal = port ? 1 : 0;
      // on real time (`raw`), not on the capped `dt`: on a slow machine two galaxies cost the most
      if (port && o.centred) mix = port.ride;
      else mix += (goal - mix) * soft(0.004, o.raw);
      if (Math.abs(goal - mix) < 0.004) mix = goal;
      galaxy.stars.material.uniforms.uShow.value = 1 - mix;
      // covered, it is not drawn (in a system's window, the dive has put it away itself)
      if (mix > 0 || o.resting) galaxy.stars.visible = mix < 1;
      const { th } = view.rig;
      group.quaternion.setFromAxisAngle(tmp.set(Math.cos(th), 0, Math.sin(th)), -LEAN * mix);
      group.updateMatrixWorld();
      const arm = port ? pointed(port, o.pointer) : -1;
      if (arm > -1) lit = arm;
      hot += ((arm > -1 ? 1 : 0) - hot) * soft(0.002, o.dt);
      stars.tick(mix, port?.k ?? 0, galaxies.time, lit, hot);
      if (!port) {
        // the next window may be a system's, whose head has no arms to name
        namesEl.style.opacity = '0';
        return;
      }
      const { rect } = port;
      const { x: left, y: top } = screen.local({ clientX: rect.left, clientY: rect.top });
      const dpr = kit.shared.uPx.value;
      const bottom = screen.h - top - rect.height;
      stars.frame(left * dpr, bottom * dpr, (left + rect.width) * dpr, (screen.h - top) * dpr);
      placeNames(port, left, top, arm);
    },
  };
}
