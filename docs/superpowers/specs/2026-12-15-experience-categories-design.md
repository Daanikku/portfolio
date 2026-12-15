# Categorías en Experiencia

## Intención

Hoy "Experiencia" es una lista única que mezcla el trabajo, la carrera y los certificados. Se quiere
separarla en laboral, académica y certificaciones para organizar mejor el portafolio y prepararlo para
crecer: se van a añadir más certificaciones.

## Objetivos

- Tres categorías, en este orden: laboral, académica, certificaciones (en inglés: work, education,
  certifications).
- Se ven en los tres sitios donde sale la experiencia: la página "Sobre mí" (y la ventana de lectura, que
  usa su contenido), el panel lateral de la galaxia y la galaxia.
- Añadir una certificación es añadir una entrada por idioma en `src/data/about.ts`, sin tocar nada más
  (salvo el archivo del logo, si lo tiene).

## No objetivos

- Enlaces para verificar cada certificado.
- Añadir ahora certificaciones nuevas o cambiar los textos de las actuales.
- Cambiar cómo se agrupan las demás galaxias.

## Anti-objetivos

- Que Stack, Proyectos, Sobre mí o Contacto se vean o se comporten distinto.
- Que las categorías digan cosas distintas en español y en inglés.

## Enfoques

Para la galaxia:

- **A. Dejar la regla actual** (agrupa con más de 6 elementos; un grupo de uno no es categoría). Lo más
  barato, pero al crecer desaparecen los nombres "laboral" y "académica". Descartado.
- **B. Plegar solo lo que crece y conservar los nombres.** Era la recomendación: el trabajo actual queda
  siempre a la vista. Descartado por el usuario.
- **C. Categorías clicables desde ya (elegido por el usuario).** Siempre tres botones, también con un solo
  elemento. Es lo más uniforme; a cambio, el trabajo actual queda a un clic dentro de la galaxia. Sigue
  visible sin clic en el panel lateral, que está abierto a la vez.

## Diseño

**Datos (`src/data/about.ts`).** Cada entrada lleva su categoría (`work`, `education`, `certs`), igual que
cada herramienta del stack lleva su área. Una lista fija da el orden de las categorías y una función
devuelve la experiencia agrupada, sin las categorías vacías. Dentro de cada una manda el orden escrito en
los datos: lo más reciente primero. Los nombres visibles van en `src/i18n/ui.ts`.

**Página "Sobre mí".** Bajo el título "experiencia", un subtítulo (`h3`) por categoría con su lista. Las
filas no cambian: logo, título, fecha y el detalle que se despliega. El ancla `#experience` se mantiene.

```
02 EXPERIENCIA

LABORAL
  HP   Practicante de ingeniería de software · Home Power    sep 2026 — hoy
ACADÉMICA
  UA   Ingeniería de Sistemas · Luis Amigó                      2022 — 2027
CERTIFICACIONES
  G    Google AI Essentials · Google                                   2026
  EF   Inglés B1 · EF SET                                              2026
  AWS  Cloud Foundations · AWS                                         2025
```

**Panel lateral.** Los mismos tres grupos. El nombre va encima de sus filas y no en una columna al lado
como en Stack, porque "certificaciones" no cabe en esa columna. El grupo abierto en la galaxia se resalta
con la barra lima, como en Stack.

**Galaxia.** Tres brazos, uno por categoría, en vez de uno por fecha. Al entrar se ven tres botones con su
número:

```
[ laboral 1 ]   [ académica 1 ]   [ certificaciones 3 ]
```

Pulsar uno muestra sus elementos. Esc o "volver" regresa a las categorías, como en Stack. Las fechas dejan
de verse en la galaxia y siguen en el panel y en la página.

La regla general no cambia. Experiencia se marca en los datos como galaxia que siempre muestra categorías,
y solo para ella cuentan los grupos de un elemento. Las funciones de `layout.ts` reciben esa opción, con
el comportamiento actual por defecto.

**Accesibilidad y movimiento.** Se reutilizan los botones, el foco y la animación de las categorías de
Stack, incluido `prefers-reduced-motion`.

## Pruebas

- Unitarias: el orden y la agrupación, que se omitan las categorías vacías, que ambos idiomas tengan las
  mismas categorías en el mismo orden, y la regla nueva de `layout.ts`. Las pruebas actuales de la regla
  general deben seguir pasando sin cambios.
- E2E: la galaxia de experiencia muestra tres categorías, abrir una de un solo elemento y volver, y los
  tres subtítulos en la página. Las pruebas de Stack y Proyectos siguen pasando sin cambios.
- `pnpm lint && pnpm check && pnpm test && pnpm build` y después `pnpm e2e`.

## Decisiones mías, a revisar

- "Inglés B1 · EF SET" va en certificaciones.
- EF SET (2026) sube por encima de AWS (2025), para cumplir lo más reciente primero.
- Los nombres en inglés: work, education, certifications.

## Queda a criterio de quien lo construya

El nombre de los tipos y funciones, y los espacios exactos de los subtítulos.
