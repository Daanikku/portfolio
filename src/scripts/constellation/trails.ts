// The trails a galaxy's stars draw while the camera dives through it (dive.ts): each star joined to
// where it was on screen a moment ago, so they follow whatever the camera does.
import * as THREE from 'three';

/** How long a trail looks back (s). */
export const TRAIL = 0.05;

const VS = `
  attribute float aArm, aU, aCode, aEnd; attribute vec3 aJit;
  uniform float uTime, uR, uArms, uThick, uWind, uSpin, uTrail, uSel;
  uniform mat4 uNow, uWas;
  varying float vA, vEnd, vSel;
  void main(){
    // the place GALAXY_VS (stars.ts) gives the star
    float th = aArm * 6.28318 / uArms + aU * uWind + uTime * uSpin;
    float r = uR * (.05 + .95 * aU);
    vec3 p = vec3(cos(th) * r, 0., sin(th) * r);
    p += aJit * vec3(uR * (.03 + .13 * aU), uR * uThick * (1. - .85 * aU), uR * (.03 + .13 * aU));
    vec4 now = uNow * vec4(p, 1.), was = uWas * vec4(p, 1.);
    // only what moves on screen draws one: far stars stay points
    float move = length(now.xy / max(-now.z, .2) - was.xy / max(-was.z, .2));
    vA = uTrail * smoothstep(.004, .09, move) * smoothstep(75., 12., -now.z) * mix(.35, .8, aCode);
    vEnd = aEnd;
    vSel = 1. - step(.5, abs(aArm - uSel));
    gl_Position = projectionMatrix * (aEnd > .5 ? was : now);
  }`;
const FS = `
  uniform vec3 uCold, uAcc; varying float vA, vEnd, vSel;
  void main(){ gl_FragColor = vec4(mix(uCold, uAcc, vSel * .8), vA * (1. - vEnd)); }`;

export type Trails = {
  lines: THREE.LineSegments;
  /** `now`, `was`: the camera's view of the galaxy, and the one `TRAIL` ago. */
  tick(o: {
    alpha: number;
    time: number;
    arm: number;
    now: THREE.Matrix4;
    was: THREE.Matrix4;
  }): void;
};

/** The trails of `stars`, a galaxy's points: they share its uniforms and copy its stars. */
export function createTrails(
  stars: THREE.Points,
  mat: (vs: string, fs: string, uniforms: Record<string, THREE.IUniform>) => THREE.Material,
): Trails {
  const g = new THREE.BufferGeometry();
  const count = stars.geometry.getAttribute('aU').count;
  const add = (
    name: string,
    size: number,
    at: (star: number, k: number, end: number) => number,
  ) => {
    const out = new Float32Array(count * 2 * size);
    for (let i = 0; i < out.length; i++) {
      const v = Math.floor(i / size);
      out[i] = at(v >> 1, i % size, v % 2);
    }
    g.setAttribute(name, new THREE.BufferAttribute(out, size));
  };
  for (const [name, size] of [
    ['position', 3],
    ['aArm', 1],
    ['aU', 1],
    ['aCode', 1],
    ['aJit', 3],
  ] as const) {
    const from = stars.geometry.getAttribute(name).array;
    add(name, size, (star, k) => from[star * size + k] as number);
  }
  add('aEnd', 1, (_, __, end) => end);
  const { uR, uArms, uThick, uWind, uSpin } = (stars.material as THREE.ShaderMaterial).uniforms;
  const own = {
    uTime: { value: 0 },
    uTrail: { value: 0 },
    uSel: { value: 0 },
    uNow: { value: new THREE.Matrix4() },
    uWas: { value: new THREE.Matrix4() },
  };
  const shape = { uR, uArms, uThick, uWind, uSpin } as Record<string, THREE.IUniform>;
  const lines = new THREE.LineSegments(g, mat(VS, FS, { ...shape, ...own }));
  lines.frustumCulled = false;
  return {
    lines,
    tick({ alpha, time, arm, now, was }) {
      own.uTrail.value = alpha;
      own.uTime.value = time;
      own.uSel.value = arm;
      own.uNow.value.copy(now);
      own.uWas.value.copy(was);
    },
  };
}
