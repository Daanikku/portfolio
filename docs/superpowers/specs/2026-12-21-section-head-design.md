# Portada de las ventanas de sección

Mockup: `docs/mockups/w-galaxy-heads.html`, boceto 5 (elegido por el usuario tras dos rondas; la primera es
`v-galaxy-heads.html`). Sustituye el encuadre de `2026-12-14-section-porthole-design.md`; la apertura en un
solo gesto y el cierre en insignia siguen igual.

## Intención

La mirilla de una sección se veía apagada junto a la de un sistema: galaxia lejana, gris y sin contenido. Ahora
la galaxia llena la portada, su núcleo la ilumina y cada brazo lleva el nombre de su categoría.

## Diseño

- Dentro de la mirilla, la galaxia del nivel 1 se funde con una propia (`galaxy-head.ts`): glifos separados
  entre sí para que se lean, núcleo en girasol, tres tonos de luz como el sol de un sistema, una línea por brazo
  con un pulso. Usa la misma espiral y el mismo giro, así que los brazos coinciden durante el fundido.
- Un punto y un nombre por brazo (HTML en la mirilla), con la cuenta si contiene más de una cosa. En proyectos
  no hay cuenta: cada brazo es un proyecto. Los glifos se atenúan detrás del nombre (`uQuiet`).
- Apuntar a un brazo o a su nombre lo enciende y apaga los demás.
- **La cámara está fija**: no sigue al cursor ni deriva. Solo gira la galaxia (petición del usuario).
- Altura y tamaño del título iguales a los de un sistema.
- Kicker con lo que hay de verdad: `19 tools in 5 areas`, `1 job, 1 degree, 3 certificates`…

## Enfoques

- **Galaxia propia para la mirilla (elegido).** La vista de galaxia junto al panel no cambia.
- Cambiar el shader de la galaxia del nivel 1: afecta a una vista que ya estaba aprobada. Descartado.
- Un segundo render: duplica la GPU. Descartado.
