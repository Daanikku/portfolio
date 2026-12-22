# Portada que se puede girar

Mockup: `docs/mockups/z-home-diorama.html`, con el viaje 1. La primera ronda, con las cuatro propuestas, es
`y-home-space.html` (elegida: 1, "Diorama"). Estado: **aprobado e implementado** (2026-12-21).
Ajustes al implementarlo: un teléfono en horizontal gira solo 0.16 rad a cada lado, las ventanas
bajas usan el mismo óvalo que las verticales y cada galaxia muestra 5 elementos como máximo.

## Intención

La portada se ve bien quieta, pero se desarma al girarla: a 1440 px, en el 61 % de los ángulos algún nombre se
sale del centro de su galaxia y en el 42 % se enciman galaxias. Está compuesta para un solo ángulo. El visitante
debe poder girarla y jugar con ella, y entender qué hay en cada galaxia antes de abrirla.

## Lo decidido por el usuario

1. **Entorno:** órbita libre (A), sin lanzar galaxias ni ondas. Gira sola, poco a poco, como antes.
2. **Vista previa:** se quita la fila de símbolos. Al señalar una galaxia, la rodean al menos 3 elementos con su
   símbolo y su nombre. En reposo no se muestran.
3. **Transición:** el salto a velocidad luz que ya tiene el sitio.

## Límites

- El estilo de los elementos no cambia: galaxias, nombres, viñetas, líneas, colores y tipografía son los de hoy.
- En reposo, la composición es la de hoy, en los mismos sitios de la pantalla (`PLACES`).
- No cambia la forma de llegar al contenido: enlaces, teclado, rutas (`#projects/…`), ventanas y versión sin WebGL.
- No cambian los niveles de galaxia y de sistema.
- three.js sigue con carga diferida, y Lighthouse en 95 o más.

## Diseño

### Entorno

- **Un plano común.** Las galaxias se apoyan casi en el mismo plano (hasta 4 unidades de diferencia). Su sitio sale
  de proyectar el de hoy sobre ese plano, así que en reposo coinciden. Cada disco conserva su orientación y deja de
  mirar siempre a la cámara.
- **Cámara de la portada:** lente de 30° (la de la galaxia abierta), a la altura `GAL_PH`. La inclinación va de casi
  arriba (0.1) a casi de lado (1.2). Al pasarse, cede un poco y vuelve.
- **Encuadre.** La cámara se aleja lo justo para que los nombres queden siempre entre el encabezado y el dock.
- **Movimiento.** Arrastrar gira 360° con impulso limitado; soltar tras una pausa lo detiene. La rueda o dos dedos
  acercan. Las flechas giran cuando el foco está en la portada, no al escribir en el dock.
- **Giro propio.** 0.018 rad/s, una vuelta cada 6 minutos; sustituye al vaivén. Frena al señalar o enfocar una
  galaxia, al arrastrar y al abrir. Después sigue hacia el lado del último impulso.
- **Volver.** El texto de la esquina pasa a ser un botón, "volver a la vista inicial", cuando se cambia la inclinación
  o el acercamiento. También sirven Esc y el doble clic en el vacío.
- **Alrededor.** Polvo fino sobre el plano, símbolos sueltos y galaxias lejanas en todas direcciones, para que se note
  el giro. La mitad en celular. No se ven dentro de una galaxia.
- **Celular vertical.** Al girar, las galaxias recorren un óvalo vertical, repartidas por igual, para caber.

### Vista previa

| Galaxia | Elementos |
|---|---|
| Habilidades | un símbolo por área: IA (destellos), machine learning (scikit-learn), backend (NestJS), lenguajes (Python), herramientas (Git) |
| Proyectos | cada proyecto con el símbolo de una de sus herramientas |
| Experiencia | cada tipo con el logo de su entrada más reciente, o sus iniciales |
| Sobre mí | los tres temas, con sus símbolos de hoy |
| Contacto | correo, CV, GitHub, LinkedIn |

- Los nombres salen de los datos que ya alimentan la galaxia, en los dos idiomas. En `src/data/constellation.ts`
  solo se añade el símbolo de cada área y proyecto; uno nuevo sin símbolo usa el de su primera herramienta.
- El cuadro es el de la fila actual (`.lbl-x i`). Los elementos salen del centro uno tras otro, en unos 0.4 s.
- Cada uno ocupa el lugar libre más cercano a su brazo. No tapa nombres, ni a otro elemento, ni se sale.
- También aparecen al enfocar el enlace con el teclado. Son decorativos para un lector de pantalla (`aria-hidden`).
- En celular no hay cursor: la portada queda limpia y el contenido se ve al abrir.

### Transición

- Es la de hoy (`warpF`): estrellas en rayas, destello lima y la galaxia que se forma; 1.5 s de ida y 1.3 s de vuelta.
- Solo se adapta a la cámara nueva: parte de la vista en la que esté el visitante y regresa a ella.
- No se incluye el clic que acelera el viaje: era para los viajes largos.

### Movimiento reducido

Sin giro propio, impulso ni animaciones: la vista previa y la galaxia aparecen de una vez. Arrastrar sigue funcionando.

## Enfoques

- **Galaxias sobre un plano, con la cámara alrededor (elegido).** Queda bien desde cualquier lado, y girar se siente
  como mover un objeto real. A cambio, hay que rehacer la colocación y el encuadre.
- Limitar el giro de la portada actual: barato, pero quita justo lo que se pide. Descartado.
- Planetario, Tejido y Galaxia madre (`y-home-space.html`): descartados por el usuario.

## Dónde toca

- `layout.ts`: colocación en el plano, óvalo, encuadre y lugar de los elementos, como funciones puras con pruebas.
- `scene.ts`: cámara de la portada, giro, entorno, vista previa y arranque del salto. El entorno y la vista previa van
  en archivos propios, porque `scene.ts` ya es muy grande.
- `Constellation.astro`, `constellation.ts`, `global.css` y `ui.ts`: marcado, datos, estilos y textos.

## Cómo se comprueba

- **Unitarias:** en reposo, cada galaxia cae en su sitio de `PLACES`. En una vuelta completa y con varias
  inclinaciones, a 1440, 1280, 1024 y 390 px, no se enciman nombres ni galaxias y los elementos no tapan nada.
- **E2E:** se reemplazan las dos pruebas de la fila de símbolos. Se añaden: girar y volver, abrir desde una vista
  girada, y movimiento reducido. Las demás deben seguir pasando.
- `pnpm lint`, `check`, `test`, `build` y `e2e`, más capturas en escritorio y celular.

## Por resolver al implementar

- **Celular horizontal.** El boceto no lo probó. Usa hoy su propia colocación (`PLACES.low`) y se comprobará con las
  mismas medidas. Si no hay espacio para girar bien, se limitará la inclinación en esa pantalla.
- **Fluidez en un teléfono real.** Solo se ha medido en computador (60 cuadros por segundo).

Al terminar se actualizan `docs/mockups/DECISION.md` y `CLAUDE.md`.
