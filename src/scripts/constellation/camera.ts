// The camera: a rig that orbits a target and eases to its goal, and what it sees on the screen.
import * as THREE from 'three';
import type { Kit } from './kit';
import { tanOf } from './math';
import { FOV, GAL_FOV, GAL_LENS, type Shot } from './port';
import type { HeroScreen } from './screen';

/** The sky (px) a galaxy needs to show its arms whole; with less, the camera steps back. */
const GAL_SKY = 960;
/** How far up and down a galaxy or a system tilts (the camera's polar angle). */
export const TILT: [lo: number, hi: number] = [0.35, 2.75];

export type View = ReturnType<typeof createView>;

export function createView(screen: HeroScreen, shared: Kit['shared']) {
  const camera = new THREE.PerspectiveCamera(GAL_FOV, 1, 0.1, 3000);
  /** Where it is: its target, its distance and angles round it, how fast a drag or a flick turns
   * it (radians a frame), its offset on screen (px) and, during a dive, its bank. */
  const rig = {
    target: new THREE.Vector3(),
    r: 0,
    th: 0,
    ph: 0,
    vt: 0,
    vp: 0,
    ox: 0,
    oy: 0,
    roll: 0,
  };
  /** Where it is going. */
  const goal: Shot = { r: 0, ox: 0, oy: 0, fov: GAL_FOV };
  /** Its right, in the world. */
  const right = new THREE.Vector3();
  const seen = new THREE.Vector3();
  const lens = () => tanOf(camera.fov);
  const project = (p: THREE.Vector3) => {
    seen.copy(p).project(camera);
    return {
      x: (seen.x * 0.5 + 0.5) * screen.w,
      y: (-seen.y * 0.5 + 0.5) * screen.h,
      behind: seen.z > 1,
    };
  };

  return {
    camera,
    rig,
    goal,
    right,
    /** Half of what its lens sees across, one unit away. */
    lens,
    project,
    /** Its distance at rest over an open galaxy (1) or a system (2). */
    rest(lv: 1 | 2) {
      if (lv === 2) return screen.mobile() ? 60 : 36;
      const near = 95 * Math.max(1, GAL_SKY / Math.max(1, screen.stage.w));
      return (screen.mobile() ? 190 : near) * GAL_LENS;
    },
    resize() {
      camera.aspect = screen.w / screen.h;
      camera.updateProjectionMatrix();
    },
    /** Stands the camera where the rig is. */
    place() {
      const t = rig.target;
      const s = Math.sin(rig.ph);
      camera.position.set(
        t.x + rig.r * s * Math.cos(rig.th),
        t.y + rig.r * Math.cos(rig.ph),
        t.z + rig.r * s * Math.sin(rig.th),
      );
      camera.lookAt(t);
      if (rig.roll) camera.rotateZ(rig.roll);
      shared.uZoom.value = tanOf(FOV) / lens();
      shared.uUnit.value = (screen.h * shared.uPx.value) / (2 * lens());
      camera.setViewOffset(screen.w, screen.h, rig.ox, rig.oy, screen.w, screen.h);
      // `project` runs before the render: with the last frame's matrices the labels trail the scene
      camera.updateMatrixWorld();
      right.setFromMatrixColumn(camera.matrixWorld, 0);
    },
    /** Places an element, hides it out of sight and returns its screen coordinates for layout. */
    put(el: HTMLElement, p: THREE.Vector3, extra: string) {
      const at = project(p);
      const { x, y, behind } = at;
      const out = behind || x < -80 || x > screen.w + 80 || y < -40 || y > screen.h + 40;
      el.style.visibility = out ? 'hidden' : '';
      el.style.transform = `translate(${x}px, ${y}px) ${extra}`;
      return at;
    },
  };
}
