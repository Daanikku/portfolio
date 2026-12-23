# La escena en módulos: plan de implementación

**Goal:** repartir `scene.ts` en módulos que sean dueños de su estado, sin cambiar lo que hace.

**Architecture:** funciones `createX` con dependencias explícitas, de abajo arriba; `scene.ts` monta y ordena el fotograma.

**Tech Stack:** Astro 7, three.js, TypeScript, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-23-scene-modules-design.md`.

## Global Constraints

- Mismos números, tiempos, orden de dibujo, foco e historial. Los defectos previos se anotan, no se corrigen.
- El orden del fotograma no cambia: cámara, cabecera, universo, luces, nombres, chips, silencio, sistema, cursor, dibujo.
- Las constantes viven con quien las usa; los shaders, junto a lo que dibujan (como en `trails.ts`).
- Biome: 2 espacios, comillas simples, 100 columnas. Comentarios en inglés, solo el porqué.
- **Git lo ejecuta el usuario**: ninguna tarea hace commit.

## Cada paso

Compila (`pnpm check`), pasa lint y unitarias, y la traza del grupo rápido sale igual. La traza completa y los e2e,
en los hitos marcados con ◆.

## Tareas

- [x] **1. Referencia.** Traza del sitio actual, comprobada contra sí misma. E2E de caracterización para rueda, doble clic,
  clic en el lienzo, pellizco y `tool:hover`, pasados contra el código actual.
- [x] **2. Puros, con sus pruebas:** `port.ts`, `home-turn.ts`, `lights.ts`, `player.ts`, `nextStep` en `route.ts`.
- [x] **3. Lo que se dibuja:** `config.ts`, `kit.ts`, `stars.ts`, `logos.ts`, `universe.ts`, `galaxy.ts`, `system.ts`. ◆
- [x] **4. Pantalla:** `screen.ts`, `camera.ts`, `names.ts`, `tags.ts`, `panels.ts`, `section-head.ts`, `views.ts`. ◆
- [x] **5. Movimiento:** `trips.ts`, `flight.ts`, `journey.ts`, `input.ts`; `scene.ts` queda como montaje y fotograma. ◆
- [x] **6. Redundancias numéricas** (`lerp`, tangentes, suavizado). Al final entraron junto con cada módulo, así que la
  traza se compara con tolerancia desde la tarea 3. Para saber que solo cambiaba el redondeo, una compilación temporal
  con las fórmulas de antes se comparó al bit en las tres visitas que divergían. ◆
- [x] **7. Cierre:** segunda auditoría, referencias en `CLAUDE.md` y en comentarios, y todas las comprobaciones.
