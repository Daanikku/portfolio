# El cierre atrasado del lector

Corrección de un fallo del lector con movimiento reducido. Estado: **diseño aprobado por el usuario** (2026-12-23).
Plan: `docs/superpowers/plans/2026-12-23-reader-stale-close.md`.

## Intención

Con `prefers-reduced-motion: reduce`, pasar de una ventana a otra debe mostrar siempre el artículo nuevo, y salir de
ella debe dejar bien la URL, el foco y la galaxia. La respuesta de una lectura abandonada se sigue descartando.

## Causa

`dialog.close()` programa el evento `close` para una tarea posterior. Con movimiento reducido el viaje no tiene
animación: `goTo` y `fromHash` (`windows.ts`) cierran una ventana y abren la siguiente en la misma tarea. El evento de la
primera llega con la segunda ya abierta, y el manejador de `reader.ts` deshace la que no es. Medido en Chromium, con la
respuesta retardada 1,5 s, por enlace y por cambio de fragmento:

- `token++` invalida la lectura en curso: se queda en «loading…».
- Se quita `reading` de `<html>`.
- `onClose` olvida la ruta y descentra la galaxia: `data-land` pasa a `panel` con la ventana abierta.
- Por haber olvidado la ruta, al salir la URL conserva `#projects/heim` y el foco va al enlace del panel, no a la
  etiqueta del sistema.

## Objetivos

- La lectura nueva sobrevive al `close` de la anterior, por enlace y por fragmento.
- Escape y «← back» dejan la URL sin ruta, el foco en la etiqueta del sistema y la galaxia junto a su panel.
- Una lectura abandonada, por cierre o por ir a otro proyecto, no escribe su texto.

## Fuera de alcance

- Cambiar el orden de los cierres o cualquier cosa con movimiento normal.
- El foco que a veces pierde la etiqueta con movimiento normal: es otro fallo, anterior, propuesto en una sesión aparte.

## Opciones

- **A. Ignorar el `close` si el diálogo está abierto otra vez (elegida).** Una comprobación al principio del manejador.
  Lo que ese evento limpiaría ya lo ha puesto a punto la apertura siguiente: `open` renueva `token`, las clases y los
  temporizadores del pliegue, `windows.ts` guarda la ruta nueva y el viaje fija el centro.
- **B. Limpiar en el momento de llamar a `dialog.close()`.** No depende del evento, pero cambia el orden de todos los
  cierres, también con movimiento normal, y hay que conservar el evento para los cierres que decide el navegador.

Las dos se simularon en el navegador y corrigieron los cuatro efectos. Se eligió A porque toca menos.

## Diseño

- `src/scripts/constellation/reader.ts`: el manejador de `close` no hace nada si `dialog.open`, con un comentario que
  dice por qué. `windows.ts` no cambia: deja de recibir ese aviso.
- `quiet` puede quedarse con el valor del cierre ignorado. No importa: `close` y `fold` lo fijan antes de cada cierre, y
  también un cierre del navegador pasa antes por `cancel`, que llama a `close`.
- Pruebas en `tests/e2e/hero.spec.ts`, con la respuesta retenida hasta que la prueba la suelta.
