# Experience: entrada directa a las categorías de un solo elemento

Estado: aprobado por el usuario el 2026-12-16. Reemplaza, solo para este caso, la decisión C de
`2026-12-15-experience-categories-design.md` (desplegar también las categorías de un elemento).

**Intención.** Una categoría con un solo elemento obliga a un clic de más: se despliega un único chip y
hay que pulsarlo. Ese primer clic debe llevar directo al elemento.

**Comportamiento**
- Categoría con exactamente un elemento: el clic (chip, teclado o estrella en la escena) lanza el
  acercamiento al sistema y abre su ventana de lectura, sin desplegar la categoría.
- Al cerrar la ventana el visitante se queda en el elemento. Esc o "volver" lleva a las tres categorías,
  y el foco vuelve a la categoría pulsada.
- Un enlace directo (`#experience/…`) hace el mismo recorrido.
- Depende de la cantidad: con dos elementos o más, la categoría se despliega como siempre.

**Fuera de alcance.** El aspecto y el texto de los chips (incluido el "1"), el panel lateral y las demás
galaxias.

**Enfoques**
- **A. Decidir el salto al pulsar la categoría (elegido).** Reutiliza la animación existente.
- B. Desplegar y abrir automáticamente: 0,7 s de espera y un paso intermedio al volver.
- C. Mostrar el elemento en lugar de la categoría: desaparecen los nombres de las categorías.

**Queda a criterio de quien implementa.** Dónde vive la regla en `scene.ts` y cómo se prueba.
