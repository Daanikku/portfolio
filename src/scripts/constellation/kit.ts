// What everything in the scene is drawn with: the glyphs' atlas, the uniforms every shader shares
// and the plain materials. A thing's own shader is next to it (stars.ts, system.ts, universe.ts).
import * as THREE from 'three';
import { GLYPHS } from './layout';

export const FRAG_COMMON = `
  uniform sampler2D uAtlas;
  float glyphA(float g, vec2 pc){
    float c = mod(g, 8.), r = floor(g / 8.);
    return texture2D(uAtlas, vec2((c + pc.x) / 8., 1. - (r + pc.y) / 8.)).a;
  }
  float dotA(vec2 pc){ float d = smoothstep(.5, 0., length(pc - .5)); return d * d; }`;

/** How many labels a galaxy keeps clear at once: its name, its chips and its arms' names. */
export const QUIET_N = 24;

/** Plain sprites: the background field, the binary ring, bullets, a system's belt and planets.
 * `uZoom`: how much the lens magnifies (a system's porthole narrows it), 1 at the usual one.
 * `uGrow`: its group's own size (a system is small inside its galaxy). */
const SPRITE_VS = `
  attribute float aGlyph, aSize, aCode, aPhase, aCol;
  uniform float uTime, uPx, uFar, uAlpha, uWarp, uZoom, uGrow;
  varying float vA, vNear, vGlyph, vCol;
  void main(){
    vec4 mv = modelViewMatrix * vec4(position, 1.);
    float dist = max(-mv.z, .1) / uZoom;
    vNear = aCode;
    gl_PointSize = min(aSize * uGrow * uPx * (300. / dist), 90. * uPx);
    vA = uAlpha * (.78 + .22 * sin(uTime * 1.1 + aPhase)) * clamp(1.5 - dist / uFar, .1, 1.) * (1. - uWarp * .6);
    vGlyph = aGlyph; vCol = aCol;
    gl_Position = projectionMatrix * mv;
  }`;
const SPRITE_FS = `
  ${FRAG_COMMON}
  uniform vec3 uCold, uAcc, uSig;
  varying float vA, vNear, vGlyph, vCol;
  void main(){
    float a = mix(dotA(gl_PointCoord), glyphA(vGlyph, gl_PointCoord), vNear) * vA;
    if (a < .01) discard;
    vec3 col = vCol < .5 ? uCold : vCol < 1.5 ? uAcc : uSig;
    gl_FragColor = vec4(col, a);
  }`;

const LINE_VS = `void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const LINE_FS = `uniform float uAlpha; uniform vec3 uCol; void main(){ gl_FragColor = vec4(uCol, uAlpha); }`;

const ATLAS_N = 8;
const ATLAS_CELL = 128;

type Uniforms = Record<string, THREE.IUniform>;
/** A material whose uniforms are known by name, so a wrong one does not compile. */
type Skin<U> = THREE.ShaderMaterial & { uniforms: U };
export type Kit = ReturnType<typeof createKit>;
export type Sprites = ReturnType<Kit['sprite']>;

const css = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

function glyphAtlas(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = ATLAS_N * ATLAS_CELL;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  GLYPHS.forEach((g, i) => {
    ctx.font = `500 ${g.length > 2 ? 40 : 58}px "JetBrains Mono", monospace`;
    ctx.fillText(
      g,
      (i % ATLAS_N) * ATLAS_CELL + ATLAS_CELL / 2,
      Math.floor(i / ATLAS_N) * ATLAS_CELL + ATLAS_CELL / 2 + 2,
    );
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 4;
  return tex;
}

/** A soft white disc, tinted by whoever uses it. */
function glowMap(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  const g = ctx.createRadialGradient(64, 64, 22, 64, 64, 64);
  g.addColorStop(0, '#fff');
  g.addColorStop(1, '#fff0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function geo(attrs: Record<string, [ArrayLike<number>, number]>): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  for (const [k, [arr, n]] of Object.entries(attrs))
    g.setAttribute(k, new THREE.Float32BufferAttribute(Array.from(arr), n));
  return g;
}

/** Empties a group and frees what it was drawn with. Textures stay: they are kept to be reused. */
export function discard(group: THREE.Group) {
  group.traverse((o) => {
    if (o instanceof THREE.Sprite) o.material.dispose();
    else if (o instanceof THREE.Points || o instanceof THREE.Line || o instanceof THREE.Mesh) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
  });
  group.clear();
}

export const glyphOf = (g: string) => Math.max(0, GLYPHS.indexOf(g));

/** `small`: a phone draws fewer stars. */
export function createKit(pixelRatio: number, small: boolean) {
  const colors = {
    bg: css('--bg') || '#07080b',
    fg: css('--fg') || '#e9edf2',
    accent: css('--accent') || '#c8f051',
    signal: css('--signal') || '#e6ff2e',
  };
  const shared = {
    uTime: { value: 0 },
    uPx: { value: pixelRatio },
    uAtlas: { value: glyphAtlas() },
    uWarp: { value: 0 },
    uZoom: { value: 1 },
    uUnit: { value: 1 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uQuiet: { value: Array.from({ length: QUIET_N }, () => new THREE.Vector4()) },
    uCold: { value: new THREE.Color('#d6dfeb') },
    uAcc: { value: new THREE.Color(colors.accent) },
    uSig: { value: new THREE.Color(colors.signal) },
  };
  const mat = <U extends Uniforms>(vertexShader: string, fragmentShader: string, uniforms: U) =>
    new THREE.ShaderMaterial({
      uniforms: { ...shared, ...uniforms },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }) as Skin<U>;

  return {
    small,
    colors,
    shared,
    glow: glowMap(),
    mat,
    lineMat: (alpha: number) =>
      mat(LINE_VS, LINE_FS, { uAlpha: { value: alpha }, uCol: { value: shared.uAcc.value } }),
    sprite: (
      pts: number[],
      glyph: number[],
      size: number[],
      code: number[],
      col: number[],
      uniforms: { far?: number; alpha?: number } = {},
    ) =>
      new THREE.Points(
        geo({
          position: [pts, 3],
          aGlyph: [glyph, 1],
          aSize: [size, 1],
          aCode: [code, 1],
          aPhase: [glyph.map((_, i) => i * 1.7), 1],
          aCol: [col, 1],
        }),
        mat(SPRITE_VS, SPRITE_FS, {
          uFar: { value: uniforms.far ?? 1e4 },
          uAlpha: { value: uniforms.alpha ?? 1 },
          uGrow: { value: 1 },
        }),
      ),
  };
}
