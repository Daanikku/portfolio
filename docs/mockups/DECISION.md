# El viaje de la galaxia al sistema — decisión (2026-12-22)

**Elegido:** propuesta 1B, "Inmersión con onda" (`ab-system-travel.html`). Reemplaza el pozo gravitacional.

- La galaxia se queda quieta y viaja la cámara: cae en picada sobre una estrella del brazo, que crece hasta ser el sol del sistema. Antes la galaxia se encogía hacia la estrella y el sistema brotaba en el sitio.
- Ida 1.1 s (antes 1.9) y vuelta 0.85 s (antes 1.5), por el mismo camino.
- Una onda sale de la estrella: levanta los símbolos, los cambia y los deja en lima. Al volver, se recoge hasta la estrella.
- Las estrellas dejan una estela según lo que se mueven en pantalla. El tinte rojo desaparece.
- El sistema llega de frente a como lo ve su mirilla, así que la ventana se abre sin corregir el ángulo.
- Con movimiento reducido no hay viaje: se ve el final al instante.
- Descartadas: 1 (sin efecto), 1A (lente), 2 (vuelo rasante), 3 (honda) y 4 (traza).

---

# La portada que se puede girar — decisión (2026-12-21)

**Elegido:** propuesta 1, "Diorama" (`y-home-space.html`), con órbita libre, vista previa solo al señalar y el salto de siempre (`z-home-diorama.html`). El diseño completo está en `docs/superpowers/specs/2026-12-21-home-orbit-design.md`.

- Las cinco galaxias están en un mismo plano, fijas en el espacio, y la cámara gira alrededor del nombre. En reposo se ven donde estaban. Ya no se vuelven hacia la cámara, que era lo que se veía mal al orbitar.
- Se arrastra en cualquier dirección, con inercia, y se acerca o aleja con la rueda o con dos dedos. Sola da una vuelta cada seis minutos, hacia donde fue el último impulso, y se detiene al señalar una galaxia. Esto reemplaza el vaivén de 0.09 rad.
- Ningún nombre tapa a otro ni al de Daniel desde ningún ángulo: la cámara se aleja lo justo y, en pantallas verticales o bajas, las galaxias recorren un óvalo. Un teléfono en horizontal no tiene sitio para una vuelta: gira 0.16 rad a cada lado.
- Alrededor hay polvo en el plano, símbolos por encima y por debajo y galaxias lejanas en todas direcciones, para que el giro se note.
- Al señalar una galaxia, de 3 a 5 elementos (símbolo y nombre) salen del nombre hasta el final de sus brazos. Reemplazan la fila de símbolos bajo el disco. En un teléfono solo van los símbolos, y con el dedo no salen: un toque abre la galaxia.
- "Volver a la vista inicial" ocupa el sitio de la pista mientras la vista es otra. También con Esc o doble clic en el cielo.
- El salto es el mismo; solo abre la lente al entrar, porque la portada usa ahora la larga (30°).
- Descartadas: las otras tres propuestas de `y-home-space.html`, el giro con topes y las transiciones nuevas.

---

# Las galaxias del inicio — decisión (2026-12-21)

**Elegido:** propuesta 4, "El nombre en el núcleo" (`x-home-galaxies.html`).

- Cada galaxia pequeña es la misma que se abre: sus brazos (sus categorías), su espiral, su giro y sus pulsos. Antes tenían 90 símbolos y siempre dos brazos.
- El nombre de la sección ocupa el núcleo, con su viñeta encima, compuesto como el de la galaxia abierta. Las estrellas y las líneas se atenúan detrás. Ya no hay nombres grises: los lejanos son más pequeños, no más tenues.
- Todas se ven desde la altura de la galaxia abierta, así que ninguna queda de canto.
- Cada una tiene su sitio alrededor del nombre (`PLACES`): uno para pantallas anchas, otro para verticales y otro para un teléfono en horizontal. El universo ya no da vueltas completas: se mece 0.09 rad a cada lado. Se sigue girando al arrastrar. (Cambió después: ver arriba.)
- Al señalar una, se enciende en lima, las demás bajan y su fila de símbolos sale bajo el disco. (La fila también cambió.)
- Descartadas: 1 (miniatura fiel, con el nombre fuera), 2 (núcleo encendido en lima) y 3 (mapa de brazos).

---

# La galaxia de una sección, con los brazos como categorías — decisión (2026-12-21)

**Elegido:** versión 1, "Fiel" (`u-galaxy-arms.html`), centrada en el área libre. Es la galaxia de siempre, algo más grande y estable.

- Los brazos son categorías, así que conservan su forma: la galaxia gira como una sola pieza. Antes las estrellas de dentro iban más rápido y a los 48 s los brazos quedaban rectos.
- Radio 45 (antes 40), símbolos un 50 % mayores y 850 por brazo, para que una galaxia de cinco brazos sea tan densa como una de dos.
- Se mira con una lente más larga (30°), para que el brazo de delante no se salga de la pantalla.
- Descansa en el centro del cielo que deja libre el panel, en todos los tamaños. Al abrir su ventana se desliza al centro de la pantalla.
- Las estrellas se atenúan junto a los botones, el nombre de la sección y los de los brazos.
- Las galaxias pequeñas del inicio no cambian. (Cambiaron después: ver arriba.)
- Descartadas: 2 (nombres grandes al final del brazo) y 3 (un símbolo por brazo). También las cuatro de `t-galaxies.html` (espiral densa, agujero negro, código legible y una forma por sección): demasiado cargadas.

---

# Inicio sin tarjeta — decisión (2026-12-21)

**Elegido:** variante A, "Firma" (`s-home-name-role.html`), con el rol en una sola línea.

- La tarjeta de abajo a la izquierda (nombre, rol y rutas) desaparece en todos los tamaños, y con ella las rutas que atenuaban galaxias. La animación de entrada recorre siempre las cinco secciones; se repite con un clic en el nombre o con `/graph`.
- Bajo el nombre va el rol, "ingeniero de sistemas", en `--muted` a 12 px: acompaña, no destaca.
- La barra se queda, centrada y de 720 px como máximo. Desde 1320 px flota sobre la escena y se corre a la izquierda cuando se abre el panel de una sección.
- Descartadas: B (el rol cambia por la descripción de la sección señalada) y C (el rol con enlaces que encienden secciones).

---

# Aterrizar en un sistema — decisión (2026-12-14)

**Elegido:** idea C, "Mirilla" (`k-system-landing.html`). La ventana de un sistema tiene por cabecera una mirilla transparente con el sistema vivo y su nombre encima. Al leer, la mirilla se cierra en una franja y el sistema queda como insignia. Las ventanas de sección no cambian.

**Ajuste (`l-porthole-flow.html`):** el sistema aterriza en el centro de la pantalla y la ventana se abre antes de que se detenga. La línea lima se dibuja a través de él (0.2 s) y luego se parte (0.65 s, `cubic-bezier(.65,0,.35,1)`). Mientras tanto, la mirilla sube con el sistema hasta su sitio. Es un solo movimiento, sin pausa.

---

# Inicio v3 — universo (2026-12-09)

**Elegido:** `i-universe.html`. Reemplaza el hero de "Inicio v2"; tokens, fuentes y dock no cambian.

- Tres niveles: universo (una galaxia por sección alrededor del nombre), galaxia (brazos = grupos, sistemas = elementos, más el panel de la sección) y sistema (lo que orbita, visto solo a través de su ventana). La ventana tiene una única salida, `← back`, que siempre deja en la galaxia; la vista previa del sistema (`#p-system`) y el botón `close` se quitaron el 2026-12-22.
- Universo → galaxia: salto warp (estelas, destello lima). Galaxia → sistema: pozo gravitacional (la galaxia cae en espiral; cambió después: ver arriba). Esc sube un nivel.
- Universo de código: casi todo son glifos, poco polvo. Anillo binario alrededor del nombre, filamentos punteados y cuerdas entre galaxias.
- El nombre va en el centro en dos líneas, sin símbolo. (La tarjeta con nombre, rol y rutas se quitó el 2026-12-21.)
- Cada sección tiene su viñeta: about `@`, experience `Δ`, projects `</>`, stack `{}`, writing `//`, contact `→`.
- Las secciones no muestran tok/ms.
- Prompt arriba a la izquierda: `daniel@universe:~/stack/pgvector $`.
- Capturas del hero anterior: `referencia-constelacion/`.

---

# Inicio v2 — decisión (2026-12-01)

**Elegido:** Mockup H, "Constelación orquestada" (`h-orchestrated-constellation.html`), **sin** el bloque inferior izquierdo (kicker, titular, línea "Latest"). Sustituye el hero de E. Lo que sigue de E (más abajo) vale para el resto del sitio, salvo lo que esta sección cambia.

## Concepto
- El hero es un espacio 3D de símbolos de código. Cada sección es una constelación con nombre: about, experience, projects, stack, writing y contact.
- La estrella central λ es Daniel, el orquestador; las constelaciones son sus agentes.
- Al cargar se ve una corrida:
  1. El orquestador planea.
  2. Despacha paquetes por los rayos.
  3. Cada constelación se enciende al responder y deja su resultado flotando.
- La tarjeta del orquestador muestra el system prompt (con el dato 0.91 sobre 300 casos), el log de la corrida y los chips de tarea, que enrutan la corrida a un subconjunto de agentes.
- Interacción:
  - Arrastrar orbita la cámara.
  - El hover muestra los tokens reales de la constelación.
  - El clic (o Enter sobre la etiqueta) acerca la cámara y abre el panel con el contenido y el link a la página real.
  - Esc regresa.
- El h1 queda solo para lectores de pantalla: "Daniel Cardona, AI engineer: LLM apps, agents and RAG".

## Alcance de la migración
- Se reemplaza el hero. Paleta y fuentes cambian en todo el sitio. Las demás secciones conservan su estructura; su rediseño queda para otra ronda.
- Se elimina el tema claro y su toggle (también `/theme` del dock).
- El dock se queda: `/graph` relanza la corrida del orquestador, y los eventos de las secciones usan los ids nuevos.

## Tokens (solo oscuro)

| Token | Valor | Uso |
|---|---|---|
| `--bg` | `#07080b` | fondo |
| `--surface` | `#0c0e12` | paneles, tarjetas |
| `--surface-2` | `#12151b` | pistas de barras, cabecera del diff |
| `--term` | `#090a0d` | paneles de terminal |
| `--fg` | `#e9edf2` | texto |
| `--muted` | `#9aa3b0` | texto secundario |
| `--dim` | `#7a8392` | etiquetas (el peor caso de texto; ≥ 4.5:1 sobre `--surface`) |
| `--border` | `#1b1f27` | líneas |
| `--grey` | `#4a515d` | decorativo, nunca texto |
| `--accent` | `#c8f051` | lima: seleccionado, activo, texto de acento |
| `--accent-fill` | `#c8f051` | botón primario |
| `--on-accent` | `#0a0b0e` | tinta sobre lima |
| `--signal` | `#e6ff2e` | lima señal (más amarillo): despacho, corrida, chip activo |
| `--bad` | `#ff6b6b` | deltas negativos, líneas borradas |

- Todo texto cumple ≥ 4.5:1 sobre `--bg` y `--surface`. Lo comprueba un test unitario.
- Sin violeta.

## Tipografía
- **Display:** Instrument Sans variable (`wdth 75–100`, `wght 400–700`), en mayúsculas y `font-stretch: 78–85%`. Se usa en etiquetas de constelación, títulos de panel y el h2 de los paneles. Se autoaloja (subset latino).
- **Mono:** JetBrains Mono, igual que ahora. Se usa en glifos, UI, log, chips y banners ASCII.
- **Sans de prosa:** Inter, igual que ahora.

## Movimiento
- La corrida inicial dura unos 2.6 s.
- El render 3D solo corre mientras el hero está en pantalla y la pestaña es visible.
- `prefers-reduced-motion`: un frame estático, la corrida aparece completa y la cámara no vuela.
- Sin WebGL o sin JS, las constelaciones se ven como una lista de enlaces a las páginas reales.
- three.js se carga en diferido, y la meta de Lighthouse ≥ 95 se mantiene.

---

# Dirección visual — decisión (Tarea 1)

**Elegido:** Mockup E, "Trace + detalles de A" (`e-trace-session.html`), con acento **lima**.
Fecha: 2026-11-30. *Sustituido en hero, tokens y tema por "Inicio v2" (arriba).*

## Concepto
La base es B (agent trace) y se le suman tres detalles de A (agent session).

**De B:**
- Hero a pantalla completa: un campo ASCII en canvas con el grafo vivo del agente (user, planner, retriever, tools, memory, llm, evals, answer). Los nodos se pueden arrastrar y los pulsos son tokens.
- El manifiesto gigante "AGENTS, TOOLS, EVALS." abajo a la izquierda, con el kicker y un H1 con tu nombre y tu propuesta de valor.
- Un log de spans en streaming a la derecha.
- Header con `mix-blend-mode: difference`.
- Proyectos como lista tipo índice: la fila se invierte a lima al pasar el cursor y aparece un preview de su trace.
- Caso de estudio con el trace waterfall de una request, cifras grandes y un cierre gigante ("LET'S SHIP YOUR AGENT.").

**De A:**
1. Cada sección abre con un prompt (`> …`) tipeado y su tool call (`Glob`, `Bash`) con spinner. Se reproduce al entrar en pantalla y enciende el nodo correspondiente del grafo.
2. La corrida de evals en un panel de terminal (barras y tabla contra el baseline) y el diff de `rag/config.py` que cuenta el trade-off.
3. Un dock de prompt fijo con slash commands que funcionan (`/help`, `/work`, `/trace`, `/contact`, `/cv`, `/graph`) y una barra de estado con tokens, costo y contexto. ⌘K enfoca el input.

**Descartados:**
- A: le faltaba impacto visual.
- C (CRT): la legibilidad y lo retro pesaban más que la IA.
- D (mezcla 50/50): demasiado cargado hacia A.

## Tokens

| Token | Oscuro (default) | Claro |
|---|---|---|
| `--bg` | `#0d0e0c` | `#f3f3ee` |
| `--surface` | `#151613` | `#e9e9e2` |
| `--surface-2` (pistas de barras, cabecera del diff) | `#1d1e1a` | `#dfdfd7` |
| `--term` (paneles de terminal) | `#0a0b09` | `#fafaf7` |
| `--fg` | `#efeee6` | `#141512` |
| `--muted` | `#9a9b92` | `#56574f` |
| `--dim` | `#83847c` | `#64655d` |
| `--border` | `#2a2b27` | `#d6d6cf` |
| `--grey` (spans de herramientas, solo decorativo) | `#6e6f68` | `#a3a49b` |
| `--accent` (texto, bordes, canvas) | `#c8f051` | `#4b6b00` |
| `--accent-fill` (botón primario, hover de fila) | `#c8f051` | `#c8f051` |
| `--on-accent` | `#12140a` | `#12140a` |
| `--bad` (deltas negativos, líneas borradas del diff) | `#f2777a` | `#b3261e` |

Hay un solo acento: en el tema oscuro, "ok" y "up" usan el lima. En el tema claro, el lima como texto no pasa AA, así que el texto y los bordes van en oliva `#4b6b00` y el lima queda solo como relleno, con tinta oscura encima.

### Contraste (WCAG 2.x, verificado con script)
- **Oscuro:**
  - sobre bg: fg 16.6 · muted 6.9 · dim 5.1 · accent 14.8 · bad 7.1
  - sobre surface: dim 4.8 (el peor caso de texto)
  - tinta sobre lima: 14.2
- **Claro:**
  - sobre bg: fg 16.5 · muted 6.6 · dim 5.3 · accent 5.6 · bad 5.9
  - sobre surface: dim 4.8 · accent 5.1

## Tipografía
- **Display:** Archivo variable (`wdth 112–125`, `wght 800–900`), en mayúsculas. Solo para el manifiesto, los H2, los títulos del índice, las cifras grandes y el cierre.
- **Mono, en minúsculas (UI, prompts, etiquetas `// 01 …`, botones `/ cv ↓`, tablas, código):** JetBrains Mono 400/500/700.
- **Sans (ledes, descripciones, prosa del caso de estudio):** Inter 400/500, `max-width: 70ch`.

## Movimiento e interactividad (progresiva)
- Todo el contenido vive en el HTML. El JS añade la puesta en escena de los prompts, el canvas, el preview del índice, el dibujo del waterfall y el dock.
- **Sin JS:** se ve todo el contenido, el hero muestra una retícula de puntos estática y el dock se oculta.
- **`prefers-reduced-motion`:** nada se tipea ni se anima, todo aparece al instante y el canvas dibuja un solo frame.
- El canvas solo anima mientras el hero está visible.
- Por debajo de 960 px el grafo se dibuja atenuado, sin etiquetas y sin arrastre.

## Desviaciones del spec/plan
1. **Tercera fuente (display):** Archivo se suma a la mono y la sans. En la tarea 5 hay que autoalojarla (subset latino, solo los ejes usados).
2. **JS:**
   - El hero es una isla de canvas (vanilla, sin dependencias).
   - El dock de prompt sustituye a la paleta ⌘K de la tarea 6. Mismo objetivo: navegación por teclado, sin JS sigue funcionando el nav normal.
   - La meta sigue siendo Lighthouse ≥ 95; si el canvas la compromete, se carga con `client:idle`.
3. **Cursor parpadeante:** aparece en los prompts de cada sección mientras se tipean, no solo en el hero.
4. **Nombres de archivo:** el plan esperaba `a-phosphor-green.html` y `b-amber.html`. Los mockups reales son `a-agent-session`, `b-agent-trace`, `c-crt`, `d-session-trace` y `e-trace-session` (el elegido).

## Contenido de ejemplo
El nombre es real. Los proyectos, las métricas y el correo (`hello@example.com`) son placeholders y se reemplazan en la fase de contenido.
