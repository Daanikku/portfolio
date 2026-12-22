// What is round the home's galaxies (docs/mockups/z-home-diorama.html), on every side, so turning
// the universe shows: a sheet of dust on the plane they share, glyphs over and under it that slide
// past, and other galaxies far off.
import * as THREE from 'three';
import { GLYPHS, rng } from './layout';

const TAU = Math.PI * 2;

export type SpaceKit = {
  /** A phone gets half of everything. */
  small: boolean;
  sprite(
    position: number[],
    glyph: number[],
    size: number[],
    code: number[],
    colour: number[],
    o: { alpha: number },
  ): THREE.Points;
  galaxy(o: { seed: number; n: number; arms: number; R: number }): THREE.Points;
};

export function createSpace({ small, sprite, galaxy }: SpaceKit): THREE.Group {
  const space = new THREE.Group();
  const share = small ? 0.5 : 1;
  const rnd = rng(17);
  const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  const glyph = () => Math.floor(rnd() * GLYPHS.length);

  const cloud = (
    n: number,
    alpha: number,
    star: () => { at: [number, number, number]; size: number; code: boolean; lime?: boolean },
  ) => {
    const stars = Array.from({ length: Math.round(n * share) }, star);
    space.add(
      sprite(
        stars.flatMap((s) => s.at),
        stars.map(glyph),
        stars.map((s) => s.size),
        stars.map((s) => (s.code ? 1 : 0)),
        stars.map((s) => (s.lime ? 1 : 0)),
        { alpha },
      ),
    );
  };
  cloud(2300, 0.6, () => {
    const r = 16 + 150 * Math.sqrt(rnd());
    const t = rnd() * TAU;
    const code = rnd() < 0.2;
    const size = code ? 1.7 + rnd() * 1.1 : 0.7 + rnd() * 0.7;
    return { at: [Math.cos(t) * r, gauss() * 3.2, Math.sin(t) * r], size, code };
  });
  cloud(130, 0.42, () => {
    const r = 40 + 130 * rnd();
    const t = rnd() * TAU;
    const y = (rnd() < 0.5 ? -1 : 1) * (22 + rnd() * 70);
    const at: [number, number, number] = [Math.cos(t) * r, y, Math.sin(t) * r];
    return { at, size: 2.2 + rnd() * 2.2, code: true, lime: rnd() < 0.12 };
  });

  const far = Math.round(26 * share);
  for (let i = 0; i < far; i++) {
    const o = galaxy({ seed: 200 + i, n: 170, arms: 2 + (i % 3), R: 22 + rnd() * 26 });
    // evenly round the sky, most of them under the plane: the camera looks down
    const y = 0.35 - (1.3 * (i + 0.5)) / far;
    const q = Math.sqrt(1 - Math.min(1, y * y));
    const t = i * 2.39996;
    const r = 380 + rnd() * 260;
    o.position.set(Math.cos(t) * q * r, y * r, Math.sin(t) * q * r);
    o.rotation.set(rnd() * 2 - 1, rnd() * TAU, rnd() * 2 - 1);
    space.add(o);
  }
  return space;
}
