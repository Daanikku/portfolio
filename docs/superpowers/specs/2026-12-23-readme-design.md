# README y licencia: diseño corto

Estado: aprobado por Daniel el 2026-12-23, con licencia MIT.

## Intención

El repositorio es público y no tiene README ni licencia. Quien llega es un reclutador o un curioso
que ya vio la página. El README le explica qué vio y cómo está hecho, en un minuto.

- **Objetivos:** explicar la página, mostrar criterio técnico y decir qué se puede reutilizar.
- **Fuera:** biografía, lista de proyectos, arquitectura en detalle, insignias.
- **Sería un fracaso:** que fuera largo, que repitiera el sitio o que afirmara algo sin comprobar.

## Enfoques

- **A. Detrás de la página (elegido por Daniel):** qué es, cómo funciona y cómo está hecho. Hay que
  tocarlo si cambia algo importante del sitio.
- **B. Tarjeta mínima:** casi sin mantenimiento, pero no cuenta nada que no se vea en la página.
- **C. Caso de estudio:** luce más el proceso, pero no es simple y repite la ficha «Portfolio».

## README.md (en inglés)

1. **Título y una frase**, con el enlace a `https://dcardona.dev`. El sitio aún no está publicado:
   el enlace no abrirá hasta entonces.
2. **Captura del inicio**, a todo el ancho.
3. **How it works:** cada sección es una galaxia; al elegirla, la cámara viaja a ella; cada proyecto
   es un sistema que se abre en una ventana. Debajo, dos capturas lado a lado: la ventana de
   proyectos y la de un proyecto.
4. **Under the hood**, cuatro puntos:
   - Astro estático; three.js se carga aparte, solo si hay WebGL2 y el navegador está libre.
   - El contenido es HTML: se lee sin JavaScript ni WebGL, y respeta `prefers-reduced-motion`.
   - Inglés y español.
   - Biome, tipos, Vitest y Playwright en cada pull request.
5. **Run it locally:** Node 24 o superior y pnpm; `pnpm install`, `pnpm dev`. Enlace a
   `CONTRIBUTING.md`.
6. **License:** resumen de dos líneas y enlace a `LICENSE`.

## Capturas

- Nuevas, de `main` (`017efbe`), con el build de producción (sin borradores), en inglés, a 1440×900.
- Tres: inicio, `#projects` y `#projects/crispness-model`. Van en `docs/readme/`.
- No se toca `src/assets/home-en.jpg` (la usa la ficha del portafolio), aunque está desactualizada.

## Licencia

Confirmada por Daniel:

- **Código:** MIT, en `LICENSE`, con el texto estándar para que GitHub la reconozca.
- **Contenido personal** (textos de `src/content` y `src/data`, `public/cv`, capturas): todos los
  derechos reservados. Se dice en el README, sin alterar el texto de `LICENSE`.
- **De terceros:** las fuentes siguen con OFL (`public/fonts/LICENSE-*.txt`), y los logos, con las
  licencias de `public/icons/icons-credits.json` y las marcas de sus dueños.

## Comprobación

- Los enlaces relativos y las imágenes del README existen.
- Los comandos y las afirmaciones coinciden con `package.json`, `.nvmrc` y la CI.
- `pnpm lint`, `pnpm check`, `pnpm test` y `pnpm build` pasan.
- Ramas, commits y PR los hace Daniel con los comandos que se le den.
