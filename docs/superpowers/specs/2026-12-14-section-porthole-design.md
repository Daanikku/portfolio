# Mirilla en las ventanas de sección

Mockup: `docs/mockups/m-section-porthole.html` (opción A).

## Intención

Hoy la ventana lectora tiene dos caras. La de un sistema (p. ej. `snake-pixelart`) lleva por cabecera una
mirilla abierta al universo: el sistema sigue vivo y encuadrado, con kicker y nombre grande, y al leer se
cierra en una insignia. La de una sección (about, experience, projects, stack, contact) es solo la ruta y
el texto, con el universo congelado detrás. Se quiere un único lenguaje: toda ventana se abre con su mirilla.
En una sección, la mirilla enmarca **su galaxia, viva**.

## Objetivos

- Las cinco secciones abren con mirilla: galaxia girando, kicker, nombre en grande, cierre a insignia con
  el scroll (mismo `--k`, misma CSS `.reader.port`).
- Se abren **en un solo gesto**, como un sistema: la galaxia se desliza del lado del panel al centro de la
  pantalla, la línea lima se traza a través de ella, la ventana se despliega y la mirilla la sube a su sitio.
- Cerrar (✕, Esc, fondo) devuelve la galaxia junto a su panel, como hoy con un sistema.

## No objetivos

- No cambia la ventana de sistema ni las páginas sueltas (siguen siendo el fallback sin WebGL / SEO).
- No hay render aparte para la mirilla: es la propia escena.

## Anti-objetivos

- Que la ventana tarde notablemente más en aparecer que hoy (el gesto añade ~0,3 s, no más).
- Romper `prefers-reduced-motion`: con movimiento reducido, todo llega a su estado final al instante.

## Enfoques

- **Reusar la escena (elegido).** Generalizar `framePort` y el aterrizaje «centred» del nivel 2 al nivel 1.
  Coherente con el sistema y sin coste extra de código de render.
- Segundo render three.js solo para la mirilla: duplica GPU y código. Descartado.
- Imagen o CSS fijo (opción B del mockup): descartado por el usuario, pierde la ventana al universo.

Apertura: el usuario eligió **un solo gesto** frente a «despliegue actual + la galaxia se desliza».

## Diseño

- `scene.ts`
  - `viewFor`: toda ruta lleva `port`. Kicker de sección: cadena nueva en `ui.ts` (en/es), p. ej.
    `galaxia · 6 sistemas` (número de sistemas de esa galaxia).
  - `centred` vale también en el nivel 1: `aim()` lleva la galaxia al centro de la pantalla.
  - `read()` de una sección en nivel 1: primero desliza la galaxia al centro (corto, en la curva de viaje)
    y abre la ventana cuando le faltan `RIDE_DELAY` ms para llegar, igual que `enterSystem`. Vale para el
    botón del panel y para la llegada por hash (`travel`).
  - `frame()`: `framePort` corre también en nivel 1. Para la galaxia el tamaño sale de su radio (`DET_R`)
    y de su inclinación (se ve achatada: encajar sobre todo por ancho), en vez de la última órbita.
  - Las etiquetas de la galaxia (brazos, sistemas) se ocultan mientras su mirilla está abierta; quedan las
    estrellas y los puntos de los sistemas.
  - `onClose` ya hace `centred = false; aim()`: la galaxia vuelve junto a su panel.
- `reader.ts`
  - `--k` se mide desde el scroll con que se abrió la ventana (Experience y Stack abren `/about` en su
    ancla): `k = clamp((scrollTop − inicio) / 200)`. Si no, abrirían ya cerradas.
  - El resto (sombra recortada, `--d`, línea, insignia) ya sirve tal cual.
- `global.css`
  - En la ventana de Projects se oculta el título ASCII de la página (repite el de la mirilla), solo para
    lectores de pantalla, como ya se hace con `.case-head h1`. En About/Experience/Stack el título ASCII es
    el nombre de la persona: se queda. En Contact se oculta el `.rsys > .k` inicial (ya cubierto).
- `running()` ya mantiene el render vivo si `reader.port` existe: no cambia.

## Pruebas

- Unit: el cálculo de `k` desde el scroll inicial, si se saca como función pura.
- E2E (`hero.spec.ts`): abrir una sección muestra `.rport` visible con el nombre y `data-running="true"`;
  scroll lo cierra (`--k` → 1); Esc lo cierra y la galaxia vuelve; `#experience` abre con la mirilla abierta.
- `pnpm lint && pnpm check && pnpm test && pnpm build && pnpm e2e`.

## Queda al constructor

Duración exacta del deslizamiento al centro, la fórmula del encaje de la galaxia achatada y el texto del
kicker en inglés.

## Llamadas propias (revisar)

- Título ASCII oculto solo en Projects.
- Mirilla de Experience/Stack medida desde el ancla.
- Etiquetas de la galaxia ocultas dentro de la mirilla.
- Kicker «galaxia · N sistemas».
