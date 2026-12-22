# Eliminar las "full page": notas para retomar

Estado (2026-12-22): hecho, sin commit. Diseño en `docs/superpowers/specs/2026-12-22-remove-full-pages-design.md`
y plan en `docs/superpowers/plans/2026-12-22-remove-full-pages.md`. Lo de abajo describe el sitio antes
del cambio.

## Lo que pidió el usuario

"Tu tarea es eliminar las 'full page'. Pregunta si tienes dudas." En las capturas marcó el enlace
"view full page ↗" de la ventana de about y la página `/en/about/` a la que lleva.

## Lo que decidió

- El SEO no le interesa.
- Quien abra una de esas URL con WebGL debe pasar directo a su ventana.
- Las páginas completas se quitan.

## Lo que se encontró

Páginas, en `en` y `es`: `src/pages/[locale]/about.astro`, `projects/index.astro` y
`projects/[slug].astro`. El inicio (`index.astro`) es el universo y no entra en esto.

- **El enlace:** `data-reader-page` en `src/components/ReaderWindow.astro`; lo usa
  `src/scripts/constellation/reader.ts` (`pageLink`, también en el mensaje de error), con el `href`
  que da `viewFor` en `scene.ts`. Texto `reader.page` en `src/i18n/ui.ts`; estilo en `global.css`.
- **Alimentan ventanas:** `pageFor` (`route.ts`) da la página que `reader.ts` descarga para sacar su
  `<main>`: proyectos, cada caso de estudio, experiencia (`/about/#experience`) y skills
  (`/about/#stack`). Borrarlas sin mover ese contenido rompe esas ventanas. About, contacto y los
  sistemas sin página propia ya se construyen sin descargar nada.
- **Respaldo sin WebGL/JS:** la lista de enlaces del inicio y la cabecera (`Header.astro`) apuntan a
  ellas. También enlazan `PromptDock.astro`, `ToolChips.astro` (`/projects?tool=`) y
  `ProjectIndex.astro`.
- **SEO:** canonical, hreflang, sitemap (`src/lib/seo.ts`) e imágenes OG (`src/pages/og/`) por página.
  Un hash (`/en/#projects/heim`) cuenta como la página de inicio.
- **Tests que las visitan:** `tests/e2e/pages.spec.ts` y `seo.spec.ts`; `constellation-route.test.ts`
  cubre `route.ts`. Los demás no se revisaron.

## Opciones mencionadas (ninguna elegida)

- Borrarlas de verdad, llevando antes su contenido a otro sitio y decidiendo qué pasa con SEO y
  respaldo.
- Más barata: quitar el enlace y, con WebGL, pasar de esas URL a su ventana; las páginas siguen para
  Google y como respaldo.
