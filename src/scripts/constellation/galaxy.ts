// A galaxy once it is open (level 1): its stars, the systems along its arms and the categories a
// crowded one folds them into. Each is made the first time it is needed, and kept.
import * as THREE from 'three';
import type { SectionId } from '../../components/types';
import type { Arm } from '../../data/constellation';
import type { Config } from './config';
import type { Kit } from './kit';
import {
  categoriesOf,
  categoryOf,
  type GalaxyCategory,
  type GalaxySystem,
  grouped,
  spiral,
  systemsOf,
} from './layout';
import { createStars, type Stars } from './stars';

/** Its disc's radius (world units). */
export const DET_R = 45;

type Placed = { pos: THREE.Vector3 };
export type System = GalaxySystem & Placed;
export type Category = GalaxyCategory & Placed;
export type Galaxy = {
  /** Its section's place in the config. */
  i: number;
  id: SectionId;
  stars: Stars;
  arms: Arm[];
  /** How many arms it is drawn with: at least one. */
  count: number;
  systems: System[];
  cats: Category[];
  /** A crowded galaxy shows its arms as categories first (`grouped` in layout.ts). */
  grouped: boolean;
  /** It always does (`categorised` in the config), so its chips are also laid out in columns. */
  always: boolean;
  /** The category a system unfolds from in a crowded galaxy; none for a system on its own. */
  categoryOf(s: { a: number }): Category | undefined;
  /** The only system of arm `a`'s category: there is nothing to unfold, so it opens directly. */
  onlyOf(a: number): System | undefined;
};

const placed = <T>(x: T): T & Placed => ({ ...x, pos: new THREE.Vector3() });

export type Galaxies = ReturnType<typeof createGalaxies>;

export function createGalaxies(
  config: Pick<Config, 'sections' | 'galaxies' | 'categorised'>,
  kit: Kit,
  scene: THREE.Scene,
) {
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);
  const known = new Map<number, Galaxy>();
  /** The open galaxy's own clock, which turns it. */
  let time = 0;

  function make(i: number): Galaxy {
    const id = config.sections[i] as SectionId;
    const arms = config.galaxies[id] ?? [];
    const always = config.categorised.includes(id);
    const count = Math.max(1, arms.length);
    const stars = createStars(kit, {
      seed: 40 + i,
      // per arm: a galaxy of five is as dense as one of two
      n: (kit.small ? 350 : 850) * count,
      arms: count,
      R: DET_R,
      thick: 0.07,
      near: 42,
      // far enough to stay lit in the reader window's porthole, seen from well back
      far: 380,
      pulse: true,
      codeRate: 0.58,
      codeSize: [1.35, 2.2],
    });
    const systems = systemsOf(arms).map(placed);
    const cats = categoriesOf(arms, always ? 1 : undefined).map(placed);
    const crowded = always ? grouped(arms, 0, 1) : grouped(arms);
    const of = (s: { a: number }) => (crowded ? categoryOf(cats, s.a) : undefined);
    return {
      i,
      id,
      stars,
      arms,
      count,
      systems,
      cats,
      grouped: crowded,
      always,
      categoryOf: of,
      onlyOf: (a) => (of({ a })?.count === 1 ? systems.find((s) => s.a === a) : undefined),
    };
  }
  function of(i: number): Galaxy {
    let galaxy = known.get(i);
    if (!galaxy) {
      galaxy = make(i);
      known.set(i, galaxy);
    }
    return galaxy;
  }
  /** Puts its systems and categories where its arms are now. */
  function follow({ systems, cats, count }: Galaxy) {
    for (const s of [...systems, ...cats]) s.pos.set(...spiral(s.a, count, s.u, DET_R, time));
  }

  return {
    group,
    get time() {
      return time;
    },
    turn(dt: number) {
      time += dt;
    },
    of,
    follow,
    /** Leaves galaxy `i` alone on its level, every category closed, turning on from `at`. */
    open(i: number, at: number): Galaxy {
      time = at;
      const galaxy = of(i);
      group.clear();
      group.add(galaxy.stars);
      galaxy.stars.visible = true;
      const { uArmDim, uArmSel } = galaxy.stars.material.uniforms;
      uArmDim.value = 0;
      uArmSel.value = -1;
      follow(galaxy);
      return galaxy;
    },
  };
}
