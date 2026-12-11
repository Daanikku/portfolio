# Diseño: contenido real del portafolio

## Contexto e intención

Todo el contenido del sitio es de ejemplo (`SAMPLE: replace`) y presenta a un *AI engineer senior* con
evals, trazas y costos inventados. Daniel quiere sustituirlo por su información real (fuentes:
`docs/content/references/Resume.pdf`, `Profile.pdf` y sus repos públicos en github.com/Daanikku)
para usar el sitio frente a reclutadores de cara a su primer empleo (se gradúa en julio de 2027).

**Posicionamiento (decidido):** estudiante de último año / junior enfocado en IA. Honesto con la etapa.

## Objetivos, no-objetivos, anti-objetivos

- **Objetivos:** que no quede ningún `SAMPLE: replace` ni placeholder. Textos reales en `en` y `es`.
  Un proyecto destacado con métricas verificables. Un CV descargable en los dos idiomas.
- **No-objetivos:** rediseño visual, cambiar el universo three.js más allá de sus datos, crear un blog.
- **Anti-objetivos:** inventar métricas, empresas o resultados. Exponer código o datos internos de
  Home Power. Publicar el teléfono.

## Enfoques considerados

1. **Mínimo:** solo cambiar textos y quitar los bloques de evidencia sin datos. No habría ningún
   destacado con métrica.
2. **Con evidencia real (elegido):** lo mismo, y además reproducir la comparación de los 8 modelos
   de `crispness-predictive-model` con su CSV para obtener MSE/RMSE reales. Ese proyecto se destaca
   con `EvalRun`. Es barato y da la única métrica honesta del sitio.

## Contenido decidido

### Identidad (`src/site.ts`, `src/i18n/ui.ts`, `PersonJsonLd.astro`)
- Email `cardonamu.daniel@proton.me`, GitHub `https://github.com/daanikku`, LinkedIn
  `https://www.linkedin.com/in/daniel-andres-cardona-muñoz-9a4675407` (con el sufijo, tal como aparece
  en el perfil). Sin teléfono.
- Rol: «Systems engineering student · AI agents & software architecture» /
  «Ingeniero de sistemas en formación · agentes de IA y arquitectura de software».
- Reescribir en ambos idiomas todas las claves de `ui.ts` que venden al ingeniero senior:
  `meta.title`, `meta.description`, `hero.h1`, `hero.role`, `hero.contact` («Open to junior software &
  AI engineering roles…»), `projects.lede` (sin «every project states its baseline, eval and cost»),
  `contact.big1/big2`, `contact.remote`, `about.used`.
  - `dock.phase2` es una función que aún no existe: decisión mía, mantenerla (no es contenido falso
    sobre Daniel).
- JSON-LD: `jobTitle` «Systems Engineering Student», `knowsAbout` [AI agents, Software architecture,
  Machine learning, Backend development], `alumniOf` / `affiliation` con la universidad (decisión mía).

### Sobre mí (`src/data/about.ts`)
- **Lede:** el rol de arriba en una frase.
- **Bio (es, aprobada; traducir a en):** «Estudiante de último año de Ingeniería de Sistemas en la
  Universidad Católica Luis Amigó (me gradúo en julio de 2027) y practicante de software en Home Power
  Colombia. Me interesa diseñar sistemas con IA que sean seguros, confiables y mantenibles, uniendo
  principios de ingeniería de software con agentes, LLMs, MCP y RAG.»
- **Experiencia** (`Role = [título, años, detalle]`):
  - Software engineering intern · Home Power Colombia, `sep 2026 — hoy`: backend con TypeScript,
    NestJS y Odoo; gobernanza de IA y un arnés de agentes con runtime propio. El detalle menciona el
    proyecto personal `agent-harness` como su base.
  - Ingeniería de Sistemas · Universidad Católica Luis Amigó, `2022 — 2027`.
  - Certificados como filas: Google AI Essentials · Google (2026), Cloud Foundations · AWS (2025),
    B1 English · EF SET (2026). Decisión mía: van en la misma lista para no crear una sección.
- `TOKENS.experience` en `constellation.ts` refleja estas filas.

### Stack (`src/data/stack.ts`)
`Area = 'ai' | 'ml' | 'backend' | 'code' | 'tools'`:
- ai: llms, agents, mcp, rag
- ml: scikit-learn, pandas, numpy, matplotlib
- backend: nestjs, odoo
- code: python, typescript, c#
- tools: git, aws, linux, unity, pygame, shell

Actualizar `ALIAS` para que cada valor de `stack` de los proyectos resuelva a un id existente, por
ejemplo `scikit-learn`/`sklearn`. También tkinter y reportlab: entran como herramientas propias o se
omiten del `stack` del MDX (lo decide el builder, pero el filtro `/projects?tool=` no debe romperse).

### Proyectos (`src/content/projects/{en,es}/<key>.mdx`, `draft: false`)
Se borran `rag-evals`, `agent-sample` y la entrada `rag-evals` de `src/data/showcase.ts`.

| key | featured / order | fuente | evidencia |
|---|---|---|---|
| `crispness-model` | sí / 1 | repo `crispness-predictive-model` | `EvalRun` y `StatRow` con números reales |
| `agent-harness` | no / 2, `status: building` | LinkedIn | ninguna; problema, arquitectura prevista y hoja de ruta |
| `snake-pixelart` | no / 3 | repo `snake_pixelart` | `ConfigDiff` o bloque de código con el LCG (a=1103515245, c=12345, m=32768) |
| `heim` | no / 4 | repo `heim` | ninguna |
| `portfolio` | no / 5 | este repo | ninguna (Astro, three.js, i18n, Playwright, Lighthouse) |

- **crispness-model:** es un proyecto académico (curso de Modelación, marzo de 2026, con 3 autores:
  se dice así en la página). Problema: predecir la crocancia (dB) a partir de la temperatura de
  horneado (°C). 150 mediciones con el micrófono del celular. 8 modelos (varianza, mínimos
  cuadrados, polyfit, KNN k=3, SVR RBF, árbol prof. 5, Random Forest 100, red neuronal en NumPy) y
  app de escritorio en Tkinter con reporte PDF.
  - **Obtener los números:** descargar `datosmodelacion.csv` y `Main.py` con `curl` desde
    raw.githubusercontent.com a un directorio temporal propio (no git). Escribir un script headless
    fuera de ese directorio que replique el preprocesado y los hiperparámetros de `Main.py`
    (polinomio grado 3 y StandardScaler) y calcule MSE/RMSE por modelo. Correr con `python -I`. Si
    `Main.py` no separa train/test, reportar el error de ajuste tal cual y decirlo en la página
    («error sobre los 150 puntos, sin hold-out»). No disfrazarlo de validación.
  - `EvalRun`: `suite: crispness-150`, `n: 150`, `baseline` = regresión lineal por varianza. Las
    filas comparan cada modelo contra la baseline. Las barras usan un valor normalizado 0–1 (p. ej.
    R² o 1 − RMSE/RMSE_baseline). El builder elige y lo explica en el texto.
  - Frontmatter `metric`: `{ label: 'best RMSE', value: '<x> dB (<modelo>)' }`.
  - Sin `TraceWaterfall` (no aplica). Las secciones del caso de estudio se adaptan: TL;DR, Problema,
    Datos, Modelos, Resultados, Qué cambiaría, Links.
  - Un `showcase['crispness-model']` en `src/data/showcase.ts` con `trace` y `diff` opcionales en el
    tipo `Showcase`, o el tipo se reduce a lo que use. Revisar el teaser del inicio, que muestra «el
    primer destacado con showcase».
- **agent-harness:** se muestra como proyecto personal en construcción, base de lo que luego se adapta
  en Home Power. Nada interno de la empresa. Sin links (aún no hay repo) o `repo` cuando exista.
- **snake-pixelart:** MVC (`models/` sin pygame, `views/`, `controllers/`, `persistence/`), LCG en vez
  de `random`, 6 tipos de comida con aparición ponderada, power-ups temporales, ranking top 5.
- **heim / portfolio:** resumen corto. Leer el README de `heim` desde GitHub para redactarlo.

**Cambio de esquema** (`src/lib/schemas.ts`): `status: z.enum(['building','shipped']).default('shipped')`.
Etiqueta en la tarjeta y en la página del proyecto. Las cadenas `project.status.building` («in progress» /
«en construcción») van en `ui.ts`.

### Universo del inicio (`src/data/constellation.ts`)
- Quitar `SAMPLE`. `TOKENS` reales por sección (about: rol, universidad, intereses; projects: keys
  reales y «best RMSE…»; stack: tools reales; contact: email, github, linkedin, cv.pdf).
- `ARMS.about`: role (systems eng. student, ai agents) · focus (software architecture, ml) · now
  (home power intern, grad 2027). `ARMS.projects`: arms `ml` (crispness-model), `agents`
  (agent-harness), `games` (snake-pixelart), `tooling` (heim, portfolio) con `id` reales.
- `RESULTS` (tok/ms ficticios de la animación) se quedan: son parte del efecto visual, no afirmaciones
  sobre Daniel. Decisión mía.

### Eliminar la sección Writing
Quitar `writing` de `SectionId`, `SECTIONS`, `TOKENS`, `RESULTS`, `TASKS.intro`, `ARMS`. También la
colección en `content.config.ts`, `getWriting` en `lib/content.ts`, `writingSchema`, las páginas
`src/pages/[locale]/writing/`, las rutas OG y las entradas de `lib/seo.ts`, la navegación en
`Header.astro`, el comando `/writing` de `PromptDock.astro` (y `prompt-dock.ts` si lo maneja), las
claves `nav.writing`, `writing.*`, `hero.sec/go.writing`, `dock.cmd.writing`, `post.label` y el
contenido `src/content/writing/`. Ajustar `tests/unit/constellation-data.test.ts`, `seo.test.ts`,
`tests/e2e/hero.spec.ts` y `pages.spec.ts`.
- `layout.ts`/`scene.ts` deben aguantar 5 galaxias en vez de 6. Verificarlo en el navegador.

### CV (`public/cv/`)
- `cv-es.pdf` = `docs/content/references/Resume.pdf` sin cambios.
- `cv-en.pdf`: traducción al inglés con el mismo formato (el original parece la plantilla LaTeX tipo
  «Jake's Resume»; si no hay LaTeX, generarlo con ReportLab o HTML→PDF con Playwright), **añadiendo
  la práctica en Home Power** y usando el email de Proton.
- Avisar a Daniel de que el CV en español no incluye la práctica ni el email de Proton.

## Lo que queda a criterio del builder
- Texto exacto en inglés de la bio, los resúmenes (≤160 caracteres) y los cuerpos MDX, en tono sobrio
  y en primera persona.
- Cómo normalizar las barras de `EvalRun`.
- Si `tkinter`/`reportlab` entran como herramientas.
- `date` de cada proyecto: usar la fecha de actualización del repo o del CV (Snake: 2026-09,
  crispness: 2026-03, heim: 2026-11, portfolio: 2026-12, harness: 2026-09).

## Archivos críticos
`src/site.ts`, `src/i18n/ui.ts`, `src/data/{about,stack,showcase,constellation}.ts`,
`src/components/{types.ts,PersonJsonLd.astro,Header.astro,PromptDock.astro,Constellation.astro}`,
`src/lib/{schemas,content,seo}.ts`, `src/content.config.ts`, `src/pages/[locale]/writing/*`,
`src/pages/og/[...route].ts`, `src/content/projects/**`, `public/cv/*`, los tests listados arriba.

## Verificación
1. `grep -rn "SAMPLE\|example.com\|hello@" src` no devuelve nada.
2. `pnpm lint && pnpm check && pnpm test && pnpm build` en verde. Los proyectos tienen `draft: false`,
   así que el build de producción ya los incluye.
3. `pnpm e2e` (chromium y seo) en verde, sin rutas `/writing`.
4. `pnpm dev` y revisar en el navegador: el universo con 5 galaxias, la entrada a cada galaxia, las
   páginas `/en|es/about`, `/projects` y cada caso de estudio, la etiqueta «en construcción», el
   `EvalRun` de crispness y la descarga de ambos CV.
5. Que los números de `EvalRun` coincidan con la salida del script de reproducción (guardar el script
   y su salida en `docs/content/crispness-results.md` como respaldo).
6. Git: Daniel ejecuta los comandos (rama `feat/real-content`, PR `feat: replace sample content with
   real profile`). Yo no corro git.
