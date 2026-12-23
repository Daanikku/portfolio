# El cierre atrasado del lector: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que el evento `close` de una ventana no invalide la que se abrió después, con movimiento reducido.

**Architecture:** una comprobación en el manejador de `close` de `reader.ts`; `windows.ts` no cambia. Las pruebas e2e
retienen la respuesta del artículo para que el orden no dependa de la velocidad de la máquina.

**Tech Stack:** Astro 7, TypeScript, Playwright (Chromium).

**Spec:** `docs/superpowers/specs/2026-12-23-reader-stale-close-design.md`.

## Global Constraints

- **Git y `gh` los ejecuta el usuario**: ninguna tarea hace commit; al final se le dan los comandos.
- El comportamiento con movimiento normal no cambia.
- Biome: 2 espacios, comillas simples, 100 columnas. Comentarios y nombres de pruebas en inglés, solo el porqué.
- Antes de cada `pnpm e2e`, `ss -ltn | grep -E ':(4331|4332)\b'` no debe mostrar nada: Playwright reutilizaría ese
  servidor y probaría una compilación antigua. Si hay uno que no arrancó esta sesión, preguntar antes de pararlo.

## Review Focus

- Atrás del navegador desde el proyecto a la lista, ya en caché: la ventana vuelve con su texto y, al salir, sin ruta en
  la URL. → prueba 3.
- Ir a otro proyecto mientras el primero carga: se ve el segundo, y sigue ahí cuando llega el primero. → prueba 2.
- Cerrar mientras carga: el texto que llega tarde no entra en la ventana cerrada. → prueba 2.

---

### Task 1: ignorar el `close` atrasado

**Files:**
- Modify: `src/scripts/constellation/reader.ts:379` (manejador de `close`)
- Test: `tests/e2e/hero.spec.ts` (al final de `test.describe('reader window')`)

**Interfaces:** ninguna cambia.

- [x] **Step 1: escribir las pruebas**

Dentro del `describe`, `holdText(page: Page, key: string): Promise<() => void>` intercepta `**/en/projects/<key>/` con
`page.route`, espera a que se llame a la función devuelta y entonces hace `route.continue()`. Todas las pruebas empiezan
con `page.emulateMedia({ reducedMotion: 'reduce' })`, `/en/#projects` y el enlace a `heim` visible (10 s de margen).

Prueba 1, para cada entrada (`link`: clic en el enlace; `hash`: `location.hash = '#projects/heim'`) y cada salida (`Esc`,
`[data-reader-back]`), con `heim` retenido:

```ts
await expect(reader.locator('[data-port-title]')).toHaveText('heim');
await expect(reader.locator('.rstatus')).toBeVisible();
release();
await expect(reader.locator('[data-reader-body] h1')).toHaveText('heim');
await expect(page.locator('html')).toHaveClass(/\breading\b/);
await expect(hero).toHaveAttribute('data-land', 'centre');
// after leaving
await expect(reader).toBeHidden();
await expect(page).toHaveURL(/\/en\/$/);
await expect(hero).toHaveAttribute('data-lv', '1');
await expect(hero).toHaveAttribute('data-land', 'panel');
await expect(page.locator('.layer .sys[data-sys="heim"]')).toBeFocused();
```

Prueba 2, lectura abandonada con `heim` retenido, en dos casos. Se suelta `heim` después de abandonarlo, se espera a
`page.waitForResponse('**/en/projects/heim/')` y 300 ms más:

```ts
// closed with Esc while it loads
await expect(reader).toBeHidden();
await expect(reader.locator('[data-reader-body] h1')).toHaveCount(0);
// gone to #projects/agent-harness while it loads: asserted before and after the late answer
await expect(reader.locator('[data-reader-body] h1')).toHaveText(/agent harness/i);
await expect(page).toHaveURL(/#projects\/agent-harness$/);
```

Prueba 3, por fragmento a `heim` (sin retener) y `page.goBack()`:

```ts
await expect(reader.locator('[data-port-title]')).toHaveText('Projects');
await expect(reader.locator('a[href="/en/projects/heim/"]').first()).toBeVisible();
await expect(hero).toHaveAttribute('data-land', 'centre');
await page.keyboard.press('Escape');
await expect(reader).toBeHidden();
await expect(page).toHaveURL(/\/en\/$/);
await expect(page.locator('#p-projects a.go')).toBeFocused();
```

- [x] **Step 2: verlas fallar**

Run: `pnpm e2e tests/e2e/hero.spec.ts --project chromium -g "late close"` (todas llevan `late close` en el nombre, y las
dos de la prueba 2 también `abandoned`, después).
Expected: fallan las cuatro de la prueba 1, la de `agent-harness` y la 3. La de cerrar mientras carga pasa: protege lo que
ya funciona.

- [x] **Step 3: corregir `reader.ts`**

Primera línea del manejador de `close`: `if (dialog.open) return;`. El comentario explica que el evento llega una tarea
después de `dialog.close()` y que, con movimiento reducido, la ventana siguiente ya está abierta.

- [x] **Step 4: verlas pasar**

El mismo comando, con `--repeat-each 3`. Expected: todas pasan en las tres vueltas.

- [x] **Step 5: comprobar que las de abandono protegen algo**

Quitar un momento `if (n !== token) return;` de `fill`, repetir con `-g "late close.*abandoned"` y ver que fallan los dos
casos. Devolver la línea y confirmar que pasan.

- [x] **Step 6: todas las comprobaciones**

`pnpm lint`, `pnpm check` y `pnpm test` a la vez; después `pnpm e2e` completo. Expected: todo pasa.

- [x] **Step 7: comandos de git para el usuario**

Rama `fix/reader-stale-close`; commit y título del PR: `fix: keep the next window when the last one's close comes late`.
Solo entran `reader.ts`, `hero.spec.ts` y los dos documentos.
