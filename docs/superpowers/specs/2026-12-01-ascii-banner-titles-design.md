# Rediseño: titulares como banners ASCII dentro de la sesión de terminal

## Contexto

Hoy el sitio mezcla dos estilos que no encajan bien. La sesión de agente (prompt tipeado, tool call con spinner) va paso a paso, pero luego el titular editorial (Archivo expandida, 96px), el lede en Inter y el contenido aparecen de golpe en un solo `[data-step]`. Eso rompe la secuencia del agente. Además, los titulares no se ven como de terminal.

**Objetivo:** que el sitio se lea como una sola sesión de terminal de principio a fin. Los titulares conservan su tamaño y su presencia, pero pasan a ser banners retro de caracteres de bloque que se imprimen como salida del comando.

- **Objetivos:** que la secuencia nunca dé saltos; titulares grandes y retro; coherencia en todo el sitio.
- **No objetivos:** tocar el grafo del hero, el dock, los paneles de evals y trace, o la prosa larga.
- **Anti-objetivos:** que falle la legibilidad o la accesibilidad (los banners son decorativos y el texto real va en el h1/h2); que algo dependa de JS para leerse; que los banners se desborden en móvil.

## Decisiones (del usuario)

- Los titulares grandes se dibujan como **banners ASCII con caracteres de bloque**.
- La fuente de bloques es **propia**, no figlet. Va en un mapa de glifos de 5 filas en TS (`█ ▀ ▄`, más `░` para la variante sombreada) y cubre A–Z, 0–9, Á É Í Ó Ú Ü Ñ, `, . ' - ! ? ¿ ¡ & /` y el espacio. Se renderiza al compilar.
- **Alcance:** banners en el manifiesto del hero, los títulos de sección y de página (`.sec-head h1/h2`), el h1 de los casos de estudio (`.case-head h1`, también en writing/[slug]), los h2 de los casos (`CaseHeading`), el cierre del footer y el "404.". Los títulos de la lista de proyectos (`.index .t`) y las cifras de `.stat b` pasan a JetBrains Mono 800 en mayúsculas.

Enfoques considerados: (1) **fuente propia al compilar (elegido)**; (2) paquete `figlet` al compilar, descartado porque no trae tildes ni ñ, sus letras son anchas y suma una dependencia; (3) dibujar en el navegador con JS/canvas, descartado porque rompe la mejora progresiva.

## Decisiones mías (corregibles)

- La segunda línea del hero ("TOOLS,") usa la variante `░` en lugar del contorno. En el footer, la última línea va en `--accent`, como hoy.
- Los ledes (`.sec-head p`, `.case-head .lede`) pasan de Inter a JetBrains Mono `--muted`. La prosa `.prose` sigue en Inter.
- Sin glow ni scanlines: el CRT ya se descartó por legibilidad en `docs/mockups/DECISION.md`.
- Se elimina Archivo: el `@font-face`, el token `--font-display`, el preload en `BaseLayout.astro:77` y el archivo woff2. Antes de borrarlo hay que confirmar que `src/pages/og/[...route].ts` no lo usa; si lo usa, la fuente se conserva solo para las imágenes OG.

## Diseño

### 1. Fuente y render: `src/lib/blockfont.ts` (nuevo)
- `GLYPHS: Record<string, string[]>`: 5 filas por carácter, ancho variable (3–5 columnas) y 1 columna de separación.
- `renderWord(word, { shade? }) → string[]` (filas). Normaliza a mayúsculas y, si falta un carácter, lo sustituye por su versión sin tilde o por un espacio. Nunca lanza error.
- Se prueba en `tests/unit/blockfont.test.ts`: todas las filas de un glifo tienen el mismo ancho, cubre todas las letras de `ui.ts` y de los títulos de proyectos, las tildes funcionan y el fallback no rompe.

### 2. Componente: `src/components/AsciiTitle.astro` (nuevo)
- Props: `text`, `as` (`h1 | h2 | p`), `lines?: string[]` (para el hero y el footer, con un banner por línea), `shade?: number[]` (índices de línea en `░`), `accent?: number[]`, `id`.
- Salida: `<h2 id class="banner"><span class="sr-only">{text}</span><span aria-hidden="true" data-print>` y, dentro, un `<pre class="bw">` por palabra, con display inline-block para que las palabras bajen de línea solas.
- CSS: `.banner pre { font: 700 var(--cell)/1 var(--font-mono); letter-spacing: 0; margin: 0 1ch 0.6em 0 }`. Hay que compensar el line-height para que los bloques se unan. `--cell` es un `clamp()` según el contexto: hero ≈ `clamp(6px, 1.25vw, 20px)`, sección ≈ `clamp(5px, 0.8vw, 13px)`, h2 de caso más pequeño. Se ajusta en el navegador para que la presencia sea parecida a la de hoy.

### 3. Secuencia: `src/scripts/session.ts`
- Nuevo efecto `print(el)`: oculta las filas de cada `pre` y las revela de arriba abajo (~45 ms por fila, todas las palabras a la vez por fila). Con `[data-print]` dentro del paso, se llama en `play()` igual que `type` y `spin`.
- Cada sección se divide en pasos `[data-step]` separados: label + banner → lede → contenido. En `ProjectIndex`, cada `li` es su propio `data-step` (o se escalonan dentro del paso con el mismo bucle).
- El hero no es `data-session`. El manifiesto se imprime al cargar con el mismo `print`, exportado desde `session.ts` o desde un helper compartido.
- Con reduced motion o sin JS, nada se oculta. Sigue valiendo la regla actual: `.staging` solo lo añade el script.

### 4. Archivos que se tocan
- `src/components/Hero.astro`, `Footer.astro`, `CaseHeading.astro`, `CaseStudyLayout.astro`, `ProjectIndex.astro`, `SessionStep.astro` (no cambia la API).
- `src/pages/[locale]/index.astro`, `projects/index.astro`, `writing/index.astro`, `writing/[slug].astro`, `about.astro`, `src/pages/404.astro`.
- `src/styles/global.css`: se quitan los estilos display de `.big`, `.sec-head h*`, `.case-head h1` y `.prose .case-sec h2`; se añaden `.banner`, `.bw` y la variante sombreada; los ledes pasan a mono; `.index .t` y `.stat b` pasan a mono 800.
- `src/layouts/BaseLayout.astro`: se quita el preload de Archivo.

### 5. Proceso al aprobar
1. Guardar este diseño en `docs/superpowers/specs/2026-12-01-ascii-banner-titles-design.md` y hacer commit en `develop`.
2. Invocar `superpowers:writing-plans` para el plan detallado y luego ejecutarlo con TDD (empezando por la fuente).

## Verificación
- `pnpm test` (incluye el nuevo `blockfont.test.ts`), `pnpm check`, `pnpm lint`, `pnpm build`.
- `pnpm e2e`. Los tests de `pages.spec.ts` siguen pasando: el h1 es único, los headings "Evals" y "Trade-offs" tienen nombre accesible y en reduced motion todos los pasos se ven completos. Se añade un e2e: con movimiento, el banner no es visible antes que el tool call y termina visible.
- Revisión en el navegador (dev server) en /es/ y /en/, a 1440px y 375px, en tema oscuro y claro: que nada se desborde horizontalmente, que la presencia sea parecida a la actual y que la secuencia prompt → tool → banner → lede → filas no dé saltos.

## Revisión (2026-12-01): más detalle con cuadrantes

Después de ver el resultado, el usuario pidió títulos con más detalle y menos píxel, manteniendo la estética ASCII. También reportó que el label (`// 01 selected work`) se montaba sobre el banner. Comparó tres opciones en `docs/mockups/banner-detail-preview.html` y eligió **B · cuadrantes**.

- **Glifos:** ya no se dibujan a mano. `scripts/gen-blockfont.ts` (`pnpm gen:blockfont`) rasteriza la JetBrains Mono ExtraBold del propio sitio con el Chromium de Playwright y genera `src/lib/blockfont-glyphs.ts`: 69 glifos de 24×25 px.
- **Empaquetado:** cada celda de 2×2 píxeles se convierte en un carácter de cuadrante (`▘▝▖▗▀▄▌▐▚▞▛▜▙▟█`). `renderBanner` conserva su interfaz. La franja vertical se recorta por título, así que todas las palabras comparten altura.
- **Juego de caracteres:** ahora incluye `: ( ) + # @ % _ * –`, además del juego anterior.
- **Comas:** `,` y `;` se suben a la línea de base. A este tamaño, su cola caía sobre la letra de abajo y se leía como tilde.
- **Tamaño:** `round()` deja el avance de cada carácter en píxeles enteros. Así no hay desborde ni costuras, porque los navegadores redondean los avances chicos. Además, `-webkit-text-stroke: 1px` tapa las costuras subpíxel.
- **Filas:** `line-height: 1.32`, que es la altura exacta de un glifo de bloque en JetBrains Mono. Con eso las filas ya no invaden el label, que además pasa a `display: block` con margen.
- **Hero:** su tamaño también depende del alto de la ventana, para que el bloque de texto nunca quede bajo el header.
