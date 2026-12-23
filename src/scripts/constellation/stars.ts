// A spiral galaxy's stars, small on the home or whole once it is open: both are the same one.
import * as THREE from 'three';
import { FRAG_COMMON, geo, type Kit, QUIET_N } from './kit';
import { ARM_SPIN, ARM_WIND, buildGalaxy, GLYPHS } from './layout';

/** A spiral galaxy; `uGlyph` 1 draws code stars as glyphs from any distance. `uSpin` turns it as
 * one piece. Next to a label (`uQuiet`: centre and half size, in px) its stars dim, so none competes
 * with it. The small galaxies of the universe are the same ones: `uMin` keeps their stars at that
 * many px or more, and `uCore` dims the core, which is their name's.
 * A dive to a system (dive.ts) goes through it: `uTrip` keeps its dust fine up close and what is far
 * dim, `uGrow` undoes the size the world takes, and a wave (`uWave`: its front, from `uFocus`) lifts
 * and changes the glyphs it crosses and leaves them lime (`uLime`). */
const GALAXY_VS = `
  attribute float aArm, aU, aGlyph, aPhase, aSize, aCode;
  attribute vec3 aJit;
  uniform float uTime, uR, uArms, uThick, uReveal, uLit, uHi, uPx, uPulse, uNear, uFar, uGlyph;
  uniform float uArmSel, uArmDim, uWind, uSpin, uZoom, uShow, uMin, uCore;
  uniform float uGrow, uFade, uTrip, uWave, uLime;
  uniform vec2 uRes;
  uniform vec4 uQuiet[${QUIET_N}];
  uniform vec3 uFocus;
  varying float vA, vNear, vHot, vGlyph;
  void main(){
    float u = aU;
    float th = aArm * 6.28318 / uArms + u * uWind + uTime * uSpin;
    float r = uR * (.05 + .95 * u);
    vec3 p = vec3(cos(th) * r, 0., sin(th) * r);
    p += aJit * vec3(uR * (.03 + .13 * u), uR * uThick * (1. - .85 * u), uR * (.03 + .13 * u));
    float wave = 0., lime = 0.;
    if (uLime > 0.) {
      float d = length(p.xz - uFocus.xz), band = uWave * .13 + .15;
      wave = smoothstep(band, 0., abs(d - uWave)) * uLime;
      lime = smoothstep(uWave, uWave - band, d) * uLime;
      p.y += wave * uWave * .16;
    }
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    float dist = max(-mv.z / uGrow, .1) / uZoom;
    float rev = smoothstep(u - .06, u + .02, uReveal * 1.08);
    float tw = .72 + .28 * sin(uTime * 1.3 + aPhase);
    // an open category lights its arm and dims the others (uArmDim 0 → 1)
    float on = 1. - step(.5, abs(aArm - uArmSel));
    float pulse = uPulse * mix(1., on, uArmDim) * smoothstep(.035, 0., abs(fract(uTime * .2 + aArm * .37) - u));
    pulse *= 1. - .85 * uTrip;
    vNear = aCode * max(uGlyph, smoothstep(uNear * 2., uNear, dist));
    gl_PointSize = clamp(aSize * uPx * (300. / dist) * (1. + vNear * 2.4) * (1. + pulse * .8), uMin * uPx * (1. + vNear * 3.), mix(72., mix(9., 58., vNear), uTrip) * uPx);
    vA = uFade * uShow * mix(uCore, 1., smoothstep(0., .2, u)) * rev * tw * mix(.4, 1., uLit) * (1. + uHi * .5) * clamp(1.5 - dist / uFar, .08, 1.);
    vA *= mix(1., mix(.25, 1.5, on), uArmDim);
    vA *= mix(1., (mix(.6, 1.15, lime) + wave * 1.5) * mix(1., .62, smoothstep(10., 40., dist)), uTrip);
    vHot = max(pulse, max(wave, lime * .62));
    vGlyph = wave > .05 ? mod(aGlyph + floor(uWave * .45 + aPhase * 3.), ${GLYPHS.length}.) : aGlyph;
    gl_Position = projectionMatrix * mv;
    vec2 px = (gl_Position.xy / gl_Position.w * .5 + .5) * uRes;
    for (int i = 0; i < ${QUIET_N}; i++) {
      if (uQuiet[i].z <= 0.) break; // the labels come first in the list
      vA *= mix(.2, 1., smoothstep(.8, 1.2, length((px - uQuiet[i].xy) / uQuiet[i].zw)));
    }
  }`;
const GALAXY_FS = `
  ${FRAG_COMMON}
  uniform vec3 uCold, uAcc, uSig; uniform float uHi;
  varying float vA, vNear, vHot, vGlyph;
  void main(){
    float a = mix(dotA(gl_PointCoord), glyphA(vGlyph, gl_PointCoord) * .8, vNear) * vA;
    if (a < .01) discard;
    vec3 col = mix(uCold, uAcc, uHi);
    col = mix(col, uAcc, vNear * step(.8, fract(vGlyph * .37)) * .85);
    col = mix(col, uSig, vHot);
    gl_FragColor = vec4(col, a);
  }`;

export type Stars = ReturnType<typeof createStars>;

export function createStars(
  kit: Kit,
  o: {
    seed: number;
    n: number;
    arms: number;
    R: number;
    thick: number;
    near: number;
    far: number;
    pulse: boolean;
    codeRate: number;
    codeSize: [number, number];
    /** A small galaxy's: the fewest px of a star, and how bright its core is. */
    min?: number;
    core?: number;
    /** How much of it shows (0 to 1), and how lit it is. */
    show?: number;
    lit?: number;
  },
) {
  const f = buildGalaxy(o);
  const g = geo({
    position: [new Float32Array(o.n * 3), 3],
    aArm: [f.arm, 1],
    aU: [f.u, 1],
    aJit: [f.jitter, 3],
    aGlyph: [f.glyph, 1],
    aPhase: [f.phase, 1],
    aSize: [f.size, 1],
    aCode: [f.code, 1],
  });
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), o.R * 2);
  return new THREE.Points(
    g,
    kit.mat(GALAXY_VS, GALAXY_FS, {
      uTime: { value: 0 },
      uR: { value: o.R },
      uArms: { value: o.arms },
      uThick: { value: o.thick },
      uWind: { value: ARM_WIND },
      uSpin: { value: ARM_SPIN },
      uMin: { value: o.min ?? 0 },
      uCore: { value: o.core ?? 1 },
      uReveal: { value: 1 },
      uFocus: { value: new THREE.Vector3() },
      uGrow: { value: 1 },
      uFade: { value: 1 },
      uTrip: { value: 0 },
      uWave: { value: 0 },
      uLime: { value: 0 },
      uShow: { value: o.show ?? 1 },
      uLit: { value: o.lit ?? 1 },
      uHi: { value: 0 },
      uPulse: { value: o.pulse ? 1 : 0 },
      uNear: { value: o.near },
      uFar: { value: o.far },
      uGlyph: { value: 1 },
      uArmSel: { value: -1 },
      uArmDim: { value: 0 },
    }),
  );
}
