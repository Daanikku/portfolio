# La escena, en módulos con estado propio

Refactorización de `src/scripts/constellation/scene.ts` sin cambiar lo que hace. Estado: **arquitectura
elegida por el usuario** (2026-12-23). Plan: `docs/superpowers/plans/2026-12-23-scene-modules.md`.

## Intención

`scene.ts` tiene 3.241 líneas. De ellas, 2.812 son un solo cierre, con 52 variables mutables y 103 funciones que
pueden leerlas y cambiarlas todas. Tocar algo obliga a tener el archivo entero en la cabeza, y casi nada se puede
probar sin un navegador. Se busca que cada decisión viva en un solo sitio, que el estado tenga dueño y que la
lógica pura se pruebe sola.

## Lo que encontró la auditoría

1. **Estado sin dueño.** `state` y `rig` los tocan 25 funciones cada uno; `anim`, 20; `orbit`, 17. Nada impide que un
   chip mueva la cámara o que el puntero cambie de nivel.
2. **Funciones que mezclan niveles.** `frame` (269 líneas) hace física, cámara, chips, detección y cursor; `fly` (175)
   decide la ruta, monta objetos y anima; `viewFor` (78) decide y construye HTML.
3. **Lógica pura atrapada:** el giro de la portada, el encuadre del ojo de buey, las luces del arranque y el paso
   siguiente hacia una ruta.
4. **Redundancias:** `pageFor` + `prefetch` (3 veces); el suavizado `reduce ? 1 : 1 - b ** dt` (unas 10); de grados a
   tangente (7); `{ x: -1e4, y: -1e4 }` (3); coordenadas locales del puntero (2); los cuatro oyentes de un chip (2).
5. **Uniforms por nombre de texto:** `set(pts, 'uShow', x)` compila aunque el nombre no exista y falla al ejecutar.
6. **Dependencias al revés:** `galaxy-head.ts` recibe por parámetro trozos de shader y constantes, porque importarlos
   de `scene.ts` cerraría un ciclo.
7. **Huecos en las pruebas:** rueda, pellizco, doble clic, clic en el lienzo y `tool:hover`.

Lo que está bien y no se toca: los módulos puros (`layout`, `home`, `dive`, `route`, `run`), el patrón `createX`, los
comentarios que dicen el porqué y el orden del fotograma.

## Criterios, y cómo se aplican aquí

- **Ocultar decisiones** (Parnas, 1972): un módulo por decisión que puede cambiar, no por paso del proceso. Por eso no
  hay un `setup.ts`, un `update.ts` y un `render.ts`.
- **Responsabilidad única** (Martin, 2014): juntar lo que cambia por la misma razón. Un módulo no es «una función».
- **Módulos profundos** (Ousterhout): interfaz pequeña y mucho detrás. Partir de más crea funciones enredadas que hay
  que leer juntas. `buildSystem` y `tickHead` siguen siendo funciones largas: son una sola cosa.
- **Clase demasiado grande** (Fowler): seguir los datos que se usan juntos, y mover en pasos pequeños que compilan y
  pasan las pruebas.
- **YAGNI:** ni inyección de dependencias, ni bus de eventos, ni almacén de estado. No aplica a que el código sea fácil
  de cambiar (Fowler).
- **DRY** es sobre conocimiento, no sobre letras parecidas (Metz: mejor repetir que abstraer mal). Los tres «el más
  cercano al puntero» miden cosas distintas y siguen separados.
- **TypeScript:** nada mutable exportado, `import type`, uniones con discriminante para el estado y uniforms con tipos.

## Alternativas

- **A. Módulos con estado propio (elegida).** Cada `createX` guarda su estado y expone pocas operaciones, como ya hacen
  `createReader`, `createPreview` y `createGalaxyHead`. Más trabajo, y es la que baja el acoplamiento.
- **B. Contexto compartido.** Repartir el código en archivos que mutan un mismo `ctx`. Poco riesgo, mismo problema.
- **C. Clases.** La misma separación que A con otra convención: en esta carpeta no hay ninguna clase propia.

## Diseño

Las dependencias van hacia abajo. Donde algo de abajo tiene que avisar arriba (un chip pulsado, un enlace de la
ventana), recibe funciones, como `createReader`.

| Módulo | Es dueño de |
| --- | --- |
| **Puros** | |
| `port.ts` | las lentes, y cómo encuadra un ojo de buey lo que mira |
| `home-turn.ts` | el giro de la portada: arrastre, inercia, zoom, teclas y vuelta |
| `lights.ts` | las luces del arranque: paquetes en camino y brillo de cada galaxia |
| `player.ts` | el movimiento en curso, uno a la vez, y cuándo abre una ventana al llegar |
| `route.ts` (existe) | gana `nextStep`: el siguiente paso hacia una ruta |
| **Lo que se dibuja** | |
| `kit.ts` | uniforms comunes, materiales, sprites y liberación de memoria |
| `stars.ts` | las estrellas de una galaxia y su shader |
| `universe.ts` | nivel 0: fondo, galaxias pequeñas, anillo y filamentos |
| `galaxy.ts` | nivel 1: brazos, sistemas, categorías y su reloj |
| `system.ts` | nivel 2: sol, cinturón, planetas y su reloj |
| `logos.ts` | el logo de una etiqueta, como HTML y como textura |
| **Pantalla** | |
| `screen.ts` | medidas del hero y el cielo libre |
| `camera.ts` | el rig, su destino, la proyección y las distancias de reposo |
| `names.ts` | los nombres de la portada y cuál se señala |
| `tags.ts` | los chips sobre una galaxia o un sistema |
| `panels.ts` | el panel de cada sección |
| `section-head.ts` | la galaxia en la cabecera de una sección |
| `views.ts` | qué muestra la ventana en cada ruta |
| **Movimiento** | |
| `trips.ts` | cómo se ve el salto y la inmersión |
| `flight.ts` | cómo se ve el vuelo entre temas |
| `journey.ts` | dónde está el visitante y los pasos entre niveles |
| `windows.ts` | qué ventana está abierta, cómo se llega a ella y la URL |
| `input.ts` | puntero, rueda y teclado |
| `scene.ts` | montar las piezas y ordenar el fotograma |

`journey.ts` iba a llevar también la ventana y la URL. Se separaron al escribirlo: cambian por razones distintas, y los
niveles no necesitan saber qué es una ventana.

## Límites

- No cambia nada visible ni medible: ni tiempos, ni números, ni orden de dibujo, ni foco, ni historial.
- Los defectos que ya existan se anotan y se informan; no se corrigen aquí.
- No se tocan `reader.ts`, `preview.ts`, `space.ts` ni `trails.ts`, salvo comentarios que apunten a `scene.ts`.
  `galaxy-head.ts` solo cambia lo que recibe: el `kit`, en vez de trozos de shader (punto 6 de la auditoría).
- three.js sigue cargándose en diferido, en el mismo trozo.
- Git lo ejecuta el usuario.

## Validación

1. **Traza exacta**, fuera del repositorio: 24 visitas guionizadas con reloj simulado sobre el sitio de antes y el de
   después. Se compara, fotograma a fotograma, el DOM que escribe la escena y cada dibujo de WebGL con sus uniforms.
2. **Pruebas de caracterización** en el repositorio, escritas y pasadas antes de mover código, para los huecos del punto 7.
3. **Unitarias** para cada módulo puro nuevo.
4. `pnpm lint`, `pnpm check`, `pnpm test`, `pnpm build` y `pnpm e2e`.
