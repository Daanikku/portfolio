// The galaxy in the head of a section's window (docs/mockups/w-galaxy-heads.html, 5): glyphs that
// read one by one, lit by the core in the sun's three tones, and a line of light along each arm.
// It lies over the level's own galaxy (same spiral, same turn), which fades into it as the
// window opens (scene.ts, `tickHead`).
import * as THREE from 'three';
import { ARM_SPIN, headSpines, headStars } from './layout';

/** The three tones of a system's sun: hot next to the core, the accent, and cold further out. */
const RAMP = `
  uniform vec3 uCold, uAcc, uSig;
  vec3 ramp(float l){ return l > .9 ? uSig : l > .3 ? uAcc : uCold * .62; }`;

/** The middle of an atlas cell that holds the glyph: drawing only that much of it fills less than
 * half the pixels, and this many glyphs are most of the head's cost. */
const TRIM = 0.62;

/** `uArm`: the arm pointed at, `uHot` how much (0 to 1). The glyphs behind a name give way to it
 * (`uQuiet`: centre and half size, in px), and so do those far out of the porthole (`uFrame`: its
 * left, bottom, right and top, in px): its window's text is not read over them. */
const starVs = (quiet: number) => `
  attribute float aGlyph, aSeed, aU, aArm, aOff, aCell;
  uniform float uTime, uUnit, uShow, uArm, uHot, uR;
  uniform vec2 uRes;
  uniform vec4 uQuiet[${quiet}], uFrame;
  varying float vA, vL, vGlyph;
  void main(){
    vec4 mv = modelViewMatrix * vec4(position, 1.);
    float arm = step(-.5, aArm);
    float on = 1. - step(.5, abs(aArm - uArm));
    float pulse = arm * smoothstep(.075, 0., abs(fract(uTime * .11 + aArm * .37) * 1.25 - aU));
    vL = 1.16 * exp(-length(position.xz) / uR * 3.1) + (1. - aOff) * .42 - .04;
    vL += (aSeed - .5) * .34 + pulse * .55 + uHot * on * .35;
    vA = clamp(vL * 1.3, .13, 1.) * uShow * (.86 + .14 * sin(uTime * 1.4 + aSeed * 40.));
    vA *= mix(1., mix(.35, 1.15, on), uHot * arm);
    vGlyph = aGlyph;
    gl_PointSize = aCell * uUnit / max(-mv.z, .1) * ${TRIM};
    gl_Position = projectionMatrix * mv;
    vec2 px = (gl_Position.xy / gl_Position.w * .5 + .5) * uRes;
    vec2 out2 = max(max(uFrame.xy - px, px - uFrame.zw), 0.);
    vA *= 1. - smoothstep(0., (uFrame.w - uFrame.y) * .5, length(out2));
    for (int i = 0; i < ${quiet}; i++) {
      if (uQuiet[i].z <= 0.) break; // the names come first in the list
      vA *= mix(.06, 1., smoothstep(.75, 1.25, length((px - uQuiet[i].xy) / uQuiet[i].zw)));
    }
    // unseen, it is not drawn: a big glyph costs its whole square
    if (vA < .01) gl_Position = vec4(2., 2., 2., 1.);
  }`;
const starFs = (glyph: string) => `
  ${glyph}${RAMP}
  varying float vA, vL, vGlyph;
  void main(){
    float a = glyphA(vGlyph, .5 + (gl_PointCoord - .5) * ${TRIM}) * vA;
    if (a < .01) discard;
    gl_FragColor = vec4(ramp(vL), a);
  }`;

/** An arm's middle, and the light that runs out along it. */
const SPINE_VS = `
  attribute float aU, aArm; varying float vU, vArm;
  void main(){ vU = aU; vArm = aArm; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const SPINE_FS = `
  uniform vec3 uCold, uAcc; uniform float uTime, uShow, uArm, uHot; varying float vU, vArm;
  void main(){
    float p = fract(uTime * .11 + vArm * .37) * 1.25 - vU;
    float tail = p > 0. ? pow(max(0., 1. - p / .3), 1.7) : 0.;
    tail = max(tail, uHot * (1. - step(.5, abs(vArm - uArm))) * .9);
    gl_FragColor = vec4(mix(uCold, uAcc, tail), (.2 + tail * .75) * uShow * smoothstep(1.05, .7, vU));
  }`;

type Uniforms = Record<string, THREE.IUniform>;

/** The core's light: bright in the middle, long to fade. */
function light(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  const stops = [
    [0, 1],
    [0.12, 0.72],
    [0.3, 0.34],
    [0.6, 0.09],
    [1, 0],
  ] as const;
  for (const [at, a] of stops) g.addColorStop(at, `rgb(255 255 255 / ${a})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

export type GalaxyHead = {
  group: THREE.Group;
  /** `show`: how much of it is there (0 to 1). `k`: how far reading has closed the porthole.
   * `time`: the galaxy's own, which turns it. */
  tick(show: number, k: number, time: number, arm: number, hot: number): void;
  /** The porthole on the canvas (px, from its bottom left). */
  frame(left: number, bottom: number, right: number, top: number): void;
  dispose(): void;
};

export function createGalaxyHead(o: {
  arms: number;
  R: number;
  seed: number;
  /** A phone draws fewer stars. */
  small: boolean;
  /** The scene's shader for a glyph of the atlas, and how many labels `uQuiet` holds. */
  glyph: string;
  quiet: number;
  colors: { accent: string; signal: string };
  /** The scene's material: its shared uniforms, plus these. */
  mat(vs: string, fs: string, u: Uniforms): THREE.ShaderMaterial;
}): GalaxyHead {
  // the shaders write these straight to the screen: sRGB values, so they match the page's
  const raw = (c: string) => ({ value: new THREE.Color(c).convertLinearToSRGB() });
  const own = {
    uShow: { value: 0 },
    uArm: { value: -1 },
    uHot: { value: 0 },
    uR: { value: o.R },
    uFrame: { value: new THREE.Vector4(-1e4, -1e4, 1e4, 1e4) },
    uCold: raw('#9aa3b0'),
    uAcc: raw(o.colors.accent),
    uSig: raw(o.colors.signal),
  };
  const geo = (attrs: Record<string, [number[], number]>) => {
    const g = new THREE.BufferGeometry();
    for (const [name, [values, size]] of Object.entries(attrs))
      g.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
    return g;
  };
  const f = headStars({ arms: o.arms, n: o.small ? 2600 : 3900, R: o.R, seed: o.seed });
  const stars = new THREE.Points(
    geo({
      position: [f.position, 3],
      aGlyph: [f.glyph, 1],
      aSeed: [f.seed, 1],
      aU: [f.u, 1],
      aArm: [f.arm, 1],
      aOff: [f.off, 1],
      aCell: [f.cell, 1],
    }),
    o.mat(starVs(o.quiet), starFs(o.glyph), own),
  );
  // not additive like the rest of the scene: where two glyphs overlap, both still read
  stars.material.blending = THREE.NormalBlending;
  const s = headSpines(o.arms, o.R);
  const spines = new THREE.LineSegments(
    geo({ position: [s.position, 3], aU: [s.u, 1], aArm: [s.arm, 1] }),
    o.mat(SPINE_VS, SPINE_FS, own),
  );
  const disc = new THREE.Group();
  disc.add(spines, stars);
  const group = new THREE.Group();
  group.add(disc);
  const map = light();
  const halos = [
    { color: o.colors.accent, w: 67, h: 37, opacity: 0.2 },
    { color: o.colors.signal, w: 24, h: 13.5, opacity: 0.55 },
  ].map(({ color, w, h, opacity }) => {
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map,
        color,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    halo.scale.set(w, h, 1);
    group.add(halo);
    return { halo, opacity };
  });
  return {
    group,
    tick(show, k, time, arm, hot) {
      group.visible = show > 0;
      own.uShow.value = show * (1 - k * 0.35);
      own.uArm.value = arm;
      own.uHot.value = hot;
      // `spiral` turns by adding to the angle in xz, which is a turn about -y
      disc.rotation.y = -time * ARM_SPIN;
      for (const { halo, opacity } of halos) halo.material.opacity = opacity * show * (1 - k * 0.8);
    },
    frame: (left, bottom, right, top) => own.uFrame.value.set(left, bottom, right, top),
    dispose() {
      map.dispose();
      for (const { halo } of halos) halo.material.dispose();
      stars.geometry.dispose();
      spines.geometry.dispose();
    },
  };
}
