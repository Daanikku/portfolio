# Portada que se puede girar: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** que la portada se pueda girar 360° sin desarmarse, muestre los elementos de cada galaxia al señalarla y conserve el salto actual.

**Architecture:** la geometría va en un módulo puro (`home.ts`: sitios en el plano, óvalo del celular, encuadre, lugar de los elementos). El entorno (`space.ts`, three.js) y la vista previa (`preview.ts`, DOM) van aparte. `scene.ts` solo los conecta con la cámara, el puntero y el salto.

**Tech Stack:** Astro 7, three.js, TypeScript, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-21-home-orbit-design.md`. Referencia visual y de números: `docs/mockups/z-assets/diorama.src.js` (viaje 1).

## Global Constraints

- No cambia el estilo de los elementos; en reposo, cada galaxia cae en su sitio de `PLACES`.
- No cambian los niveles 1 y 2, las rutas, las ventanas ni la versión sin WebGL.
- Lente de 30° (`GAL_FOV`), altura 0.92 (`GAL_PH`); inclinación de 0.1 a 1.2, cede 0.2. Vertical: 0.62, hasta 0.7.
- Giro propio 0.018 rad/s; cero con movimiento reducido, al señalar, enfocar, arrastrar o abrir.
- Salto 1.5 s / 1.3 s. Sin clic que acelere.
- three.js con carga diferida. Textos en `ui.ts`, en los dos idiomas. Biome: 2 espacios, 100 columnas.
- **Git lo ejecuta el usuario** (CLAUDE.md): ninguna tarea hace commit; al final se entregan los comandos.

## Review Focus

- Volver con Esc deja el foco en el nombre: la vista previa no puede quedarse pegada para quien usa el ratón (Tarea 4).
- Tocar en un celular emula `mouseenter`: no debe abrir la vista previa ni frenar el giro para siempre (Tarea 4).
- Arrastrar empezando sobre un nombre gira y no abre la galaxia; un clic con Ctrl sigue abriendo la página (Tarea 3).
- Cambiar el tamaño o girar el teléfono con una galaxia abierta: al volver, la vista cabe en la pantalla nueva (Tarea 3).
- Las flechas no se roban ni al escribir en el dock, ni con una ventana abierta, ni con Alt (Tarea 3).

---

### Tarea 1: geometría pura

**Files:** Create `src/scripts/constellation/home.ts`; Test `tests/unit/constellation-home.test.ts`.

**Interfaces — Produces:**

```ts
export type Screen = { w: number; h: number };
export type Sky = { top: number; bottom: number };
export type HomeCam = { r: number; th: number; ph: number; lo: number; hi: number; give: number };
export type Shape = 'wide' | 'tall' | 'low';
export type Size = [w: number, h: number];
export type Home = { shape: Shape; cam: HomeCam; view: RestView; screen: Screen; sky: Sky; spots: Spot[]; squeeze: number };
export type Spot = { id: SectionId; at: Vec; k: number; /* óvalo */ a: number; r: number; even: number; wide: number };
export function shapeOf(screen: Screen, sky: Sky): Shape;
export function settleHome(ids: readonly SectionId[], screen: Screen, sky: Sky, oy: number): Home;
export function standAt(home: Home, th: number): Vec[];
export function look(view: RestView, screen: Screen): (p: Vec) => { x: number; y: number; far: number; dist: number };
export function labelScale(w: number, dist: number, k: number): number;
export function fitAt(home: Home, th: number, ph: number, labels: Size[]): number;
export type Placed = { x: number; y: number; key: number; none: boolean };
export function ringAt(o: { centre: {x,y}; tips: {x,y}[]; sizes: Size[]; walls: Box[]; screen: Screen; sky: Sky; keys: number[] }): Placed[];
```

- [x] Pruebas que fallan, a 1440×900, 1280×800, 1024×768, 390×844, 320×568, 768×1024 y 844×568:
  - en reposo, `look(home.view)` de cada `spot.at` da el punto de `PLACES` (±0.5 px) y todas quedan a ≤ 4 de altura;
  - en 72 ángulos × 5 inclinaciones entre `lo` y `hi`, con `fitAt`: ningún nombre toca otro nombre ni el centro, ninguno sale del cielo libre;
  - `ringAt` en esos mismos ángulos: ningún elemento sobre otro, sobre un nombre, sobre el centro o fuera; ninguno `none`;
  - `ringAt` conserva la clave anterior cuando la diferencia es mínima (no salta entre dos sitios).
- [x] Portar `settle`, `standAt`, `setSqueeze`, `fitAt`, `labelScale` y `ringAt` del boceto. `ringAt` recorre los candidatos ordenados por costo.
- [x] `pnpm vitest run tests/unit/constellation-home.test.ts` pasa. Si 844×568 no cabe, bajar `hi` solo para `low`.

### Tarea 2: entorno

**Files:** Create `src/scripts/constellation/space.ts`; Modify `scene.ts`.

**Interfaces — Produces:** `createSpace(o: { small: boolean; sprite; galaxy }): THREE.Group`, con polvo, símbolos sueltos y 26 galaxias lejanas; la mitad si `small`. `scene.ts` lo agrega a `universe`, así que desaparece fuera de la portada.

- [x] Portar el bloque `space` del boceto usando las fábricas `sprite` y `galaxyPoints` de la escena.

### Tarea 3: cámara, giro y salto

**Files:** Modify `scene.ts`, `Constellation.astro`, `ui.ts`, `global.css`; Test `tests/e2e/hero.spec.ts`.

**Interfaces — Consumes:** Tarea 1. **Produces:** `data-turn` no se añade; las pruebas leen la posición de los nombres.

- [x] `settlePlaces` usa `settleHome`; cada disco fija su orientación en reposo. Se eliminan `faceCamera`, `SWAY`, `HOME_PH` y `labelY` (con sus pruebas), que quedan sin uso.
- [x] Nivel 0: arrastre con impulso limitado (0.05 rad por cuadro), rebote al pasar `hi`, rueda y pellizco (0.5 a 1.45), flechas, giro propio, y vuelta a la vista inicial con Esc, doble clic en el vacío y botón.
- [x] Botón `[data-home-view]` con `hero.view`: "volver a la vista inicial" / "back to the opening view". Visible si cambia la inclinación (> 0.12) o el acercamiento (> 0.1).
- [x] `warpF`: la lente va de `GAL_FOV` a `FOV` en la primera mitad; regresa a la vista de `stash`. El campo de estrellas se escala por `GAL_LENS` solo en el nivel 0.
- [x] E2E: girar una vuelta mantiene los nombres libres; el botón aparece y regresa; arrastrar desde un nombre no abre; abrir desde una vista girada y volver la conserva; las flechas no actúan en el dock; con movimiento reducido no hay giro propio.

### Tarea 4: vista previa

**Files:** Create `src/scripts/constellation/preview.ts`; Modify `src/data/constellation.ts`, `Constellation.astro`, `scene.ts`, `global.css`; Test `tests/unit/constellation-data.test.ts`, `tests/e2e/hero.spec.ts`.

**Interfaces — Produces:** `AREA_ICONS: Record<Area, string>`, `PROJECT_ICONS: Record<string, string>`; `createPreview(items: HTMLElement[], reduce: boolean)` con `tick(o)` por cuadro. Marcado: `.lbl-x` pasa a contener `.orb > i + b`, uno por elemento.

- [x] Prueba unitaria: cada área y proyecto tiene icono existente en `public/icons`; se retira la de `TOKENS`.
- [x] Marcado con los datos de las galaxias; un proyecto sin icono usa el de su primera herramienta. Máximo 5 por galaxia.
- [x] Salen del centro uno tras otro en 0.38 s y vuelven en 0.22 s. Nombres ocultos por debajo de 768 px.
- [x] El foco cuenta solo si es visible, y mover el ratón lo suelta; el tacto no señala.
- [x] E2E: reemplazar las dos pruebas de la fila (3 a 5 elementos visibles, sin encimarse, dentro de la pantalla).

### Tarea 5: documentación y verificación

- [x] `DECISION.md` (sección nueva arriba) y `CLAUDE.md` (portada, `home.ts`, `space.ts`, `preview.ts`).
- [x] `pnpm lint && pnpm check && pnpm test && pnpm build`, luego `pnpm e2e`.
- [x] En el navegador, contra el boceto: 1440, 1024, 390 y 844×390; giro, vista previa, salto de ida y vuelta, consola y cuadros por segundo.
