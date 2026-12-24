# Portafolio AI Engineer — Metodología y diseño

> **Actualización (2026-12-23):** el sitio se publica en AWS Amplify, no en Vercel, y ya no lleva analítica. Las menciones a Vercel de este documento son históricas. Ver `docs/superpowers/plans/2026-12-23-amplify-deploy.md`.

## Contexto
El usuario es AI engineer y quiere un portafolio que lo represente para **conseguir empleo** (recruiters y hiring managers). Posicionamiento: **LLMs / agentes / RAG**. El sitio será bilingüe ES/EN, con estética **técnica / terminal**, y se publicará en un dominio gratuito. Hoy tiene pocos proyectos con repo, así que **el mayor riesgo es el contenido, no el código**. La carpeta `/home/dcardona/Personal/portfolio` está vacía y no es repo git.

Hallazgos de la investigación:
- Los recruiters miran repos y demos antes que el CV.
- Pesan más 3–4 proyectos con *proof of work* (evals con baseline, costo y latencia, trade-offs, "qué cambiaría") que muchos proyectos superficiales.
- Los clones genéricos ("chatbot con GPT") no suman.

## Enfoques considerados
- **A. Astro + MDX, con IA opcional después (ELEGIDO).** Sitio de contenido rápido (0 KB de JS por defecto), i18n integrado, content collections tipadas. El asistente de IA se agrega después como isla + endpoint serverless, sin migrar.
- B. Next.js + AI SDK: conviene solo si la IA en vivo es el centro desde el día 1. Implica más mantenimiento.
- C. No-code (Framer/Notion): descartado. Para un AI engineer, el código del sitio también es evidencia.

## Objetivos / no-objetivos / anti-objetivos
- **Objetivo:** en menos de 60 s, un hiring manager entiende qué haces (LLM apps), ve 2–3 casos con evidencia medible y puede descargar el CV o contactarte.
- **No-objetivos (v1):** asistente de IA en vivo, CMS, comentarios, newsletter.
- **Anti-objetivos:** que parezca plantilla genérica o "AI-made"; un sitio bonito sin proyectos con sustancia; una estética terminal que dañe la legibilidad o la accesibilidad.

## Stack
| Capa | Elección | Por qué |
|---|---|---|
| Framework | Astro (última estable) + TypeScript strict | Rápido, orientado a contenido, islas |
| Contenido | MDX + Content Collections con schemas Zod | Proyectos y posts como archivos tipados |
| i18n | i18n routing nativo de Astro: `/en/` (default, mercado IA) y `/es/` | Sin librerías extra |
| Estilos | Tailwind CSS v4 + tokens CSS propios | Sistema consistente |
| Tipografía | Display Archivo expandida (titulares), JetBrains Mono en minúsculas (UI) e Inter (texto largo), todas autoalojadas | Look terminal sin sacrificar lectura (ver `docs/mockups/DECISION.md`) |
| Código | Shiki (integrado en Astro) | Resaltado de sintaxis |
| Interactividad | Islas vanilla TS de mejora progresiva: canvas del grafo de agente en el hero, puesta en escena de prompts y tool calls, dock de prompt con slash commands (reemplaza ⌘K) y toggle de tema/idioma | Muestra la ingeniería agéntica sin depender del JS para leer |
| OG images | Generadas en build (satori / astro-og-canvas) | Buena vista previa al compartir en LinkedIn/X |
| Hosting | **Vercel Hobby → `<nombre>.vercel.app`** | Gratis, deploy por push y previews por PR; soporta funciones serverless para la IA de fase 2. Alternativa: Cloudflare Pages (`*.pages.dev`). Recomendación futura: dominio propio (~10 USD/año) |
| Analytics | Vercel Web Analytics (sin cookies) | Privacidad, sin banner |
| Calidad | pnpm, Biome (lint+format), Playwright (smoke), Lighthouse CI en GitHub Actions | Barra de calidad automática |

## Arquitectura de información
- **Home:** prompt-style hero ("AI Engineer — LLM apps, agents & RAG"), 1 línea de propuesta de valor, 3 proyectos destacados con su métrica clave, CTA (CV PDF, GitHub, LinkedIn, email).
- **/projects** y **/projects/[slug]:** casos de estudio.
- **/writing:** notas y posts técnicos (pueden empezar en 0–1).
- **/about:** historia breve, stack, experiencia y CV descargable.
- Página 404 con estilo terminal.

**Plantilla de caso de estudio** (schema MDX): TL;DR con métrica → Problema → Arquitectura (diagrama) → **Evals** (dataset, baseline, métricas, tabla de resultados) → Costo y latencia → Trade-offs → Qué cambiaría → Links (repo, demo, post).

## Dirección visual (terminal)
- Modo oscuro por defecto y modo claro disponible.
- Un solo color de acento, **lima** `#c8f051` (oliva `#4b6b00` como texto en el tema claro), sobre negro neutro `#0d0e0c`, no negro puro.
- Cada sección abre con un prompt `>` y su tool call; el cursor parpadea solo mientras se tipea un prompt. El hero es un grafo de agente vivo con el manifiesto "AGENTS, TOOLS, EVALS."
- Contraste WCAG AA y `prefers-reduced-motion` respetado.
- **Decidido (2026-11-30):** mockup E, `docs/mockups/e-trace-session.html`. Los tokens, las fuentes, las reglas de movimiento y las desviaciones están en `docs/mockups/DECISION.md`, que manda sobre esta sección.

## Metodología (fases)
1. **Posicionamiento:** titular, bio de 2 líneas, auditoría de repos existentes; elegir 2–3 proyectos candidatos.
2. **Contenido (en paralelo con 3–4):**
   - Elevar cada proyecto: README claro, demo desplegada (HF Spaces/Modal), **harness de evals con baseline** y caso de estudio escrito.
   - Si faltan proyectos, construir uno nuevo de LLM/agentes con evals (no un chatbot genérico).
3. **Diseño:** tokens, tipografía y mockups de home y caso de estudio; elegir uno.
4. **Construcción:** scaffold Astro, layouts, i18n, collections, páginas, OG, SEO (sitemap, meta, JSON-LD `Person`), CI.
5. **Lanzamiento:** deploy en Vercel, revisión en móvil, Lighthouse ≥95 en todas las categorías, compartir en LinkedIn.
6. **Fase 2, IA (decisión posterior):** "Ask my portfolio": RAG sobre el propio MDX, endpoint en Vercel, modelo económico (p. ej. claude-haiku-5-5), rate limiting. Se documenta como caso de estudio con evals, así se vuelve un proyecto más del portafolio.

## Primer paso tras aprobación
Guardar este diseño como `docs/superpowers/specs/2026-11-30-portfolio-design.md` (tras `git init`) e invocar `superpowers:writing-plans` para el plan de implementación detallado.

## Verificación
- `pnpm build` sin errores; `pnpm astro check` (tipos) limpio.
- Playwright: home, /projects, un caso, /about en `/en/` y `/es/`, y enlaces del CV que funcionan.
- Lighthouse CI ≥95 (perf, a11y, best practices, SEO); revisión manual en móvil y en modo claro/oscuro.
- Preview en Vercel revisada antes de promover a producción.
